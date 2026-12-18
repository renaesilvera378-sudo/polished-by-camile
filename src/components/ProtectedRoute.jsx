import { useState, useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

function ProtectedRoute({ children, requireAdmin = false }) {
  const [status, setStatus] = useState("loading");
  const location = useLocation;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setStatus("unauthenticated");
        return;
      }

      if (!requireAdmin) {
        setStatus("authorized");
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, "admins", user.uid));
        const adminData = adminSnap.data();

        if (
          adminSnap.exists() &&
          adminData?.active === true &&
          (adminData?.role === "owner" || adminData?.role === "admin")
        ) {
          setStatus("authorized");
        } else {
          setStatus("forbidden");
        }
      } catch (error) {
        console.error("Error verifying admin role:", error);
        setStatus("forbidden");
      }
    });

    return () => unsubscribe();
  }, [requireAdmin]);

  if (status === "loading") {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#0a090b",
          color: "#b8aeb7",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "inherit",
        }}
      >
        Checking access...
      </div>
    );
  }

  if (status === "unauthenticated") {
    const redirectTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectTo}`} replace />;
  }

  if (status === "forbidden") {
    return <Navigate to="/account" replace />;
  }

  return children;
}

export default ProtectedRoute;
