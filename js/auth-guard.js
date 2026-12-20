// UKPCS-Test/js/auth-guard.js
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { doc, setDoc, increment } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Hide page until auth check finishes so nothing flashes before redirect
document.documentElement.style.visibility = "hidden";

onAuthStateChanged(auth, (user) => {
  if (!user) {
    const page = location.pathname.split("/").pop() || "index.html";
    location.replace(`login.html?next=${encodeURIComponent(page + location.search)}`);
    return;
  }

  // Authenticated: reveal page immediately
  document.documentElement.style.visibility = "";

  // Log live page view for admin.html (once per page load, non-blocking)
  const key = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/i, "").toLowerCase();
  if (["index", "topics", "books", "progress", "leaderboard"].includes(key)) {
    setDoc(doc(db, "analytics", "pages"), { [key]: increment(1) }, { merge: true }).catch(() => {});
  }
});