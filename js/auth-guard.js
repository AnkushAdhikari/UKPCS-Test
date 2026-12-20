// UKPCS-Test/js/auth-guard.js (Auth Guard + Page Analytics + Auto Sign-Out Button)
import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { doc, setDoc, increment } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

document.documentElement.style.visibility = "hidden";

function injectSignOutButton() {
  if (document.getElementById("ukSignOutBtn")) return;

  const iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`;

  async function handleLogout() {
    if (!confirm("Sign out of UKPCS Prelims?")) return;
    try {
      await signOut(auth);
    } catch {}
    localStorage.removeItem("ukpcs_user_v1");
    location.replace("login.html?switch=1");
  }

  // 1. Desktop sidebar footer (next to theme toggle)
  const sidebarBottom = document.querySelector(".sidebar-bottom");
  if (sidebarBottom) {
    sidebarBottom.style.display = "flex";
    sidebarBottom.style.flexDirection = "row";
    sidebarBottom.style.alignItems = "center";
    sidebarBottom.style.justifyContent = "space-between";
    sidebarBottom.style.gap = "0.5rem";

    const btn = document.createElement("button");
    btn.id = "ukSignOutBtn";
    btn.type = "button";
    btn.setAttribute("aria-label", "Sign out");
    btn.innerHTML = `${iconSvg}<span>Sign Out</span>`;
    btn.style.cssText =
      "display:inline-flex;align-items:center;gap:0.4rem;padding:0.42rem 0.72rem;border-radius:999px;border:1px solid var(--border-strong,rgba(15,23,42,0.16));background:transparent;color:var(--muted,#64748b);font-family:inherit;font-size:0.76rem;font-weight:700;cursor:pointer;transition:color .18s ease,border-color .18s ease,background .18s ease;";
    btn.onmouseenter = () => {
      btn.style.color = "#dc2626";
      btn.style.borderColor = "rgba(220,38,38,0.38)";
      btn.style.background = "rgba(220,38,38,0.08)";
    };
    btn.onmouseleave = () => {
      btn.style.color = "var(--muted,#64748b)";
      btn.style.borderColor = "var(--border-strong,rgba(15,23,42,0.16))";
      btn.style.background = "transparent";
    };
    btn.onclick = handleLogout;
    sidebarBottom.appendChild(btn);
  }

  // 2. Mobile bottom nav (compact Sign Out button)
  const mobileNav = document.querySelector(".mobile-nav");
  if (mobileNav && !document.getElementById("ukMobileSignOutBtn")) {
    const mBtn = document.createElement("a");
    mBtn.id = "ukMobileSignOutBtn";
    mBtn.href = "#";
    mBtn.setAttribute("aria-label", "Sign out");
    mBtn.innerHTML = `${iconSvg}Out`;
    mBtn.onclick = (e) => {
      e.preventDefault();
      handleLogout();
    };
    mobileNav.appendChild(mBtn);
  }
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    const page = location.pathname.split("/").pop() || "index.html";
    location.replace(`login.html?next=${encodeURIComponent(page + location.search)}`);
    return;
  }

  document.documentElement.style.visibility = "";
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectSignOutButton, { once: true });
  } else {
    injectSignOutButton();
  }

  const key = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/i, "").toLowerCase();
  if (["index", "topics", "books", "progress", "leaderboard"].includes(key)) {
    setDoc(doc(db, "analytics", "pages"), { [key]: increment(1) }, { merge: true }).catch(() => {});
  }
});