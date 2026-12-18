import { useState } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { useNavigate, useSearchParams } from "react-router-dom";
import { auth, db } from "../firebase";
import logo from "../assets/logo.png";
import "./Login.css";

function Login() {
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get("redirect");
  const safeRedirect =
    redirectPath && redirectPath.startsWith("/") && !redirectPath.startsWith("//")
      ? redirectPath
      : null;

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setMessage("");
  }

  async function redirectByRole(user) {
    try {
      const adminSnap = await getDoc(doc(db, "admins", user.uid));
      const adminData = adminSnap.data();

      if (
        adminSnap.exists() &&
        adminData?.active === true &&
        (adminData?.role === "owner" || adminData?.role === "admin")
      ) {
        navigate("/admin/services");
        return;
      }
    } catch (err) {
      console.error("Error checking user role:", err);
    }

    if (safeRedirect) {
      navigate(safeRedirect);
      return;
    }

    navigate("/account");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);

    try {
      if (mode === "login") {
        const credential = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        await redirectByRole(credential.user);
      } else {
        const trimmedFirst = firstName.trim();
        const trimmedLast = lastName.trim();

        if (!trimmedFirst || !trimmedLast) {
          setError("Please enter both your first and last name.");
          setSubmitting(false);
          return;
        }

        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );

        await updateProfile(credential.user, {
          displayName: `${trimmedFirst} ${trimmedLast}`,
        });

        await setDoc(doc(db, "users", credential.user.uid), {
          firstName: trimmedFirst,
          lastName: trimmedLast,
          email: email.trim().toLowerCase(),
          role: "customer",
          createdAt: serverTimestamp(),
        });

        navigate(safeRedirect || "/account");
      }
    } catch (err) {
      console.error("Auth error:", err);

      if (err.code === "auth/email-already-in-use") {
        setError("An account with this email already exists. Try logging in.");
      } else if (err.code === "auth/weak-password") {
        setError("Password must be at least 6 characters.");
      } else if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/wrong-password" ||
        err.code === "auth/user-not-found"
      ) {
        setError("Invalid email or password.");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordReset() {
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Enter your email above first, then click Forgot password.");
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage("Password reset link sent! Check your email inbox.");
    } catch (err) {
      console.error("Password reset error:", err);
      setError("Could not send reset email. Double-check your email address.");
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-header">
        <a href="/" className="auth-logo" aria-label="Polished by Camile Home">
          <img src={logo} alt="Polished by Camile" style={{ height: "48px", display: "block" }} />
        </a>
        <a href="/" className="auth-back-link">
          ← Back to Website
        </a>
      </header>

      <main className="auth-container">
        <div className="auth-card">
          <p className="auth-eyebrow">POLISHED BY CAMILE</p>
          <h1>{mode === "login" ? "Welcome Back" : "Create Account"}</h1>
          <p className="auth-subtitle">
            {mode === "login"
              ? "Sign in to manage your appointments."
              : "Sign up in seconds with your name and password."}
          </p>

          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              Log In
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === "signup" ? "active" : ""}`}
              onClick={() => switchMode("signup")}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            {mode === "signup" && (
              <div className="auth-name-row">
                <div>
                  <label>First Name</label>
                  <input
                    type="text"
                    placeholder="First name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label>Last Name</label>
                  <input
                    type="text"
                    placeholder="Last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label>Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label>Password</label>
              <input
                type="password"
                placeholder={
                  mode === "signup" ? "At least 6 characters" : "Your password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && <p className="auth-error">{error}</p>}
            {message && <p className="auth-success">{message}</p>}

            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting
                ? "Please wait..."
                : mode === "login"
                  ? "Log In"
                  : "Create Account"}
            </button>

            {mode === "login" && (
              <button
                type="button"
                className="auth-link-button"
                onClick={handlePasswordReset}
              >
                Forgot password?
              </button>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}

export default Login;
