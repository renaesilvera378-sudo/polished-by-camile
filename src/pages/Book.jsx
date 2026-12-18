import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import Navbar from "../components/Navbar";
import "./Book.css";

const DEFAULT_AVAILABILITY = {
  workingDays: {
    0: { enabled: false, start: "09:00", end: "18:00" }, // Sun
    1: { enabled: true, start: "09:00", end: "18:00" }, // Mon
    2: { enabled: true, start: "09:00", end: "18:00" }, // Tue
    3: { enabled: true, start: "09:00", end: "18:00" }, // Wed
    4: { enabled: true, start: "09:00", end: "18:00" }, // Thu
    5: { enabled: true, start: "09:00", end: "18:00" }, // Fri
    6: { enabled: true, start: "09:00", end: "17:00" }, // Sat
  },
  slotIntervalMinutes: 30,
  bufferMinutes: 15,
  advanceDays: 60,
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STEP_LABELS = [
  "Services",
  "Date & Time",
  "Your Details",
  "Review & Book",
];

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseTimeToMinutes(timeStr) {
  const [h, m] = (timeStr || "09:00").split(":").map(Number);
  return h * 60 + m;
}

function formatMinutesToTime(totalMinutes) {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const suffix = hrs >= 12 ? "PM" : "AM";
  const displayHr = hrs % 12 === 0 ? 12 : hrs % 12;
  return `${displayHr}:${String(mins).padStart(2, "0")} ${suffix}`;
}

function formatDateLabel(dateKey) {
  if (!dateKey) return "";
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-JM", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function calculateDeposit(subtotal) {
  return subtotal >= 2000 ? 2000 : 1000;
}

function formatMoney(amount) {
  return `JMD $${Number(amount || 0).toLocaleString()}`;
}

function Book() {
  const [searchParams] = useSearchParams();
  const preselectedServiceId = searchParams.get("service");

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  // Catalog & availability
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [addOns, setAddOns] = useState([]);
  const [availability, setAvailability] = useState(DEFAULT_AVAILABILITY);
  const [blockedDates, setBlockedDates] = useState([]);

  // Auth user
  const [currentUser, setCurrentUser] = useState(null);

  // Step 1: selections
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState([]);

  // Step 2: calendar & slots
  const today = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState("");
  const [reservedIntervals, setReservedIntervals] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedStartMinutes, setSelectedStartMinutes] = useState(null);

  // Step 3: details
  const [recipientType, setRecipientType] = useState("self");
  const [recipientName, setRecipientName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  // Step 4: policy agreement
  const [agreedToPolicy, setAgreedToPolicy] = useState(false);

  // Load services, add-ons, availability, blocked dates
  useEffect(() => {
    async function loadBookingData() {
      try {
        const [catSnap, svcSnap, addOnSnap, availSnap, blockedSnap] =
          await Promise.all([
            getDocs(collection(db, "serviceCategories")),
            getDocs(collection(db, "services")),
            getDocs(collection(db, "serviceAddOns")),
            getDoc(doc(db, "availabilitySettings", "default")).catch(() => null),
            getDocs(collection(db, "blockedDates")).catch(() => null),
          ]);

        const loadedServices = svcSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        const loadedCategories = catSnap.docs
          .map((d) => ({
            id: d.id,
            ...d.data(),
            services: loadedServices.filter((s) => s.categoryId === d.id),
          }))
          .filter((c) => c.services.length > 0);
        const loadedAddOns = addOnSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        setServices(loadedServices);
        setCategories(loadedCategories);
        setAddOns(loadedAddOns);

        if (preselectedServiceId) {
          const exists = loadedServices.some((s) => s.id === preselectedServiceId);
          if (exists) {
            setSelectedServiceIds([preselectedServiceId]);
          }
        }

        if (availSnap && availSnap.exists()) {
          const data = availSnap.data();
          setAvailability({
            ...DEFAULT_AVAILABILITY,
            ...data,
            workingDays: {
              ...DEFAULT_AVAILABILITY.workingDays,
              ...(data.workingDays || {}),
            },
          });
        }

        if (blockedSnap) {
          setBlockedDates(blockedSnap.docs.map((d) => d.id));
        }
      } catch (err) {
        console.error("Error loading booking data:", err);
        setError(
          "We couldn't load services right now. Please refresh and try again.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadBookingData();
  }, [preselectedServiceId]);

  // Pre-fill signed-in user info
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) return;

      setEmail((prev) => prev || user.email || "");
      try {
        const userSnap = await getDoc(doc(db, "users", user.uid));
        if (userSnap.exists()) {
          const data = userSnap.data();
          if (data.firstName) setFirstName((prev) => prev || data.firstName);
          if (data.lastName) setLastName((prev) => prev || data.lastName);
          if (data.phone) setPhone((prev) => prev || data.phone);
        }
      } catch (err) {
        console.error("Error loading user profile:", err);
      }
    });

    return () => unsubscribe();
  }, []);

  // Load reserved intervals whenever selected date changes
  useEffect(() => {
    if (!selectedDate) return;

    async function loadDayLocks() {
      setSlotsLoading(true);
      setError("");
      try {
        const lockSnap = await getDoc(doc(db, "bookingLocks", selectedDate));
        if (lockSnap.exists()) {
          const slots = lockSnap.data()?.slots || [];
          setReservedIntervals(Array.isArray(slots) ? slots : []);
        } else {
          setReservedIntervals([]);
        }
      } catch (err) {
        console.error("Error checking availability:", err);
        setReservedIntervals([]);
      } finally {
        setSlotsLoading(false);
      }
    }

    loadDayLocks();
  }, [selectedDate]);

  // Derived totals
  const selectedServices = useMemo(
    () => services.filter((s) => selectedServiceIds.includes(s.id)),
    [services, selectedServiceIds],
  );
  const selectedAddOns = useMemo(
    () => addOns.filter((a) => selectedAddOnIds.includes(a.id)),
    [addOns, selectedAddOnIds],
  );

  const subtotal = useMemo(() => {
    const svcTotal = selectedServices.reduce(
      (sum, s) => sum + (s.variablePrice ? 0 : Number(s.price || 0)),
      0,
    );
    const addOnTotal = selectedAddOns.reduce(
      (sum, a) => sum + Number(a.price || 0),
      0,
    );
    return svcTotal + addOnTotal;
  }, [selectedServices, selectedAddOns]);

  const hasVariablePrice = useMemo(
    () => selectedServices.some((s) => Boolean(s.variablePrice)),
    [selectedServices],
  );

  const durationMinutes = useMemo(() => {
    const svcMins = selectedServices.reduce(
      (sum, s) => sum + Number(s.duration || 0),
      0,
    );
    const addOnMins = selectedAddOns.reduce(
      (sum, a) => sum + Number(a.duration || 0),
      0,
    );
    return Math.max(svcMins + addOnMins, 30);
  }, [selectedServices, selectedAddOns]);

  const bufferMinutes = Number(availability.bufferMinutes ?? 15);
  const totalBlockedMinutes = durationMinutes + bufferMinutes;
  const depositAmount = useMemo(() => calculateDeposit(subtotal), [subtotal]);
  const estimatedBalance = Math.max(subtotal - depositAmount, 0);

  // Calendar grid generation
  const maxDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + Number(availability.advanceDays || 60));
    return d;
  }, [today, availability.advanceDays]);

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(year, month, day);
      const dateKey = toDateKey(dateObj);
      const dayConfig = availability.workingDays?.[dateObj.getDay()];
      const isPast = dateObj < today;
      const isTooFar = dateObj > maxDate;
      const isClosed = !dayConfig || !dayConfig.enabled;
      const isBlocked = blockedDates.includes(dateKey);

      cells.push({
        empty: false,
        key: dateKey,
        day,
        dateKey,
        disabled: isPast || isTooFar || isClosed || isBlocked,
        isBlocked,
      });
    }
    return cells;
  }, [calendarMonth, availability, blockedDates, today, maxDate]);

  // Available time slots for selected date
  const availableSlots = useMemo(() => {
    if (!selectedDate) return [];
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const dayConfig = availability.workingDays?.[dt.getDay()];
    if (!dayConfig || !dayConfig.enabled) return [];

    const openMin = parseTimeToMinutes(dayConfig.start);
    const closeMin = parseTimeToMinutes(dayConfig.end);
    const stepMin = Number(availability.slotIntervalMinutes || 30);

    const now = new Date();
    const isToday = selectedDate === toDateKey(now);
    const currentMins = now.getHours() * 60 + now.getMinutes() + 30;

    const slots = [];
    for (
      let start = openMin;
      start + durationMinutes <= closeMin;
      start += stepMin
    ) {
      if (isToday && start < currentMins) continue;

      const blockedEnd = start + totalBlockedMinutes;
      const overlaps = reservedIntervals.some(
        (slot) => start < slot.endMinutes && blockedEnd > slot.startMinutes,
      );

      if (!overlaps) {
        slots.push(start);
      }
    }
    return slots;
  }, [
    selectedDate,
    availability,
    durationMinutes,
    totalBlockedMinutes,
    reservedIntervals,
  ]);

  function toggleService(id) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setSelectedStartMinutes(null);
  }

  function toggleAddOn(id) {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setSelectedStartMinutes(null);
  }

  function canAdvanceFromStep(targetStep) {
    if (targetStep === 1) return selectedServiceIds.length > 0;
    if (targetStep === 2) return Boolean(selectedDate && selectedStartMinutes !== null);
    if (targetStep === 3) {
      if (!firstName.trim() || !lastName.trim() || !phone.trim() || !email.trim()) {
        return false;
      }
      if (recipientType === "other" && !recipientName.trim()) {
        return false;
      }
      return true;
    }
    return agreedToPolicy;
  }

  function handleNextStep() {
    setError("");
    if (step === 1 && selectedServiceIds.length === 0) {
      setError("Please choose at least one base service to continue.");
      return;
    }
    if (step === 2 && (!selectedDate || selectedStartMinutes === null)) {
      setError("Please pick a date and an available time slot.");
      return;
    }
    if (step === 3) {
      if (!firstName.trim() || !lastName.trim() || !phone.trim() || !email.trim()) {
        setError("Please fill in your name, phone/WhatsApp number, and email.");
        return;
      }
      if (recipientType === "other" && !recipientName.trim()) {
        setError("Please enter the name of the person this appointment is for.");
        return;
      }
    }
    setStep((prev) => Math.min(prev + 1, 4));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleConfirmBooking() {
    setError("");
    if (!agreedToPolicy) {
      setError(
        "Please confirm that you understand the deposit policy before booking.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const bookingRef = doc(collection(db, "bookings"));
      const lockRef = doc(db, "bookingLocks", selectedDate);
      const startMinutes = selectedStartMinutes;
      const endMinutes = selectedStartMinutes + durationMinutes;
      const blockedEndMinutes = selectedStartMinutes + totalBlockedMinutes;
      const bookingCode = `PBC-${bookingRef.id.slice(0, 6).toUpperCase()}`;

      const finalRecipientName =
        recipientType === "other"
          ? recipientName.trim()
          : `${firstName.trim()} ${lastName.trim()}`.trim();

      const bookingPayload = {
        bookingCode,
        userId: currentUser ? currentUser.uid : null,
        customerFirstName: firstName.trim(),
        customerLastName: lastName.trim(),
        customerName: `${firstName.trim()} ${lastName.trim()}`.trim(),
        customerEmail: email.trim().toLowerCase(),
        customerPhone: phone.trim(),
        recipientType,
        recipientName: finalRecipientName,
        services: selectedServices.map((s) => ({
          id: s.id,
          name: s.name,
          price: s.variablePrice ? 0 : Number(s.price || 0),
          variablePrice: Boolean(s.variablePrice),
          duration: Number(s.duration || 0),
        })),
        addOns: selectedAddOns.map((a) => ({
          id: a.id,
          name: a.name,
          price: Number(a.price || 0),
          duration: Number(a.duration || 0),
        })),
        date: selectedDate,
        startMinutes,
        endMinutes,
        blockedEndMinutes,
        startTime: formatMinutesToTime(startMinutes),
        endTime: formatMinutesToTime(endMinutes),
        durationMinutes,
        bufferMinutes,
        subtotal,
        hasVariablePrice,
        depositAmount,
        estimatedBalance,
        notes: notes.trim(),
        status: "pending_deposit",
        createdAt: serverTimestamp(),
      };

      await runTransaction(db, async (transaction) => {
        const lockSnap = await transaction.get(lockRef);
        const existingSlots = lockSnap.exists()
          ? lockSnap.data()?.slots || []
          : [];

        const hasConflict = existingSlots.some(
          (slot) =>
            startMinutes < slot.endMinutes &&
            blockedEndMinutes > slot.startMinutes,
        );

        if (hasConflict) {
          throw new Error("SLOT_TAKEN");
        }

        const updatedSlots = [
          ...existingSlots,
          {
            bookingId: bookingRef.id,
            startMinutes,
            endMinutes: blockedEndMinutes,
          },
        ];

        transaction.set(bookingRef, bookingPayload);
        transaction.set(
          lockRef,
          {
            date: selectedDate,
            slots: updatedSlots,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      });

      setConfirmation(bookingPayload);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error("Booking submission failed:", err);
      if (err.message === "SLOT_TAKEN") {
        setError(
          "That time slot was just booked by another client. Please choose a different time.",
        );
        setStep(2);
        setSelectedStartMinutes(null);
      } else {
        setError(
          "We couldn't complete your booking right now. Please check your connection and try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  const canGoPrevMonth =
    calendarMonth.getFullYear() > today.getFullYear() ||
    (calendarMonth.getFullYear() === today.getFullYear() &&
      calendarMonth.getMonth() > today.getMonth());

  if (confirmation) {
    return (
      <div className="book-page">
        <Navbar />
        <div className="book-confirm-wrapper">
          <div className="book-confirm-card">
            <div className="confirm-icon">✓</div>
            <p className="book-eyebrow">BOOKING REQUEST RECEIVED</p>
            <h2>Almost Yours!</h2>
            <p className="book-hero p" style={{ color: "#b8aeb7" }}>
              Your appointment slot is temporarily held while we wait for your
              deposit. <strong>No appointment is confirmed until the deposit is received and verified.</strong>
            </p>

            <div className="confirm-ref">Ref: {confirmation.bookingCode}</div>

            <div className="confirm-details">
              <p>
                <strong>Date:</strong> {formatDateLabel(confirmation.date)}
              </p>
              <p>
                <strong>Time:</strong> {confirmation.startTime} –{" "}
                {confirmation.endTime} ({confirmation.durationMinutes} mins)
              </p>
              <p>
                <strong>Appointment For:</strong> {confirmation.recipientName}
              </p>
              <p>
                <strong>Services:</strong>{" "}
                {confirmation.services.map((s) => s.name).join(", ")}
              </p>
              {confirmation.addOns.length > 0 && (
                <p>
                  <strong>Add-Ons:</strong>{" "}
                  {confirmation.addOns.map((a) => a.name).join(", ")}
                </p>
              )}
              <p>
                <strong>Deposit Required:</strong>{" "}
                <span style={{ color: "#f2b6ce", fontWeight: 700 }}>
                  {formatMoney(confirmation.depositAmount)}
                </span>
              </p>
              <p>
                <strong>Status:</strong> Pending Deposit
              </p>
            </div>

            <div className="confirm-actions">
              {currentUser ? (
                <a href="/account" className="book-btn-primary">
                  View My Appointments
                </a>
              ) : (
                <a href="/login" className="book-btn-primary">
                  Create Account to Track
                </a>
              )}
              <a href="/" className="book-btn-secondary">
                Back to Home
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="book-page">
      <Navbar />

      <section className="book-hero">
        <p className="book-eyebrow">BOOK YOUR EXPERIENCE</p>
        <h1>
          Reserve Your <span>Appointment</span>
        </h1>
        <p>
          Pick one or more base services, customise with optional add-ons, and
          choose the date and time that fits you best.
        </p>
      </section>

      <div className="book-stepper">
        {STEP_LABELS.map((label, idx) => {
          const num = idx + 1;
          const isActive = step === num;
          const isDone = step > num;
          return (
            <div
              key={label}
              className={`step-pill ${isActive ? "active" : ""} ${
                isDone ? "done clickable" : ""
              }`}
              onClick={() => {
                if (isDone) setStep(num);
              }}
            >
              <span className="step-num">{isDone ? "✓" : num}</span>
              <span>{label}</span>
            </div>
          );
        })}
      </div>

      <div className="book-layout">
        <main className="book-main-card">
          {error && <div className="book-alert error">{error}</div>}

          {/* STEP 1: SERVICES & ADD-ONS */}
          {step === 1 && (
            <>
              <div className="book-step-header">
                <h2>Choose Your Services</h2>
                <p>
                  Select <strong>one or more</strong> base services (for example,
                  Acrylic Nails + Pedicure). Add any extras below.
                </p>
              </div>

              {loading ? (
                <p className="book-status">Loading live services...</p>
              ) : categories.length === 0 ? (
                <p className="book-status">
                  No services are available to book yet. Please check back soon!
                </p>
              ) : (
                <>
                  {categories.map((category) => (
                    <div className="book-category" key={category.id}>
                      <h3>{category.name}</h3>
                      <div className="book-option-grid">
                        {category.services.map((service) => {
                          const selected = selectedServiceIds.includes(
                            service.id,
                          );
                          return (
                            <button
                              type="button"
                              key={service.id}
                              className={`book-option-card ${
                                selected ? "selected" : ""
                              }`}
                              onClick={() => toggleService(service.id)}
                            >
                              <div className="option-top">
                                <span className="option-name">
                                  {service.name}
                                </span>
                                <span className="option-check">
                                  {selected ? "✓" : ""}
                                </span>
                              </div>
                              {service.description && (
                                <p className="option-desc">
                                  {service.description}
                                </p>
                              )}
                              <div className="option-meta">
                                <span className="option-price">
                                  {service.variablePrice
                                    ? "Price varies"
                                    : formatMoney(service.price)}
                                </span>
                                <span className="option-duration">
                                  {service.duration || 0} mins
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {addOns.length > 0 && (
                    <div className="book-category">
                      <h3>Optional Add-Ons</h3>
                      <div className="book-option-grid">
                        {addOns.map((addOn) => {
                          const selected = selectedAddOnIds.includes(addOn.id);
                          return (
                            <button
                              type="button"
                              key={addOn.id}
                              className={`book-option-card ${
                                selected ? "selected" : ""
                              }`}
                              onClick={() => toggleAddOn(addOn.id)}
                            >
                              <div className="option-top">
                                <span className="option-name">
                                  {addOn.name}
                                </span>
                                <span className="option-check">
                                  {selected ? "✓" : ""}
                                </span>
                              </div>
                              {addOn.description && (
                                <p className="option-desc">
                                  {addOn.description}
                                </p>
                              )}
                              <div className="option-meta">
                                <span className="option-price">
                                  +{formatMoney(addOn.price)}
                                </span>
                                <span className="option-duration">
                                  +{addOn.duration || 0} mins
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="book-actions">
                <a href="/services" className="book-btn-secondary">
                  ← Back to Services
                </a>
                <button
                  type="button"
                  className="book-btn-primary"
                  onClick={handleNextStep}
                  disabled={!canAdvanceFromStep(1)}
                >
                  Choose Date & Time →
                </button>
              </div>
            </>
          )}

          {/* STEP 2: DATE & TIME */}
          {step === 2 && (
            <>
              <div className="book-step-header">
                <h2>Pick Your Date & Time</h2>
                <p>
                  Only open times that fit your full {durationMinutes}-minute
                  appointment (plus a {bufferMinutes}-minute prep buffer) are
                  shown.
                </p>
              </div>

              <div className="calendar-panel">
                <div className="calendar-header">
                  <button
                    type="button"
                    className="cal-nav-btn"
                    disabled={!canGoPrevMonth}
                    onClick={() =>
                      setCalendarMonth(
                        new Date(
                          calendarMonth.getFullYear(),
                          calendarMonth.getMonth() - 1,
                          1,
                        ),
                      )
                    }
                  >
                    ‹
                  </button>
                  <h3>
                    {calendarMonth.toLocaleDateString("en-JM", {
                      month: "long",
                      year: "numeric",
                    })}
                  </h3>
                  <button
                    type="button"
                    className="cal-nav-btn"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(
                          calendarMonth.getFullYear(),
                          calendarMonth.getMonth() + 1,
                          1,
                        ),
                      )
                    }
                  >
                    ›
                  </button>
                </div>

                <div className="calendar-weekdays">
                  {WEEKDAYS.map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>

                <div className="calendar-grid">
                  {calendarCells.map((cell) =>
                    cell.empty ? (
                      <div key={cell.key} className="cal-day empty" />
                    ) : (
                      <button
                        type="button"
                        key={cell.key}
                        disabled={cell.disabled}
                        className={`cal-day ${
                          selectedDate === cell.dateKey ? "selected" : ""
                        } ${cell.isBlocked ? "blocked" : ""}`}
                        onClick={() => {
                          setSelectedDate(cell.dateKey);
                          setSelectedStartMinutes(null);
                        }}
                      >
                        {cell.day}
                      </button>
                    ),
                  )}
                </div>

                <div className="calendar-legend">
                  <span>• Highlighted: Available</span>
                  <span>• Crossed out: Closed / Not Working / Past</span>
                </div>
              </div>

              {selectedDate && (
                <div className="time-slots-panel">
                  <h3>Available Times — {formatDateLabel(selectedDate)}</h3>
                  {slotsLoading ? (
                    <p className="book-status">Checking open slots...</p>
                  ) : availableSlots.length === 0 ? (
                    <div className="book-alert info">
                      No available times left for a {durationMinutes}-minute
                      appointment on this day. Please select another date.
                    </div>
                  ) : (
                    <div className="time-slots-grid">
                      {availableSlots.map((mins) => (
                        <button
                          type="button"
                          key={mins}
                          className={`time-slot-btn ${
                            selectedStartMinutes === mins ? "selected" : ""
                          }`}
                          onClick={() => setSelectedStartMinutes(mins)}
                        >
                          {formatMinutesToTime(mins)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="book-actions">
                <button
                  type="button"
                  className="book-btn-secondary"
                  onClick={() => setStep(1)}
                >
                  ← Back
                </button>
                <button
                  type="button"
                  className="book-btn-primary"
                  onClick={handleNextStep}
                  disabled={!canAdvanceFromStep(2)}
                >
                  Your Details →
                </button>
              </div>
            </>
          )}

          {/* STEP 3: DETAILS */}
          {step === 3 && (
            <>
              <div className="book-step-header">
                <h2>Your Details</h2>
                <p>Tell us who's booking and who this nail appointment is for.</p>
              </div>

              {!currentUser && (
                <div className="book-signin-prompt">
                  <span>
                    Have an account? Sign in to autofill your info and track
                    appointments on your dashboard.
                  </span>
                  <a href="/login">Log In / Sign Up →</a>
                </div>
              )}

              <div className="book-field">
                <label>Who is this appointment for?</label>
                <div className="recipient-toggle">
                  <button
                    type="button"
                    className={`toggle-btn ${
                      recipientType === "self" ? "active" : ""
                    }`}
                    onClick={() => setRecipientType("self")}
                  >
                    Myself
                  </button>
                  <button
                    type="button"
                    className={`toggle-btn ${
                      recipientType === "other" ? "active" : ""
                    }`}
                    onClick={() => setRecipientType("other")}
                  >
                    Someone Else
                  </button>
                </div>
              </div>

              {recipientType === "other" && (
                <div className="book-field">
                  <label htmlFor="recipientName">
                    Recipient's Full Name *
                  </label>
                  <input
                    id="recipientName"
                    type="text"
                    placeholder="Who will be getting their nails done?"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                  />
                </div>
              )}

              <div className="book-form-grid">
                <div className="book-field">
                  <label htmlFor="firstName">First Name *</label>
                  <input
                    id="firstName"
                    type="text"
                    placeholder="Your first name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>

                <div className="book-field">
                  <label htmlFor="lastName">Last Name *</label>
                  <input
                    id="lastName"
                    type="text"
                    placeholder="Your last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
              </div>

              <div className="book-form-grid">
                <div className="book-field">
                  <label htmlFor="phone">Phone / WhatsApp *</label>
                  <input
                    id="phone"
                    type="tel"
                    placeholder="e.g. 876-555-0123"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <div className="book-field">
                  <label htmlFor="email">Email Address *</label>
                  <input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="book-field">
                <label htmlFor="notes">
                  Design Notes / Inspiration (Optional)
                </label>
                <textarea
                  id="notes"
                  rows="3"
                  placeholder="Preferred shape, length, colours, or special requests..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="book-actions">
                <button
                  type="button"
                  className="book-btn-secondary"
                  onClick={() => setStep(2)}
                >
                  ← Back
                </button>
                <button
                  type="button"
                  className="book-btn-primary"
                  onClick={handleNextStep}
                  disabled={!canAdvanceFromStep(3)}
                >
                  Review & Confirm →
                </button>
              </div>
            </>
          )}

          {/* STEP 4: REVIEW & DEPOSIT */}
          {step === 4 && (
            <>
              <div className="book-step-header">
                <h2>Review & Deposit</h2>
                <p>Double-check your appointment details before submitting.</p>
              </div>

              <div className="review-grid">
                <div className="review-box">
                  <h4>Date & Time</h4>
                  <p>{formatDateLabel(selectedDate)}</p>
                  <p>
                    {formatMinutesToTime(selectedStartMinutes)} –{" "}
                    {formatMinutesToTime(selectedStartMinutes + durationMinutes)}
                  </p>
                  <p style={{ color: "#b8aeb7", fontSize: "12.5px" }}>
                    Estimated duration: {durationMinutes} mins
                  </p>
                </div>

                <div className="review-box">
                  <h4>Client Details</h4>
                  <p>
                    {firstName} {lastName}
                  </p>
                  <p>{phone}</p>
                  <p>{email}</p>
                  {recipientType === "other" && (
                    <p style={{ color: "#f2b6ce" }}>
                      Booked for: {recipientName}
                    </p>
                  )}
                </div>
              </div>

              <div className="deposit-policy-box">
                <h4>Deposit Required: {formatMoney(depositAmount)}</h4>
                <p>
                  Appointments totaling <strong>JMD $2,000 or more</strong>{" "}
                  require a <strong>JMD $2,000</strong> deposit. Appointments
                  under JMD $2,000 require a <strong>JMD $1,000</strong> deposit.
                </p>
                <p>
                  <strong>Important:</strong> No appointment is confirmed until
                  your deposit is received and verified. Once submitted, your
                  status will show as <strong>Pending Deposit</strong>.
                </p>
              </div>

              <label className="policy-checkbox">
                <input
                  type="checkbox"
                  checked={agreedToPolicy}
                  onChange={(e) => setAgreedToPolicy(e.target.checked)}
                />
                <span>
                  I understand that my appointment is not confirmed until my{" "}
                  <strong>{formatMoney(depositAmount)}</strong> deposit is
                  received and verified.
                </span>
              </label>

              <div className="book-actions">
                <button
                  type="button"
                  className="book-btn-secondary"
                  onClick={() => setStep(3)}
                >
                  ← Back
                </button>
                <button
                  type="button"
                  className="book-btn-primary"
                  onClick={handleConfirmBooking}
                  disabled={!agreedToPolicy || submitting}
                >
                  {submitting ? "Submitting..." : "Submit Booking Request"}
                </button>
              </div>
            </>
          )}
        </main>

        {/* STICKY SUMMARY SIDEBAR */}
        <aside className="book-summary-card">
          <h3>Booking Summary</h3>

          {selectedServices.length === 0 ? (
            <p className="summary-empty">
              Select one or more base services to see your estimated price,
              duration, and deposit.
            </p>
          ) : (
            <>
              <div className="summary-group">
                <div className="summary-label">Base Services</div>
                {selectedServices.map((s) => (
                  <div className="summary-item" key={s.id}>
                    <span>{s.name}</span>
                    <span>
                      {s.variablePrice ? "Varies" : formatMoney(s.price)}
                    </span>
                  </div>
                ))}
              </div>

              {selectedAddOns.length > 0 && (
                <div className="summary-group">
                  <div className="summary-label">Add-Ons</div>
                  {selectedAddOns.map((a) => (
                    <div className="summary-item" key={a.id}>
                      <span>{a.name}</span>
                      <span>+{formatMoney(a.price)}</span>
                    </div>
                  ))}
                </div>
              )}

              {selectedDate && (
                <div className="summary-group">
                  <div className="summary-label">Selected Slot</div>
                  <div className="summary-item">
                    <span>{formatDateLabel(selectedDate)}</span>
                  </div>
                  {selectedStartMinutes !== null && (
                    <div className="summary-item">
                      <span>{formatMinutesToTime(selectedStartMinutes)}</span>
                      <span>{durationMinutes} mins</span>
                    </div>
                  )}
                </div>
              )}

              <hr className="summary-divider" />

              <div className="summary-totals-row">
                <span>Estimated Duration</span>
                <span>{durationMinutes} mins</span>
              </div>

              <div className="summary-totals-row">
                <span>Estimated Total</span>
                <span>
                  {hasVariablePrice
                    ? `${formatMoney(subtotal)}+`
                    : formatMoney(subtotal)}
                </span>
              </div>

              <div className="summary-totals-row deposit">
                <span>Deposit Due</span>
                <span>{formatMoney(depositAmount)}</span>
              </div>

              <div className="summary-totals-row">
                <span>Est. Remaining Balance</span>
                <span>
                  {hasVariablePrice
                    ? `${formatMoney(estimatedBalance)}+`
                    : formatMoney(estimatedBalance)}
                </span>
              </div>

              {hasVariablePrice && (
                <p className="summary-note">
                  * One or more selected services has variable pricing—final
                  total will be confirmed based on your design.
                </p>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

export default Book;
