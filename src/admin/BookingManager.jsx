import { useState, useEffect, useMemo } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import "./BookingManager.css";

const DEFAULT_AVAILABILITY = {
  workingDays: {
    0: { enabled: false, start: "09:00", end: "18:00" },
    1: { enabled: true, start: "09:00", end: "18:00" },
    2: { enabled: true, start: "09:00", end: "18:00" },
    3: { enabled: true, start: "09:00", end: "18:00" },
    4: { enabled: true, start: "09:00", end: "18:00" },
    5: { enabled: true, start: "09:00", end: "18:00" },
    6: { enabled: true, start: "09:00", end: "17:00" },
  },
  slotIntervalMinutes: 30,
  bufferMinutes: 15,
  advanceDays: 60,
};

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const STATUS_LABELS = {
  pending_deposit: "Pending Deposit",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatMoney(amount) {
  return `JMD $${Number(amount || 0).toLocaleString()}`;
}

function formatCalendarStamp(dateKey, totalMinutes) {
  const [y, m, d] = (dateKey || "").split("-").map(Number);
  const dt = new Date(y, m - 1, d, 0, totalMinutes || 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(
    dt.getHours(),
  )}${pad(dt.getMinutes())}00`;
}

function buildGoogleCalendarUrl(booking) {
  const servicesList = (booking.services || []).map((s) => s.name).join(", ");
  const addOnsList = (booking.addOns || []).map((a) => a.name).join(", ");
  const title = `Polished by Camile — ${booking.recipientName || booking.customerName}`;
  const start = formatCalendarStamp(booking.date, booking.startMinutes || 540);
  const end = formatCalendarStamp(
    booking.date,
    booking.endMinutes ||
      (booking.startMinutes || 540) + (booking.durationMinutes || 60),
  );
  const details = [
    `Ref: ${booking.bookingCode || booking.id}`,
    `Client: ${booking.customerName} (${booking.customerPhone || ""})`,
    `Services: ${servicesList}`,
    addOnsList ? `Add-Ons: ${addOnsList}` : "",
    `Deposit: ${formatMoney(booking.depositAmount)}`,
    `Status: ${STATUS_LABELS[booking.status] || booking.status}`,
    booking.notes ? `Notes: ${booking.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${start}/${end}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function downloadIcsFile(booking) {
  const servicesList = (booking.services || []).map((s) => s.name).join(", ");
  const start = formatCalendarStamp(booking.date, booking.startMinutes || 540);
  const end = formatCalendarStamp(
    booking.date,
    booking.endMinutes ||
      (booking.startMinutes || 540) + (booking.durationMinutes || 60),
  );
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Polished by Camile//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${booking.id}@polishedbycamile`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:Nails - ${booking.recipientName || booking.customerName}`,
    `DESCRIPTION:Ref ${booking.bookingCode || booking.id} | ${servicesList} | Deposit ${formatMoney(booking.depositAmount)} | ${booking.customerPhone || ""}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${booking.bookingCode || "appointment"}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function BookingManager() {
  const [bookings, setBookings] = useState([]);
  const [availability, setAvailability] = useState(DEFAULT_AVAILABILITY);
  const [blockedDates, setBlockedDates] = useState([]);
  const [newBlockedDate, setNewBlockedDate] = useState("");
  const [newBlockedReason, setNewBlockedReason] = useState("");

  const [tab, setTab] = useState("upcoming"); // "upcoming" | "past"
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [savingHours, setSavingHours] = useState(false);

  const todayKey = useMemo(() => getTodayKey(), []);

  useEffect(() => {
    async function loadAllData() {
      try {
        const [bookingsSnap, availSnap, blockedSnap] = await Promise.all([
          getDocs(collection(db, "bookings")),
          getDoc(doc(db, "availabilitySettings", "default")).catch(() => null),
          getDocs(collection(db, "blockedDates")).catch(() => null),
        ]);

        const loadedBookings = bookingsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const dateCmp = (a.date || "").localeCompare(b.date || "");
            if (dateCmp !== 0) return dateCmp;
            return (a.startMinutes || 0) - (b.startMinutes || 0);
          });
        setBookings(loadedBookings);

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
          const list = blockedSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => a.id.localeCompare(b.id));
          setBlockedDates(list);
        }
      } catch (err) {
        console.error("Error loading admin bookings:", err);
        setError(
          "Couldn't load bookings right now. Check your permissions and try again.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadAllData();
  }, []);

  async function updateBookingStatus(booking, nextStatus) {
    setNotice("");
    setError("");
    try {
      await updateDoc(doc(db, "bookings", booking.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      // Free the slot in bookingLocks when cancelling
      if (nextStatus === "cancelled" && booking.date) {
        const lockRef = doc(db, "bookingLocks", booking.date);
        const lockSnap = await getDoc(lockRef);
        if (lockSnap.exists()) {
          const existingSlots = lockSnap.data()?.slots || [];
          const remainingSlots = existingSlots.filter(
            (slot) => slot.bookingId !== booking.id,
          );
          await updateDoc(lockRef, {
            slots: remainingSlots,
            updatedAt: serverTimestamp(),
          });
        }
      }

      setBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id ? { ...item, status: nextStatus } : item,
        ),
      );
      setNotice(
        `Updated ${booking.bookingCode || booking.id} to ${STATUS_LABELS[nextStatus]}.`,
      );
    } catch (err) {
      console.error("Error updating booking status:", err);
      setError("Couldn't update that booking status. Please try again.");
    }
  }

  function updateWorkingDay(dayIndex, field, value) {
    setAvailability((prev) => ({
      ...prev,
      workingDays: {
        ...prev.workingDays,
        [dayIndex]: {
          ...prev.workingDays[dayIndex],
          [field]: value,
        },
      },
    }));
  }

  async function handleSaveAvailability(e) {
    e.preventDefault();
    setSavingHours(true);
    setNotice("");
    setError("");
    try {
      await setDoc(doc(db, "availabilitySettings", "default"), {
        ...availability,
        slotIntervalMinutes: Number(availability.slotIntervalMinutes || 30),
        bufferMinutes: Number(availability.bufferMinutes ?? 15),
        advanceDays: Number(availability.advanceDays || 60),
        updatedAt: serverTimestamp(),
      });
      setNotice("Working hours and booking settings saved.");
    } catch (err) {
      console.error("Error saving availability:", err);
      setError("Couldn't save working hours. Please try again.");
    } finally {
      setSavingHours(false);
    }
  }

  async function handleBlockDate(e) {
    e.preventDefault();
    if (!newBlockedDate) return;
    setNotice("");
    setError("");
    try {
      await setDoc(doc(db, "blockedDates", newBlockedDate), {
        date: newBlockedDate,
        reason: newBlockedReason.trim() || "Not Working",
        createdAt: serverTimestamp(),
      });
      setBlockedDates((prev) => {
        const filtered = prev.filter((item) => item.id !== newBlockedDate);
        return [
          ...filtered,
          {
            id: newBlockedDate,
            reason: newBlockedReason.trim() || "Not Working",
          },
        ].sort((a, b) => a.id.localeCompare(b.id));
      });
      setNewBlockedDate("");
      setNewBlockedReason("");
      setNotice("Date marked as Not Working.");
    } catch (err) {
      console.error("Error blocking date:", err);
      setError("Couldn't block that date.");
    }
  }

  async function handleUnblockDate(dateId) {
    setNotice("");
    setError("");
    try {
      await deleteDoc(doc(db, "blockedDates", dateId));
      setBlockedDates((prev) => prev.filter((item) => item.id !== dateId));
      setNotice(`${dateId} is open for bookings again.`);
    } catch (err) {
      console.error("Error unblocking date:", err);
      setError("Couldn't unblock that date.");
    }
  }

  const upcomingCount = bookings.filter(
    (b) => (b.date || "") >= todayKey,
  ).length;
  const pastCount = bookings.filter((b) => (b.date || "") < todayKey).length;
  const pendingCount = bookings.filter(
    (b) => b.status === "pending_deposit",
  ).length;
  const confirmedCount = bookings.filter(
    (b) => b.status === "confirmed",
  ).length;

  const visibleBookings = useMemo(() => {
    const filtered = bookings.filter((b) => {
      const isUpcoming = (b.date || "") >= todayKey;
      if (tab === "upcoming" && !isUpcoming) return false;
      if (tab === "past" && isUpcoming) return false;
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      return true;
    });
    return tab === "past" ? [...filtered].reverse() : filtered;
  }, [bookings, tab, statusFilter, todayKey]);

  return (
    <div className="bm-page">
      <header className="bm-header">
        <div>
          <p className="bm-eyebrow">ADMIN DASHBOARD</p>
          <h1>
            Bookings & <span>Calendar</span>
          </h1>
        </div>
        <nav className="bm-nav">
          <a href="/admin/bookings" className="bm-nav-link active">
            Bookings
          </a>
          <a href="/admin/services" className="bm-nav-link">
            Services
          </a>
          <a href="/admin/gallery" className="bm-nav-link">
            Gallery
          </a>
          <a href="/account" className="bm-nav-link">
            My Account
          </a>
          <a href="/" className="bm-nav-link">
            View Site
          </a>
        </nav>
      </header>

      <div className="bm-container">
        {notice && <div className="bm-alert success">{notice}</div>}
        {error && <div className="bm-alert error">{error}</div>}

        <div className="bm-kpis">
          <div className="bm-kpi">
            <span>Upcoming</span>
            <strong>{upcomingCount}</strong>
          </div>
          <div className="bm-kpi">
            <span>Pending Deposit</span>
            <strong>{pendingCount}</strong>
          </div>
          <div className="bm-kpi">
            <span>Confirmed</span>
            <strong>{confirmedCount}</strong>
          </div>
          <div className="bm-kpi">
            <span>Past</span>
            <strong>{pastCount}</strong>
          </div>
        </div>

        {/* BOOKINGS SECTION */}
        <section className="bm-card">
          <div className="bm-toolbar">
            <div className="bm-tabs">
              <button
                type="button"
                className={tab === "upcoming" ? "bm-tab active" : "bm-tab"}
                onClick={() => setTab("upcoming")}
              >
                Upcoming ({upcomingCount})
              </button>
              <button
                type="button"
                className={tab === "past" ? "bm-tab active" : "bm-tab"}
                onClick={() => setTab("past")}
              >
                Past ({pastCount})
              </button>
            </div>

            <select
              className="bm-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="pending_deposit">Pending Deposit</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {loading ? (
            <p className="bm-muted">Loading appointments...</p>
          ) : visibleBookings.length === 0 ? (
            <p className="bm-muted">No {tab} appointments match this filter.</p>
          ) : (
            <div className="bm-list">
              {visibleBookings.map((booking) => (
                <div className="bm-item" key={booking.id}>
                  <div className="bm-item-top">
                    <div>
                      <h3>
                        {booking.date} • {booking.startTime} – {booking.endTime}
                      </h3>
                      <p className="bm-sub">
                        Ref: {booking.bookingCode || booking.id} •{" "}
                        {booking.durationMinutes || 0} mins
                      </p>
                    </div>
                    <span className={`bm-badge ${booking.status}`}>
                      {STATUS_LABELS[booking.status] || booking.status}
                    </span>
                  </div>

                  <div className="bm-details-grid">
                    <div>
                      <span className="bm-label">Client</span>
                      <p>{booking.customerName}</p>
                      <p className="bm-sub">{booking.customerPhone}</p>
                      <p className="bm-sub">{booking.customerEmail}</p>
                      {booking.recipientType === "other" && (
                        <p className="bm-highlight">
                          Booked for: {booking.recipientName}
                        </p>
                      )}
                    </div>
                    <div>
                      <span className="bm-label">Services & Pricing</span>
                      <p>
                        {(booking.services || []).map((s) => s.name).join(", ")}
                        {booking.addOns && booking.addOns.length > 0
                          ? ` + ${booking.addOns.map((a) => a.name).join(", ")}`
                          : ""}
                      </p>
                      <p className="bm-sub">
                        Total:{" "}
                        {booking.hasVariablePrice
                          ? `${formatMoney(booking.subtotal)}+`
                          : formatMoney(booking.subtotal)}{" "}
                        • Deposit: {formatMoney(booking.depositAmount)}
                      </p>
                      {booking.notes && (
                        <p className="bm-sub">Notes: {booking.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="bm-actions">
                    {booking.status === "pending_deposit" && (
                      <button
                        type="button"
                        className="bm-btn primary"
                        onClick={() =>
                          updateBookingStatus(booking, "confirmed")
                        }
                      >
                        Confirm Deposit
                      </button>
                    )}
                    {booking.status === "confirmed" && (
                      <button
                        type="button"
                        className="bm-btn primary"
                        onClick={() =>
                          updateBookingStatus(booking, "completed")
                        }
                      >
                        Mark Completed
                      </button>
                    )}
                    {booking.status !== "cancelled" &&
                      booking.status !== "completed" && (
                        <button
                          type="button"
                          className="bm-btn danger"
                          onClick={() =>
                            updateBookingStatus(booking, "cancelled")
                          }
                        >
                          Cancel & Free Slot
                        </button>
                      )}
                    <a
                      href={buildGoogleCalendarUrl(booking)}
                      target="_blank"
                      rel="noreferrer"
                      className="bm-btn secondary"
                    >
                      + Google Calendar
                    </a>
                    <button
                      type="button"
                      className="bm-btn secondary"
                      onClick={() => downloadIcsFile(booking)}
                    >
                      Download .ics
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* AVAILABILITY & BLOCKED DATES */}
        <div className="bm-split">
          <form className="bm-card" onSubmit={handleSaveAvailability}>
            <h2>Working Hours & Buffer</h2>
            <p className="bm-muted">
              Set the days and hours clients are allowed to book on `/book`.
            </p>

            <div className="bm-days">
              {DAY_NAMES.map((dayName, idx) => {
                const day = availability.workingDays[idx];
                return (
                  <div className="bm-day-row" key={dayName}>
                    <label className="bm-day-toggle">
                      <input
                        type="checkbox"
                        checked={Boolean(day.enabled)}
                        onChange={(e) =>
                          updateWorkingDay(idx, "enabled", e.target.checked)
                        }
                      />
                      <span>{dayName}</span>
                    </label>
                    <input
                      type="time"
                      disabled={!day.enabled}
                      value={day.start}
                      onChange={(e) =>
                        updateWorkingDay(idx, "start", e.target.value)
                      }
                    />
                    <span className="bm-muted">to</span>
                    <input
                      type="time"
                      disabled={!day.enabled}
                      value={day.end}
                      onChange={(e) =>
                        updateWorkingDay(idx, "end", e.target.value)
                      }
                    />
                  </div>
                );
              })}
            </div>

            <div className="bm-settings-row">
              <label>
                Prep Buffer (mins)
                <input
                  type="number"
                  min="0"
                  step="5"
                  value={availability.bufferMinutes}
                  onChange={(e) =>
                    setAvailability((prev) => ({
                      ...prev,
                      bufferMinutes: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Slot Step (mins)
                <input
                  type="number"
                  min="15"
                  step="15"
                  value={availability.slotIntervalMinutes}
                  onChange={(e) =>
                    setAvailability((prev) => ({
                      ...prev,
                      slotIntervalMinutes: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Book Ahead (days)
                <input
                  type="number"
                  min="7"
                  value={availability.advanceDays}
                  onChange={(e) =>
                    setAvailability((prev) => ({
                      ...prev,
                      advanceDays: e.target.value,
                    }))
                  }
                />
              </label>
            </div>

            <button
              type="submit"
              className="bm-btn primary"
              disabled={savingHours}
            >
              {savingHours ? "Saving..." : "Save Working Hours"}
            </button>
          </form>

          <section className="bm-card">
            <h2>Not Working Days</h2>
            <p className="bm-muted">
              Block specific dates so clients cannot book them.
            </p>

            <form className="bm-block-form" onSubmit={handleBlockDate}>
              <input
                type="date"
                required
                min={todayKey}
                value={newBlockedDate}
                onChange={(e) => setNewBlockedDate(e.target.value)}
              />
              <input
                type="text"
                placeholder="Reason (optional, e.g. Personal day)"
                value={newBlockedReason}
                onChange={(e) => setNewBlockedReason(e.target.value)}
              />
              <button type="submit" className="bm-btn primary">
                Mark Not Working
              </button>
            </form>

            {blockedDates.length === 0 ? (
              <p className="bm-muted">No dates blocked right now.</p>
            ) : (
              <div className="bm-blocked-list">
                {blockedDates.map((item) => (
                  <div className="bm-blocked-item" key={item.id}>
                    <div>
                      <strong>{item.id}</strong>
                      <span className="bm-sub">
                        {" "}
                        — {item.reason || "Not Working"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="bm-btn secondary"
                      onClick={() => handleUnblockDate(item.id)}
                    >
                      Reopen Day
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default BookingManager;
