// UKPCS-Test/js/auth-guard.js (Auth Guard + Official Logo + Favicon + Page Analytics + Clean Sign-Out)
import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { doc, setDoc, increment } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

document.documentElement.style.visibility = "hidden";

function injectChrome() {
  // 1. Official UKPCS Test Mocks sidebar logo + browser tab favicon
  const brand = document.querySelector(".sidebar-brand");
  if (brand && !brand.dataset.logoApplied) {
    brand.dataset.logoApplied = "1";
    brand.innerHTML = `<img src="./logo.png" alt="UKPCS Test Mocks" style="width:100%;max-width:186px;height:auto;display:block;object-fit:contain;" />`;
  }
  if (!document.querySelector('link[rel="icon"]')) {
    const fav = document.createElement("link");
    fav.rel = "icon";
    fav.type = "image/png";
    fav.href = "./logo.png";
    document.head.appendChild(fav);
  }

  // 2. Sign Out button
  if (document.getElementById("ukSignOutBtn")) return;

  const iconSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`;

  async function handleLogout() {
    if (!confirm("Sign out of UKPCS Prelims?")) return;
    try {
      await signOut(auth);
    } catch {}
    localStorage.removeItem("ukpcs_user_v1");
    location.replace("login.html?switch=1");
  }

  const sidebarBottom = document.querySelector(".sidebar-bottom");
  if (sidebarBottom) {
    const btn = document.createElement("button");
    btn.id = "ukSignOutBtn";
    btn.type = "button";
    btn.setAttribute("aria-label", "Sign out");
    btn.innerHTML = `${iconSvg}<span>Sign Out</span>`;
    btn.style.cssText =
      "width:100%;display:flex;align-items:center;gap:0.65rem;padding:0.58rem 0.78rem;margin-bottom:0.35rem;border-radius:12px;border:1px solid var(--border,rgba(15,23,42,0.08));background:transparent;color:var(--muted,#64748b);font-family:inherit;font-size:0.84rem;font-weight:600;cursor:pointer;text-align:left;transition:color .18s ease,border-color .18s ease,background .18s ease;";
    btn.onmouseenter = () => {
      btn.style.color = "#dc2626";
      btn.style.borderColor = "rgba(220,38,38,0.32)";
      btn.style.background = "rgba(220,38,38,0.08)";
    };
    btn.onmouseleave = () => {
      btn.style.color = "var(--muted,#64748b)";
      btn.style.borderColor = "var(--border,rgba(15,23,42,0.08))";
      btn.style.background = "transparent";
    };
    btn.onclick = handleLogout;
    sidebarBottom.insertBefore(btn, sidebarBottom.firstChild);
  }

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
    document.addEventListener("DOMContentLoaded", injectChrome, { once: true });
  } else {
    injectChrome();
  }

  const key = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/i, "").toLowerCase();
  if (["index", "topics", "books", "progress", "leaderboard"].includes(key)) {
    setDoc(doc(db, "analytics", "pages"), { [key]: increment(1) }, { merge: true }).catch(() => {});
  }
});