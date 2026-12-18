import { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import Navbar from "../components/Navbar";
import "./Services.css";

function Services() {
  const [categories, setCategories] = useState([]);
  const [addOns, setAddOns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchPublicServices() {
      try {
        const [categorySnapshot, serviceSnapshot, addOnSnapshot] =
          await Promise.all([
            getDocs(collection(db, "serviceCategories")),
            getDocs(collection(db, "services")),
            getDocs(collection(db, "serviceAddOns")),
          ]);

        const loadedServices = serviceSnapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        }));

        const loadedCategories = categorySnapshot.docs
          .map((document) => ({
            id: document.id,
            ...document.data(),
            services: loadedServices.filter(
              (service) => service.categoryId === document.id,
            ),
          }))
          .filter((category) => category.services.length > 0);

        const loadedAddOns = addOnSnapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        }));

        setCategories(loadedCategories);
        setAddOns(loadedAddOns);
      } catch (err) {
        console.error("Error loading services:", err);
        setError("We couldn't load services right now. Please try again soon.");
      } finally {
        setLoading(false);
      }
    }

    fetchPublicServices();
  }, []);

  return (
    <div className="services-page">
      <Navbar />

      <section className="services-hero">
        <p>THE ART OF BEAUTY</p>

        <h1>
          Our <span>Services</span>
        </h1>

        <p>
          Discover your perfect look. Explore our base nail services,
          manicures, pedicures, and optional add-ons to customise your set.
        </p>
      </section>

      <section className="services-list">
        <div className="services-title">
          <p>EXPLORE OUR OFFERINGS</p>
          <h2>Designed Around You</h2>
        </div>

        {loading && <p className="services-status">Loading services...</p>}
        {error && <p className="services-status error">{error}</p>}

        {!loading && !error && categories.length === 0 && (
          <p className="services-status">
            New services are being updated. Check back soon!
          </p>
        )}

        {!loading &&
          !error &&
          categories.map((category) => (
            <div className="service-category-block" key={category.id}>
              <h3 className="category-heading">{category.name}</h3>

              <div className="live-services-grid">
                {category.services.map((service) => (
                  <div className="live-service-card" key={service.id}>
                    <div className="live-service-top">
                      <h4>{service.name}</h4>
                      <span className="service-price">
                        {service.variablePrice
                          ? "Price varies"
                          : `From JMD $${Number(service.price || 0).toLocaleString()}`}
                      </span>
                    </div>

                    {service.description && (
                      <p className="live-service-desc">{service.description}</p>
                    )}

                    <div className="live-service-footer">
                      <span className="service-duration">
                        {service.duration || 0} mins
                      </span>
                      <a href={`/book?service=${service.id}`}>BOOK THIS SERVICE ↗</a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

        {!loading && !error && addOns.length > 0 && (
          <div className="addons-section">
            <div className="services-title">
              <p>CUSTOMISE YOUR SET</p>
              <h2>Optional Add-Ons</h2>
            </div>

            <div className="live-addons-grid">
              {addOns.map((addOn) => (
                <div className="live-addon-card" key={addOn.id}>
                  <div className="live-service-top">
                    <h4>{addOn.name}</h4>
                    <span className="service-price">
                      +JMD ${Number(addOn.price || 0).toLocaleString()}
                    </span>
                  </div>

                  {addOn.description && (
                    <p className="live-service-desc">{addOn.description}</p>
                  )}

                  <span className="service-duration">
                    +{addOn.duration || 0} mins
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="services-cta">
        <p>YOUR NEXT LOOK STARTS HERE</p>

        <h2>
          Let's Get You <span>Polished.</span>
        </h2>

        <a href="/book">BOOK AN APPOINTMENT</a>
      </section>

      <footer className="services-footer">
        <h2>
          POLISHED <span>BY CAMILE</span>
        </h2>
        <p>Beauty in every detail.</p>
        <p>© 2026 Polished by Camile. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default Services;
