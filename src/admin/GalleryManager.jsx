import { useState, useEffect } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import "./BookingManager.css";

const CLOUDINARY_CLOUD_NAME = "o8ckbwba";
const CLOUDINARY_UPLOAD_PRESET = "polished_uploads";

const SITE_SLOTS = [
  { key: "heroImage", label: "Home Hero Banner" },
  { key: "aboutImage", label: "About Page Photo" },
  { key: "acrylicImage", label: "Home — Acrylic Nails Card" },
  { key: "gelImage", label: "Home — Gel Services Card" },
  { key: "nailArtImage", label: "Home — Custom Nail Art Card" },
];

const GALLERY_CATEGORIES = [
  "Acrylic Nails",
  "Gel Services",
  "Nail Art",
  "Manicures",
  "Pedicures",
  "Toes",
];

async function uploadToCloudinary(file) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  const data = await response.json();
  if (!response.ok || !data.secure_url) {
    throw new Error(data.error?.message || "Cloudinary upload failed.");
  }

  return data.secure_url;
}

function GalleryManager() {
  const [siteImages, setSiteImages] = useState({});
  const [galleryItems, setGalleryItems] = useState([]);
  const [category, setCategory] = useState("Acrylic Nails");
  const [caption, setCaption] = useState("");
  const [galleryFile, setGalleryFile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadImages() {
      try {
        const [siteSnap, gallerySnap] = await Promise.all([
          getDoc(doc(db, "siteImages", "default")).catch(() => null),
          getDocs(collection(db, "galleryImages")),
        ]);

        if (siteSnap && siteSnap.exists()) {
          setSiteImages(siteSnap.data());
        }

        const loaded = gallerySnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setGalleryItems(loaded);
      } catch (err) {
        console.error("Error loading images:", err);
        setError("Couldn't load images right now. Check your Firestore rules.");
      } finally {
        setLoading(false);
      }
    }

    loadImages();
  }, []);

  async function handleSiteImageUpload(slotKey, file) {
    if (!file) return;
    setUploading(true);
    setNotice("");
    setError("");

    try {
      const url = await uploadToCloudinary(file);

      await setDoc(
        doc(db, "siteImages", "default"),
        {
          [slotKey]: url,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      setSiteImages((prev) => ({ ...prev, [slotKey]: url }));
      setNotice("Site photo updated!");
    } catch (err) {
      console.error("Site image upload error:", err);
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  }

  async function handleAddGalleryPhoto(e) {
    e.preventDefault();
    if (!galleryFile) {
      setError("Please pick an image file first.");
      return;
    }

    setUploading(true);
    setNotice("");
    setError("");

    try {
      const url = await uploadToCloudinary(galleryFile);

      const docRef = await addDoc(collection(db, "galleryImages"), {
        url,
        category,
        caption: caption.trim(),
        createdAt: serverTimestamp(),
      });

      setGalleryItems((prev) => [
        { id: docRef.id, url, category, caption: caption.trim() },
        ...prev,
      ]);
      setGalleryFile(null);
      setCaption("");
      e.target.reset();
      setNotice("Photo added to the gallery!");
    } catch (err) {
      console.error("Gallery upload error:", err);
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteGalleryPhoto(item) {
    setNotice("");
    setError("");
    try {
      await deleteDoc(doc(db, "galleryImages", item.id));
      setGalleryItems((prev) => prev.filter((g) => g.id !== item.id));
      setNotice("Photo removed from the gallery.");
    } catch (err) {
      console.error("Delete photo error:", err);
      setError("Couldn't remove that photo.");
    }
  }

  return (
    <div className="bm-page">
      <header className="bm-header">
        <div>
          <p className="bm-eyebrow">ADMIN DASHBOARD</p>
          <h1>
            Gallery & <span>Site Images</span>
          </h1>
        </div>
        <nav className="bm-nav">
          <a href="/admin/bookings" className="bm-nav-link">
            Bookings
          </a>
          <a href="/admin/services" className="bm-nav-link">
            Services
          </a>
          <a href="/admin/gallery" className="bm-nav-link active">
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

        <section className="bm-card">
          <h2>Main Website Photos</h2>
          <p className="bm-muted">
            Upload a new image to replace any placeholder photo on the Home or
            About pages.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
              gap: "16px",
            }}
          >
            {SITE_SLOTS.map((slot) => (
              <div className="bm-item" key={slot.key}>
                <p
                  style={{
                    margin: "0 0 10px",
                    fontWeight: 600,
                    fontSize: "14px",
                  }}
                >
                  {slot.label}
                </p>
                {siteImages[slot.key] ? (
                  <img
                    src={siteImages[slot.key]}
                    alt={slot.label}
                    style={{
                      width: "100%",
                      height: "140px",
                      objectFit: "cover",
                      borderRadius: "8px",
                      marginBottom: "10px",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      height: "140px",
                      borderRadius: "8px",
                      border: "1px dashed #3c3240",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#9e939f",
                      fontSize: "12px",
                      marginBottom: "10px",
                    }}
                  >
                    Using default placeholder
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) =>
                    handleSiteImageUpload(slot.key, e.target.files?.[0])
                  }
                  style={{ width: "100%", fontSize: "12px", color: "#d5cdd2" }}
                />
              </div>
            ))}
          </div>
        </section>

        <section className="bm-card">
          <h2>Add a Gallery Photo</h2>
          <form
            onSubmit={handleAddGalleryPhoto}
            style={{
              display: "grid",
              gap: "12px",
              maxWidth: "460px",
              marginBottom: "24px",
            }}
          >
            <select
              className="bm-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {GALLERY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Short caption (optional)"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />

            <input
              type="file"
              accept="image/*"
              onChange={(e) => setGalleryFile(e.target.files?.[0] || null)}
              style={{ color: "#d5cdd2", fontSize: "13px" }}
            />

            <button
              type="submit"
              className="bm-btn primary"
              disabled={uploading}
            >
              {uploading ? "Uploading..." : "Upload to Gallery"}
            </button>
          </form>

          {loading ? (
            <p className="bm-muted">Loading gallery photos...</p>
          ) : galleryItems.length === 0 ? (
            <p className="bm-muted">
              No uploaded gallery photos yet—the public page shows your starter
              placeholders until you add some here.
            </p>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                gap: "16px",
              }}
            >
              {galleryItems.map((item) => (
                <div className="bm-item" key={item.id}>
                  <img
                    src={item.url}
                    alt={item.caption || item.category}
                    style={{
                      width: "100%",
                      height: "180px",
                      objectFit: "cover",
                      borderRadius: "8px",
                      marginBottom: "10px",
                    }}
                  />
                  <p
                    style={{
                      margin: "0 0 4px",
                      fontSize: "13px",
                      fontWeight: 600,
                    }}
                  >
                    {item.category}
                  </p>
                  {item.caption && (
                    <p className="bm-sub" style={{ marginBottom: "10px" }}>
                      {item.caption}
                    </p>
                  )}
                  <button
                    type="button"
                    className="bm-btn danger"
                    onClick={() => handleDeleteGalleryPhoto(item)}
                  >
                    Delete Photo
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default GalleryManager;
