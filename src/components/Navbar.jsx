import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase";
import logo from "../assets/logo.png";
import "./Navbar.css";

function Navbar() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setSignedIn(Boolean(user));
    });

    return () => unsubscribe();
  }, []);

  return (
    <header className="site-navbar">
      <a href="/" className="site-logo" aria-label="Polished by Camile Home">
        <img src={logo} alt="Polished by Camile" />
      </a>

      <nav className="site-nav-links">
        <a href="/">Home</a>
        <a href="/services">Services</a>
        <a href="/gallery">Gallery</a>
        <a href="/about">About</a>
        <a href="/contact">Contact</a>
      </nav>

      <a
        href={signedIn ? "/account" : "/login"}
        className="site-auth-button"
      >
        {signedIn ? "MY ACCOUNT" : "LOG IN / SIGN UP"}
      </a>
    </header>
  );
}

export default Navbar;
