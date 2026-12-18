import { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import Navbar from "../components/Navbar";
import "./Gallery.css";

const defaultGalleryImages = [
  {
    image:
      "https://images.unsplash.com/photo-1610992015732-2449b76344bc?auto=format&fit=crop&w=900&q=85",
    category: "Acrylic Nails",
  },
  {
    image:
      "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=85",
    category: "Nail Art",
  },
  {
    image:
      "https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=900&q=85",
    category: "Gel Nails",
  },
  {
    image:
      "https://images.unsplash.com/photo-1604902396830-aca29e19b067?auto=format&fit=crop&w=900&q=85",
    category: "Nail Designs",
  },
];

function Gallery() {
  const [galleryImages, setGalleryImages] = useState(defaultGalleryImages);

  useEffect(() => {
    async function loadGallery() {
      try {
        const snapshot = await getDocs(collection(db, "galleryImages"));
        if (!snapshot.empty) {
          const uploaded = snapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              image: data.url,
              category: data.category || "Gallery",
              caption: data.caption || "",
            };
          });
          setGalleryImages(uploaded);
        }
      } catch (err) {
        console.error("Error loading gallery:", err);
      }
    }

    loadGallery();
  }, []);

  return (
    <div className="gallery-page">
      <Navbar />

      <section className="gallery-hero">
        <p>OUR WORK • OUR PASSION</p>

        <h1>
          The <span>Gallery</span>
        </h1>

        <p>A collection of creativity, detail and beautiful nail artistry.</p>
      </section>

      <section className="gallery-collection">
        <div className="gallery-page-grid">
          {galleryImages.map((item, index) => (
            <div className="gallery-page-card" key={item.id || index}>
              <img src={item.image} alt={item.caption || item.category} />

              <div className="gallery-image-overlay">
                <p>{item.caption || item.category}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="gallery-cta">
        <p>INSPIRED BY WHAT YOU SEE?</p>

        <h2>
          Let's Create Your <span>Next Look.</span>
        </h2>

        <a href="/book">BOOK AN APPOINTMENT</a>
      </section>

      <footer className="gallery-footer">
        <h2>
          POLISHED <span>BY CAMILE</span>
        </h2>

        <p>Beauty in every detail.</p>

        <p>© 2026 Polished by Camile. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default Gallery;
