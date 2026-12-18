import { useState, useEffect } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "./firebase";
import "./App.css";
import Navbar from "./components/Navbar";

function App() {
  const [siteImages, setSiteImages] = useState({});
  const [galleryUrls, setGalleryUrls] = useState([]);

  useEffect(() => {
    async function loadSiteImages() {
      try {
        const [siteSnap, gallerySnap] = await Promise.all([
          getDoc(doc(db, "siteImages", "default")),
          getDocs(collection(db, "galleryImages")),
        ]);

        if (siteSnap.exists()) {
          setSiteImages(siteSnap.data());
        }

        if (!gallerySnap.empty) {
          setGalleryUrls(
            gallerySnap.docs.map((d) => d.data().url).filter(Boolean),
          );
        }
      } catch (err) {
        console.error("Error loading home images:", err);
      }
    }

    loadSiteImages();
  }, []);

  const bgStyle = (url) =>
    url
      ? {
          backgroundImage: `url(${url})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }
      : undefined;

  return (
    <div className="website">
      {/* NAVIGATION BAR */}
      <Navbar />

      {/* HERO SECTION */}
      <section className="hero" id="home">
        <div className="hero-content">
          <p className="eyebrow">BEAUTY • ELEGANCE • CONFIDENCE</p>

          <h1>
            Your Nails,
            <br />
            Your <span>Statement.</span>
          </h1>

          <p className="hero-description">
            Where creativity meets elegance. Experience beautiful nail artistry
            designed to make you feel extraordinary.
          </p>

          <div className="hero-buttons">
            <a href="/book" className="primary-button">
              BOOK AN APPOINTMENT
            </a>

            <a href="#gallery" className="secondary-button">
              EXPLORE OUR WORK
            </a>
          </div>

          <div className="hero-bottom">
            <span>NAIL ARTISTRY</span>
            <span>PERSONALISED EXPERIENCE</span>
            <span>POLISHED PERFECTION</span>
          </div>
        </div>

        <div className="hero-image" style={bgStyle(siteImages.heroImage)}>
          {" "}
          <div className="image-overlay">
            <p>THE ART OF BEING POLISHED</p>
          </div>
        </div>
      </section>

      {/* INTRODUCTION */}
      <section className="intro" id="about">
        <p className="eyebrow">WELCOME TO POLISHED BY CAMILE</p>

        <h2>
          More than nails.
          <br />
          <span>It's an experience.</span>
        </h2>

        <p>
          At Polished by Camile, every set is an opportunity to express
          yourself. From timeless elegance to bold creative designs, we bring
          your nail inspiration to life.
        </p>
      </section>

      {/* SERVICES */}
      <section className="services" id="services">
        <div className="section-heading">
          <p className="eyebrow">WHAT WE OFFER</p>
          <h2>Our Services</h2>
          <p>Discover your next favourite look.</p>
        </div>

        <div className="service-grid">
          <div className="service-card">
            <div
              className="service-image acrylic"
              style={bgStyle(siteImages.acrylicImage)}
            ></div>{" "}
            <div className="service-info">
              <h3>Acrylic Nails</h3>
              <p>Beautifully sculpted nails, customised to you.</p>
              <a href="/book">BOOK NOW ↗</a>
            </div>
          </div>

          <div className="service-card">
            <div
              className="service-image gel"
              style={bgStyle(siteImages.gelImage)}
            ></div>{" "}
            <div className="service-info">
              <h3>Gel Services</h3>
              <p>Elegant finishes with a beautiful lasting shine.</p>
              <a href="/book">BOOK NOW ↗</a>
            </div>
          </div>

          <div className="service-card">
            <div
              className="service-image nailart"
              style={bgStyle(siteImages.nailArtImage)}
            ></div>{" "}
            <div className="service-info">
              <h3>Custom Nail Art</h3>
              <p>Unique designs that reflect your personality.</p>
              <a href="/book">BOOK NOW ↗</a>
            </div>
          </div>
        </div>
      </section>

      {/* GALLERY */}
      <section className="gallery" id="gallery">
        <div className="section-heading">
          <p className="eyebrow">A LITTLE INSPIRATION</p>
          <h2>The Gallery</h2>
          <p>Every detail tells a story.</p>
        </div>

        <div className="gallery-grid">
          <div
            className="gallery-item gallery-one"
            style={bgStyle(galleryUrls[0])}
          ></div>
          <div
            className="gallery-item gallery-two"
            style={bgStyle(galleryUrls[1])}
          ></div>
          <div
            className="gallery-item gallery-three"
            style={bgStyle(galleryUrls[2])}
          ></div>
          <div
            className="gallery-item gallery-four"
            style={bgStyle(galleryUrls[3])}
          ></div>
        </div>
      </section>

      {/* BOOKING SECTION */}
      <section className="booking" id="booking">
        <p className="eyebrow">YOUR NEXT APPOINTMENT AWAITS</p>

        <h2>
          Ready to get <span>Polished?</span>
        </h2>

        <p>Your perfect set is just an appointment away.</p>

        <a href="/book" className="primary-button">
          BOOK YOUR APPOINTMENT
        </a>
      </section>

      {/* FOOTER */}
      <footer id="contact">
        <div className="footer-brand">
          <h2>
            POLISHED <span>BY CAMILE</span>
          </h2>
          <p>Beauty in every detail.</p>
        </div>

        <div className="footer-links">
          <h3>EXPLORE</h3>
          <a href="/">Home</a>
          <a href="/services">Services</a>
          <a href="/gallery">Gallery</a>
          <a href="/about">About</a>
        </div>

        <div className="footer-links">
          <h3>CONNECT</h3>
          <a
            href="https://www.instagram.com/polishedbycamile"
            target="_blank"
            rel="noreferrer"
          >
            Instagram
          </a>
          <a
            href="https://www.tiktok.com/@polishedbycamile"
            target="_blank"
            rel="noreferrer"
          >
            TikTok
          </a>
          <a href="https://wa.me/18764453928" target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          <a href="tel:+18764453928">Call: (876) 445-3928</a>
        </div>

        <div className="copyright">
          © 2026 Polished by Camile. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

export default App;
