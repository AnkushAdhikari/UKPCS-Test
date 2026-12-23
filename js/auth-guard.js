// UKPCS-Test/js/auth-guard.js
// Auth Guard + Official Logo + Favicon + Digital Books Nav + Site-Wide Mobile Layout + Page Analytics + Clean Sign-Out
import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { doc, setDoc, increment } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

document.documentElement.style.visibility = "hidden";

function injectMobileStyles() {
  if (document.getElementById("ukMobilePolish")) return;
  const style = document.createElement("style");
  style.id = "ukMobilePolish";
  style.textContent = `
    .uk-mobile-header { display: none; }

    @media (max-width: 820px) {
      html, body { overflow-x: hidden; }

      /* Sticky Frosted Mobile Top Bar (Logo + Theme Toggle + Sign Out) */
      .uk-mobile-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        position: sticky;
        top: 0;
        z-index: 65;
        height: 58px;
        padding: 0 0.9rem;
        background: var(--surface, rgba(255, 255, 255, 0.92));
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-bottom: 1px solid var(--border, rgba(15, 23, 42, 0.08));
      }
      [data-theme="dark"] .uk-mobile-header {
        background: rgba(13, 19, 36, 0.92);
        border-bottom-color: rgba(148, 163, 184, 0.14);
      }
      .uk-mh-brand {
        display: flex;
        align-items: center;
        text-decoration: none;
      }
      .uk-mh-brand img {
        height: 29px;
        width: auto;
        max-width: 155px;
        object-fit: contain;
        display: block;
      }
      .uk-mh-actions {
        display: flex;
        align-items: center;
        gap: 0.45rem;
      }
      .uk-mh-btn {
        width: 36px;
        height: 36px;
        border-radius: 11px;
        border: 1px solid var(--border, rgba(15, 23, 42, 0.1));
        background: var(--surface-alt, rgba(241, 245, 249, 0.85));
        color: var(--text, #0f172a);
        display: grid;
        place-items: center;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      [data-theme="dark"] .uk-mh-btn {
        background: rgba(255, 255, 255, 0.07);
        border-color: rgba(148, 163, 184, 0.18);
        color: #f1f5f9;
      }
      .uk-mh-btn.is-logout { color: #dc2626; }
      .uk-mh-btn svg {
        width: 17px;
        height: 17px;
        stroke: currentColor;
        fill: none;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      /* Cleaner Mobile Page Spacing */
      .main-inner {
        padding: 0.95rem 0.9rem calc(5.6rem + env(safe-area-inset-bottom, 0px)) !important;
      }
      .app-footer {
        padding: 0.9rem 0.9rem calc(5.6rem + env(safe-area-inset-bottom, 0px)) !important;
        font-size: 0.74rem !important;
        gap: 0.35rem !important;
      }

      /* Topbar & Search */
      .topbar {
        flex-direction: column;
        align-items: stretch !important;
        gap: 0.7rem !important;
        margin-bottom: 1rem !important;
      }
      .welcome-name {
        font-size: 1.32rem !important;
        line-height: 1.2 !important;
      }
      .welcome-sub { font-size: 0.82rem !important; }
      .search-wrap {
        width: 100% !important;
        min-width: 0 !important;
      }

      /* Side-by-Side Compact KPI Pair on Phones */
      .fynex-kpi-pair {
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 0.65rem !important;
      }
      .grad-kpi {
        padding: 0.9rem 0.85rem !important;
        border-radius: 16px !important;
      }
      .grad-kpi-val { font-size: 1.55rem !important; }
      .grad-kpi-label { font-size: 0.74rem !important; }
      .grad-kpi-chip { font-size: 0.65rem !important; padding: 0.16rem 0.45rem !important; }
      .grad-kpi-sub { font-size: 0.7rem !important; }

      /* Horizontal Swipeable Filter Pills (Topics & Digital Books) */
      .controls-row {
        flex-wrap: nowrap !important;
        overflow-x: auto !important;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        padding-bottom: 4px;
      }
      .controls-row::-webkit-scrollbar { display: none; }
      .controls-row .btn { flex-shrink: 0; }

      /* 3D Magnetic Cards (Full Width, Zero Overflow) */
      .tilt-grid {
        grid-template-columns: 1fr !important;
        gap: 0.95rem !important;
      }
      .tilt-card { border-radius: 20px !important; }
      .tilt-body { padding: 1.1rem 1.1rem 1rem !important; }
      .tilt-title { font-size: 1.12rem !important; }
      .tilt-footer { padding: 0.85rem 1.1rem !important; }

      /* Tables & Cards */
      .card { padding: 1rem !important; border-radius: 16px !important; }
      table { font-size: 0.8rem !important; }
      th, td { padding: 0.55rem 0.45rem !important; }

      /* CBT Exam View on Phones */
      .cbt-body { grid-template-columns: 1fr !important; }
      .cbt-q-col { border-right: none !important; border-bottom: 1px solid #cbd5e1; }
      .cbt-q-scroll { max-height: none !important; padding: 1rem !important; }
      .cbt-footer-bar { padding: 0.7rem 0.85rem !important; }
      .cbt-btn { flex: 1 1 auto; text-align: center; padding: 0.58rem 0.7rem !important; }

      /* Polished App-Style Bottom Navigation */
      .mobile-nav {
        padding: 0.42rem 0.35rem calc(0.45rem + env(safe-area-inset-bottom, 0px)) !important;
        gap: 0.15rem !important;
        box-shadow: 0 -8px 24px rgba(15, 23, 42, 0.08);
      }
      .mobile-nav a {
        flex: 1 1 0;
        min-width: 0;
        padding: 0.32rem 0.2rem !important;
        font-size: 0.65rem !important;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .mobile-nav svg { width: 18px !important; height: 18px !important; }
    }
  `;
  document.head.appendChild(style);
}

function injectChrome() {
  injectMobileStyles();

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

  // 2. Digital Books link right below Book-Wise (desktop sidebar + mobile nav)
  const digitalIcon = `<svg class="nav-svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7" x2="16" y2="7"/><line x1="9" y1="11" x2="16" y2="11"/></svg>`;
  const isDigitalPage = (location.pathname.split("/").pop() || "").toLowerCase() === "digital-books.html";

  const sideNav = document.querySelector(".side-nav");
  if (sideNav && !sideNav.querySelector('a[href="digital-books.html"]')) {
    const link = document.createElement("a");
    link.href = "digital-books.html";
    link.className = "side-link" + (isDigitalPage ? " active" : "");
    link.innerHTML = `${digitalIcon}<span>Digital Books</span>`;
    const booksLink = sideNav.querySelector('a[href="books.html"]');
    if (booksLink) booksLink.insertAdjacentElement("afterend", link);
    else sideNav.appendChild(link);
  }

  const mobileNav = document.querySelector(".mobile-nav");
  if (mobileNav && !mobileNav.querySelector('a[href="digital-books.html"]')) {
    const mLink = document.createElement("a");
    mLink.href = "digital-books.html";
    if (isDigitalPage) mLink.className = "active";
    mLink.innerHTML = `${digitalIcon}Library`;
    const mBooks = mobileNav.querySelector('a[href="books.html"]');
    if (mBooks) mBooks.replaceWith(mLink);
    else mobileNav.appendChild(mLink);
  }

  const logoutIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`;
  const sunSvg = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
  const moonSvg = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

  async function handleLogout() {
    if (!confirm("Sign out of UKPCS Prelims?")) return;
    try {
      await signOut(auth);
    } catch {}
    localStorage.removeItem("ukpcs_user_v1");
    location.replace("login.html?switch=1");
  }

  // 3. Sticky Mobile Top Header (Official Logo + Theme Toggle + Sign Out)
  const mainArea = document.querySelector(".main-area");
  if (mainArea && !document.getElementById("ukMobileHeader")) {
    const hdr = document.createElement("header");
    hdr.id = "ukMobileHeader";
    hdr.className = "uk-mobile-header";

    const isDarkNow = () => document.documentElement.getAttribute("data-theme") === "dark";

    hdr.innerHTML = `
      <a href="index.html" class="uk-mh-brand" aria-label="UKPCS Home">
        <img src="./logo.png" alt="UKPCS Test Mocks" />
      </a>
      <div class="uk-mh-actions">
        <button type="button" id="ukMobileThemeBtn" class="uk-mh-btn" aria-label="Toggle dark mode">
          ${isDarkNow() ? sunSvg : moonSvg}
        </button>
        <button type="button" id="ukMobileSignOutBtn" class="uk-mh-btn is-logout" aria-label="Sign out">
          ${logoutIcon}
        </button>
      </div>
    `;
    mainArea.insertBefore(hdr, mainArea.firstChild);

    const mThemeBtn = document.getElementById("ukMobileThemeBtn");
    mThemeBtn.onclick = () => {
      const next = isDarkNow() ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("ukpcs_theme", next);
      mThemeBtn.innerHTML = next === "dark" ? sunSvg : moonSvg;
      document.querySelectorAll("[data-theme-set]").forEach(b => {
        b.classList.toggle("active", b.dataset.themeSet === next);
      });
    };
    document.getElementById("ukMobileSignOutBtn").onclick = handleLogout;
  }

  // 4. Desktop Sidebar Sign Out button
  if (!document.getElementById("ukSignOutBtn")) {
    const sidebarBottom = document.querySelector(".sidebar-bottom");
    if (sidebarBottom) {
      const btn = document.createElement("button");
      btn.id = "ukSignOutBtn";
      btn.type = "button";
      btn.setAttribute("aria-label", "Sign out");
      btn.innerHTML = `${logoutIcon}<span>Sign Out</span>`;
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
  if (["index", "topics", "books", "digital-books", "progress", "leaderboard"].includes(key)) {
    setDoc(doc(db, "analytics", "pages"), { [key]: increment(1) }, { merge: true }).catch(() => {});
  }
});