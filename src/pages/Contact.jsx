import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import Navbar from "../components/Navbar";
import "./Contact.css";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatTime(timeStr) {
  if (!timeStr) return "";
  const [h, m] = timeStr.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

function Contact() {
  const [workingDays, setWorkingDays] = useState(null);

  useEffect(() => {
    async function loadHours() {
      try {
        const snap = await getDoc(doc(db, "availabilitySettings", "default"));
        if (snap.exists() && snap.data()?.workingDays) {
          setWorkingDays(snap.data().workingDays);
        }
      } catch (err) {
        console.error("Error loading hours:", err);
      }
    }

    loadHours();
  }, []);

  return (
    <div className="contact-page">
      {/* HEADER */}
      <Navbar />

      {/* HERO */}
      <section className="contact-hero">
        <p>WE'D LOVE TO HEAR FROM YOU</p>

        <h1>
          Get in <span>Touch.</span>
        </h1>

        <p>
          Have a question or need assistance? We'd be happy to hear from you.
        </p>
      </section>

      {/* CONTACT INFORMATION */}
      <section className="contact-content">
        <div className="contact-intro">
          <p>LET'S CONNECT</p>

          <h2>
            Your Next Appointment
            <span> Starts Here.</span>
          </h2>

          <p>
            Whether you're enquiring about a service, need help with an
            appointment or simply want to connect, feel free to reach out.
          </p>
        </div>

        <div className="contact-methods">
          <div className="contact-card">
            <span>01</span>
            <h3>WhatsApp & Calls</h3>
            <p>Message or call us directly at +1 (876) 445-3928.</p>
            <a
              href="https://wa.me/18764453928"
              target="_blank"
              rel="noreferrer"
            >
              WHATSAPP US ↗
            </a>
            <a
              href="tel:+18764453928"
              style={{ display: "block", marginTop: "8px" }}
            >
              CALL NOW ↗
            </a>
          </div>

          <div className="contact-card">
            <span>02</span>
            <h3>Instagram</h3>
            <p>Follow our work and latest nail designs.</p>
            <a
              href="https://www.instagram.com/polishedbycamile"
              target="_blank"
              rel="noreferrer"
            >
              FOLLOW US ↗
            </a>
          </div>

          <div className="contact-card">
            <span>03</span>
            <h3>TikTok</h3>
            <p>Watch our latest nail sets and transformations.</p>
            <a
              href="https://www.tiktok.com/@polishedbycamile"
              target="_blank"
              rel="noreferrer"
            >
              FOLLOW US ↗
            </a>
          </div>
        </div>
      </section>

      {/* BUSINESS INFORMATION */}
      <section className="contact-business">
        <p>POLISHED BY CAMILE</p>

        <h2>We're Here to Help.</h2>

        <p>
          1 Bridge Street, Port Antonio, Shop #7 (beside Godzilla) • +1 (876)
          445-3928
        </p>

        {workingDays ? (
          <p style={{ marginTop: "10px", lineHeight: 1.8 }}>
            {DAY_NAMES.map((dayName, idx) => {
              const day = workingDays[idx];
              return (
                <span key={dayName} style={{ display: "block" }}>
                  <strong>{dayName}:</strong>{" "}
                  {day && day.enabled
                    ? `${formatTime(day.start)} – ${formatTime(day.end)}`
                    : "Closed"}
                </span>
              );
            })}
          </p>
        ) : (
          <p style={{ marginTop: "10px", lineHeight: 1.8 }}>
            <span style={{ display: "block" }}>
              <strong>Mon – Sat:</strong> 9:00 AM – 6:00 PM
            </span>
            <span style={{ display: "block" }}>
              <strong>Sun:</strong> Closed
            </span>
          </p>
        )}
      </section>

      {/* FOOTER */}
      <footer className="contact-footer">
        <h2>
          POLISHED <span>BY CAMILE</span>
        </h2>

        <p>Beauty in every detail.</p>

        <p>© 2026 Polished by Camile. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default Contact;
