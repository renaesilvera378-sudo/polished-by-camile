import { useState, useEffect } from "react";
import { signOut, onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { auth, db } from "../firebase";
import logo from "../assets/logo.png";
import "./Login.css";

const STATUS_LABELS = {
  pending_deposit: "Pending Deposit",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

function Account() {
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState("customer");
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) return;

      let displayName = user.displayName || "Client";
      let userRole = "customer";

      try {
        const bookingsQuery = query(
          collection(db, "bookings"),
          where("userId", "==", user.uid),
        );
        const [adminSnap, userSnap, bookingsSnap] = await Promise.all([
          getDoc(doc(db, "admins", user.uid)),
          getDoc(doc(db, "users", user.uid)),
          getDocs(bookingsQuery).catch(() => null),
        ]);

        if (
          adminSnap.exists() &&
          adminSnap.data()?.active === true &&
          (adminSnap.data()?.role === "owner" ||
            adminSnap.data()?.role === "admin")
        ) {
          userRole = adminSnap.data().role;
        }

        if (userSnap.exists()) {
          const data = userSnap.data();
          if (data.firstName || data.lastName) {
            displayName =
              `${data.firstName || ""} ${data.lastName || ""}`.trim();
          }
        }

        if (bookingsSnap) {
          const loaded = bookingsSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
          setBookings(loaded);
        }
      } catch (error) {
        console.error("Error loading profile:", error);
      } finally {
        setBookingsLoading(false);
      }

      setRole(userRole);
      setProfile({
        name: displayName,
        email: user.email,
      });
    });

    return () => unsubscribe();
  }, []);

  async function handleLogout() {
    await signOut(auth);
    navigate("/");
  }

  return (
    <div className="auth-page">
      <header className="auth-header">
        <a href="/" className="auth-logo" aria-label="Polished by Camile Home">
          <img
            src={logo}
            alt="Polished by Camile"
            style={{ height: "48px", display: "block" }}
          />
        </a>
        <a href="/services" className="auth-back-link">
          Browse Services
        </a>
      </header>

      <main className="auth-container">
        <div className="auth-card account-card">
          <p className="auth-eyebrow">MY ACCOUNT</p>
          <h1>Welcome{profile?.name ? `, ${profile.name}` : ""}</h1>
          <p className="auth-subtitle">
            Manage your upcoming nail appointments and deposit status.
          </p>

          <div className="account-info-row">
            <div>
              <p className="account-name">{profile?.name || "Loading..."}</p>
              <p className="account-email">{profile?.email || ""}</p>
            </div>
            <span className="role-badge">{role}</span>
          </div>

          <div className="account-actions">
            <a href="/book" className="account-primary-btn">
              Book an Appointment
            </a>
            {(role === "owner" || role === "admin") && (
              <>
                <a href="/admin/bookings" className="account-secondary-btn">
                  Bookings & Calendar
                </a>
                <a href="/admin/services" className="account-secondary-btn">
                  Service Manager
                </a>
                <a href="/admin/gallery" className="account-secondary-btn">
                  Gallery & Images
                </a>
              </>
            )}
            <a href="/services" className="account-secondary-btn">
              View Services
            </a>
            <button
              type="button"
              className="account-logout-btn"
              onClick={handleLogout}
            >
              Log Out
            </button>
          </div>

          <section className="account-section">
            <h2>Your Appointments</h2>
            {bookingsLoading ? (
              <p>Loading your appointments...</p>
            ) : bookings.length === 0 ? (
              <p>
                You don't have any appointments yet. Click{" "}
                <strong>Book an Appointment</strong> above to reserve your next
                set!
              </p>
            ) : (
              <div style={{ display: "grid", gap: "12px", marginTop: "12px" }}>
                {bookings.map((booking) => (
                  <div
                    key={booking.id}
                    style={{
                      background: "#171419",
                      border: "1px solid #29232a",
                      borderRadius: "10px",
                      padding: "14px 16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "12px",
                        marginBottom: "6px",
                      }}
                    >
                      <strong style={{ color: "#f5f1f3", fontSize: "14px" }}>
                        {booking.date} • {booking.startTime}
                      </strong>
                      <span
                        style={{
                          fontSize: "11px",
                          letterSpacing: "0.8px",
                          textTransform: "uppercase",
                          padding: "4px 10px",
                          borderRadius: "999px",
                          background:
                            booking.status === "confirmed"
                              ? "rgba(92, 200, 148, 0.16)"
                              : booking.status === "cancelled"
                                ? "rgba(232, 93, 117, 0.16)"
                                : "rgba(217, 139, 170, 0.16)",
                          color:
                            booking.status === "confirmed"
                              ? "#9cf0c5"
                              : booking.status === "cancelled"
                                ? "#ffc2cc"
                                : "#f2b6ce",
                        }}
                      >
                        {STATUS_LABELS[booking.status] || booking.status}
                      </span>
                    </div>
                    <p
                      style={{
                        margin: "4px 0",
                        fontSize: "13px",
                        color: "#d5cdd2",
                      }}
                    >
                      {(booking.services || []).map((s) => s.name).join(", ")}
                      {booking.addOns && booking.addOns.length > 0
                        ? ` + ${booking.addOns.map((a) => a.name).join(", ")}`
                        : ""}
                    </p>
                    <p
                      style={{
                        margin: "4px 0 0",
                        fontSize: "12px",
                        color: "#9e939f",
                      }}
                    >
                      Ref: {booking.bookingCode} • Deposit: JMD $
                      {Number(booking.depositAmount || 0).toLocaleString()}
                      {booking.recipientType === "other" &&
                      booking.recipientName
                        ? ` • For: ${booking.recipientName}`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default Account;
