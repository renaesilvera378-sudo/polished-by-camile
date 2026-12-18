import { useState, useEffect } from "react";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db } from "../firebase";
import "./ServiceManager.css";
import "./BookingManager.css";

function ServiceManager() {
  const [categories, setCategories] = useState([]);
  const [addOns, setAddOns] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function fetchAllServiceData() {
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

        const loadedCategories = categorySnapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
          services: loadedServices.filter(
            (service) => service.categoryId === document.id,
          ),
        }));

        const loadedAddOns = addOnSnapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        }));

        setCategories(loadedCategories);
        setAddOns(loadedAddOns);
      } catch (error) {
        console.error("Error loading service data:", error);
        setErrorMessage(
          "Could not load service data. Make sure you are signed in and Firestore rules allow serviceAddOns.",
        );
      }
    }

    fetchAllServiceData();
  }, []);

  // Category state
  const [newCategory, setNewCategory] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);

  // Base service form state
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [serviceName, setServiceName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [variablePrice, setVariablePrice] = useState(false);
  const [duration, setDuration] = useState("");

  // Add-on form state
  const [editingAddOnId, setEditingAddOnId] = useState(null);
  const [addOnName, setAddOnName] = useState("");
  const [addOnDescription, setAddOnDescription] = useState("");
  const [addOnPrice, setAddOnPrice] = useState("");
  const [addOnDuration, setAddOnDuration] = useState("");

  function resetServiceForm() {
    setEditingServiceId(null);
    setServiceName("");
    setDescription("");
    setPrice("");
    setDuration("");
    setVariablePrice(false);
  }

  function resetAddOnForm() {
    setEditingAddOnId(null);
    setAddOnName("");
    setAddOnDescription("");
    setAddOnPrice("");
    setAddOnDuration("");
  }

  async function addCategory() {
    const trimmedName = newCategory.trim();
    if (!trimmedName) return;
    setErrorMessage("");

    try {
      const docRef = await addDoc(collection(db, "serviceCategories"), {
        name: trimmedName,
      });

      setCategories([
        ...categories,
        {
          id: docRef.id,
          name: trimmedName,
          services: [],
        },
      ]);

      setNewCategory("");
    } catch (error) {
      console.error("Error adding category:", error);
      setErrorMessage("Could not add category.");
    }
  }

  async function deleteCategory(categoryId) {
    setErrorMessage("");

    try {
      await deleteDoc(doc(db, "serviceCategories", categoryId));

      setCategories(
        categories.filter((category) => category.id !== categoryId),
      );

      if (selectedCategory === categoryId) {
        setSelectedCategory(null);
        resetServiceForm();
      }
    } catch (error) {
      console.error("Error deleting category:", error);
      setErrorMessage("Could not delete category.");
    }
  }

  function startEditService(categoryId, service) {
    setSelectedCategory(categoryId);
    setEditingServiceId(service.id);
    setServiceName(service.name || "");
    setDescription(service.description || "");
    setPrice(
      service.price !== null && service.price !== undefined
        ? String(service.price)
        : "",
    );
    setVariablePrice(Boolean(service.variablePrice));
    setDuration(service.duration !== undefined ? String(service.duration) : "");
  }

  async function saveService() {
    if (!serviceName.trim() || selectedCategory === null) return;
    setErrorMessage("");

    const serviceData = {
      categoryId: selectedCategory,
      name: serviceName.trim(),
      description: description.trim(),
      price: variablePrice ? null : Number(price),
      variablePrice,
      duration: Number(duration),
    };

    try {
      if (editingServiceId) {
        await updateDoc(doc(db, "services", editingServiceId), serviceData);

        const updatedService = { id: editingServiceId, ...serviceData };

        setCategories(
          categories.map((category) => ({
            ...category,
            services:
              category.id === selectedCategory
                ? category.services.some((s) => s.id === editingServiceId)
                  ? category.services.map((s) =>
                      s.id === editingServiceId ? updatedService : s,
                    )
                  : [...category.services, updatedService]
                : category.services.filter((s) => s.id !== editingServiceId),
          })),
        );
      } else {
        const docRef = await addDoc(collection(db, "services"), serviceData);

        const newService = {
          id: docRef.id,
          ...serviceData,
        };

        setCategories(
          categories.map((category) =>
            category.id === selectedCategory
              ? {
                  ...category,
                  services: [...category.services, newService],
                }
              : category,
          ),
        );
      }

      resetServiceForm();
    } catch (error) {
      console.error("Error saving service:", error);
      setErrorMessage("Could not save service.");
    }
  }

  async function deleteService(categoryId, serviceId) {
    setErrorMessage("");

    try {
      await deleteDoc(doc(db, "services", serviceId));

      setCategories(
        categories.map((category) =>
          category.id === categoryId
            ? {
                ...category,
                services: category.services.filter(
                  (service) => service.id !== serviceId,
                ),
              }
            : category,
        ),
      );

      if (editingServiceId === serviceId) {
        resetServiceForm();
      }
    } catch (error) {
      console.error("Error deleting service:", error);
      setErrorMessage("Could not delete service.");
    }
  }

  function startEditAddOn(addOn) {
    setEditingAddOnId(addOn.id);
    setAddOnName(addOn.name || "");
    setAddOnDescription(addOn.description || "");
    setAddOnPrice(addOn.price !== undefined ? String(addOn.price) : "");
    setAddOnDuration(
      addOn.duration !== undefined ? String(addOn.duration) : "",
    );
  }

  async function saveAddOn() {
    if (!addOnName.trim()) return;
    setErrorMessage("");

    const addOnData = {
      name: addOnName.trim(),
      description: addOnDescription.trim(),
      price: Number(addOnPrice) || 0,
      duration: Number(addOnDuration) || 0,
    };

    try {
      if (editingAddOnId) {
        await updateDoc(doc(db, "serviceAddOns", editingAddOnId), addOnData);

        setAddOns(
          addOns.map((addOn) =>
            addOn.id === editingAddOnId
              ? { id: editingAddOnId, ...addOnData }
              : addOn,
          ),
        );
      } else {
        const docRef = await addDoc(collection(db, "serviceAddOns"), addOnData);

        setAddOns([...addOns, { id: docRef.id, ...addOnData }]);
      }

      resetAddOnForm();
    } catch (error) {
      console.error("Error saving add-on:", error);
      setErrorMessage(
        "Could not save add-on. Check that your Firestore rules allow writing to serviceAddOns.",
      );
    }
  }

  async function deleteAddOn(addOnId) {
    setErrorMessage("");

    try {
      await deleteDoc(doc(db, "serviceAddOns", addOnId));
      setAddOns(addOns.filter((addOn) => addOn.id !== addOnId));

      if (editingAddOnId === addOnId) {
        resetAddOnForm();
      }
    } catch (error) {
      console.error("Error deleting add-on:", error);
      setErrorMessage("Could not delete add-on.");
    }
  }

  return (
    <div className="service-manager">
      <header className="manager-header">
        <div>
          <p>POLISHED BY CAMILE</p>
          <h1>Service Manager</h1>
          <span>
            Manage your categories, base services, and booking add-ons.
          </span>
        </div>

        <nav className="bm-nav">
          <a href="/admin/bookings" className="bm-nav-link">
            Bookings
          </a>
          <a href="/admin/services" className="bm-nav-link active">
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

      {errorMessage && <p className="manager-error">{errorMessage}</p>}

      {/* 1. SERVICE CATEGORIES */}
      <section className="manager-section">
        <h2>Service Categories</h2>

        <div className="category-input">
          <input
            type="text"
            placeholder="Enter a new category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
          />

          <button onClick={addCategory}>Add Category</button>
        </div>

        <div className="manager-categories">
          {categories.map((category) => (
            <div
              className={`manager-category ${
                selectedCategory === category.id ? "selected" : ""
              }`}
              key={category.id}
            >
              <button
                className="category-select"
                onClick={() => setSelectedCategory(category.id)}
              >
                {category.name}
                <span>{category.services.length} services</span>
              </button>

              <button
                className="delete-button"
                onClick={() => deleteCategory(category.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 2. BASE SERVICES */}
      {selectedCategory !== null && (
        <section className="manager-section">
          <h2>
            {editingServiceId ? "Edit Base Service" : "Add a Base Service"}
          </h2>

          <div className="service-form">
            <label>Service Name</label>
            <input
              type="text"
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              placeholder="e.g. Acrylic Full Set — Short"
            />

            <label>Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what's included in this base set..."
            />

            <label>Base Price (JMD)</label>
            <input
              type="number"
              value={price}
              disabled={variablePrice}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Enter starting price"
            />

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={variablePrice}
                onChange={(e) => setVariablePrice(e.target.checked)}
              />
              Price varies (final price confirmed after inspo review)
            </label>

            <label>Duration (minutes)</label>
            <input
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 120"
            />

            <div className="form-actions">
              <button onClick={saveService}>
                {editingServiceId ? "Save Changes" : "Add Base Service"}
              </button>

              {editingServiceId && (
                <button
                  type="button"
                  className="secondary-action"
                  onClick={resetServiceForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {categories.map(
        (category) =>
          category.services.length > 0 && (
            <section className="manager-section" key={category.id}>
              <h2>{category.name} — Base Services</h2>

              {category.services.map((service) => (
                <div className="service-item" key={service.id}>
                  <div>
                    <h3>{service.name}</h3>
                    <p>{service.description}</p>
                    <span>
                      {service.variablePrice
                        ? "Price varies"
                        : `From JMD $${Number(service.price || 0).toLocaleString()}`}
                    </span>
                    <span> · {service.duration} minutes</span>
                  </div>

                  <div className="item-actions">
                    <button
                      type="button"
                      className="edit-button"
                      onClick={() => startEditService(category.id, service)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => deleteService(category.id, service.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </section>
          ),
      )}

      {/* 3. BOOKING ADD-ONS */}
      <section className="manager-section">
        <h2>{editingAddOnId ? "Edit Add-On" : "Add-Ons"}</h2>
        <p className="section-note">
          Optional extras customers can tick on top of any base set (e.g.,
          Soak-Off, French Tips, Ombré, Chrome, Nail Art, Charms, Extra Length).
        </p>

        <div className="service-form">
          <label>Add-On Name</label>
          <input
            type="text"
            value={addOnName}
            onChange={(e) => setAddOnName(e.target.value)}
            placeholder="e.g. Soak-Off / Removal"
          />

          <label>Description (optional)</label>
          <input
            type="text"
            value={addOnDescription}
            onChange={(e) => setAddOnDescription(e.target.value)}
            placeholder="e.g. Removal of previous acrylic or gel set"
          />

          <div className="inline-fields">
            <div>
              <label>Extra Price (JMD)</label>
              <input
                type="number"
                value={addOnPrice}
                onChange={(e) => setAddOnPrice(e.target.value)}
                placeholder="e.g. 1000"
              />
            </div>

            <div>
              <label>Extra Time (minutes)</label>
              <input
                type="number"
                value={addOnDuration}
                onChange={(e) => setAddOnDuration(e.target.value)}
                placeholder="e.g. 30"
              />
            </div>
          </div>

          <div className="form-actions">
            <button onClick={saveAddOn}>
              {editingAddOnId ? "Save Add-On" : "Add Add-On"}
            </button>

            {editingAddOnId && (
              <button
                type="button"
                className="secondary-action"
                onClick={resetAddOnForm}
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        {addOns.length > 0 && (
          <div className="addons-list">
            {addOns.map((addOn) => (
              <div className="service-item" key={addOn.id}>
                <div>
                  <h3>{addOn.name}</h3>
                  {addOn.description && <p>{addOn.description}</p>}
                  <span>+JMD ${Number(addOn.price || 0).toLocaleString()}</span>
                  <span> · +{addOn.duration || 0} minutes</span>
                </div>

                <div className="item-actions">
                  <button
                    type="button"
                    className="edit-button"
                    onClick={() => startEditAddOn(addOn)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="delete-button"
                    onClick={() => deleteAddOn(addOn.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default ServiceManager;
