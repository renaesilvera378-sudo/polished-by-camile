import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import Navbar from "../components/Navbar";
import "./About.css";

const DEFAULT_ABOUT_IMAGE =
  "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1000&q=85";

function About() {
  const [aboutImage, setAboutImage] = useState(DEFAULT_ABOUT_IMAGE);

  useEffect(() => {
    async function loadAboutImage() {
      try {
        const snap = await getDoc(doc(db, "siteImages", "default"));
        if (snap.exists() && snap.data()?.aboutImage) {
          setAboutImage(snap.data().aboutImage);
        }
      } catch (err) {
        console.error("Error loading about image:", err);
      }
    }

    loadAboutImage();
  }, []);

  return (
    <div className="about-page">
      {/* HEADER */}
      <Navbar />

      {/* HERO */}
      <section className="about-hero">
        <p>GET TO KNOW US</p>

        <h1>
          The Story Behind <span>Polished.</span>
        </h1>

        <p>
          More than beautiful nails. A passion for creativity, self-expression
          and making every client feel special.
        </p>
      </section>

      {/* ABOUT CONTENT */}
      <section className="about-content">
        <div className="about-image">
          <img src={aboutImage} alt="Nail artistry" />
        </div>

        <div className="about-text">
          <p className="about-eyebrow">WELCOME TO POLISHED BY CAMILE</p>

          <h2>
            Beauty is in the <span>Details.</span>
          </h2>

          <p>
            Polished by Camile is a nail artistry experience built around
            creativity, personal expression and attention to detail.
          </p>

          <p>
            Whether you love simple, elegant nails or bold, eye-catching
            designs, the goal is to create a look that makes you feel confident
            and beautiful.
          </p>

          <p>
            Every appointment is an opportunity to bring your inspiration to
            life.
          </p>
        </div>
      </section>

      {/* BRAND VALUES */}
      <section className="about-values">
        <div>
          <span>01</span>
          <h3>Creativity</h3>
          <p>Celebrating individuality through beautiful nail designs.</p>
        </div>

        <div>
          <span>02</span>
          <h3>Attention to Detail</h3>
          <p>Giving every design the care and attention it deserves.</p>
        </div>

        <div>
          <span>03</span>
          <h3>Experience</h3>
          <p>Creating an enjoyable and personalised appointment experience.</p>
        </div>
      </section>

      {/* CALL TO ACTION */}
      <section className="about-cta">
        <p>YOUR BEAUTY JOURNEY STARTS HERE</p>

        <h2>
          Come Get <span>Polished.</span>
        </h2>

        <a href="/book">BOOK AN APPOINTMENT</a>
      </section>

      {/* FOOTER */}
      <footer className="about-footer">
        <h2>
          POLISHED <span>BY CAMILE</span>
        </h2>

        <p>Beauty in every detail.</p>

        <p>© 2026 Polished by Camile. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default About;
