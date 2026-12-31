// UKPCS-Test/js/auth-guard.js
// Auth Guard + Official Logo + Favicon + Digital Books Nav + Mobile Slide-Out Menu + Page Analytics + Clean Sign-Out
import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { doc, setDoc, increment } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

document.documentElement.style.visibility = "hidden";

function injectMobileStyles() {
  if (document.getElementById("ukMobilePolish")) return;
  const style = document.createElement("style");
  style.id = "ukMobilePolish";
  style.textContent = `
    .uk-mobile-header, .uk-drawer-backdrop, .uk-mobile-drawer { display: none; }

    @media (max-width: 820px) {
      html, body { overflow-x: hidden; }

      /* Sticky Frosted Mobile Top Bar (Menu + Logo + Theme + Sign Out) */
      .uk-mobile-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
        position: sticky;
        top: 0;
        z-index: 65;
        height: 58px;
        padding: 0 0.85rem;
        background: var(--surface, rgba(255, 255, 255, 0.92));
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-bottom: 1px solid var(--border, rgba(15, 23, 42, 0.08));
      }
      [data-theme="dark"] .uk-mobile-header {
        background: rgba(13, 19, 36, 0.92);
        border-bottom-color: rgba(148, 163, 184, 0.14);
      }
      .uk-mh-left, .uk-mh-actions { display: flex; align-items: center; gap: 0.5rem; }
      .uk-mh-brand { display: flex; align-items: center; text-decoration: none; }
      .uk-mh-brand img { height: 28px; width: auto; max-width: 145px; object-fit: contain; display: block; }

      .uk-mh-btn {
        width: 36px; height: 36px; border-radius: 11px;
        border: 1px solid var(--border, rgba(15, 23, 42, 0.1));
        background: var(--surface-alt, rgba(241, 245, 249, 0.85));
        color: var(--text, #0f172a);
        display: grid; place-items: center; cursor: pointer;
      }
      [data-theme="dark"] .uk-mh-btn {
        background: rgba(255, 255, 255, 0.07);
        border-color: rgba(148, 163, 184, 0.18);
        color: #f1f5f9;
      }
      .uk-mh-btn.is-logout { color: #dc2626; }
      .uk-mh-btn svg { width: 17px; height: 17px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

      /* Slide-Out Full Navigation Drawer */
      .uk-drawer-backdrop {
        position: fixed; inset: 0; z-index: 90;
        background: rgba(7, 11, 23, 0.58);
        backdrop-filter: blur(4px);
      }
      .uk-drawer-backdrop.open { display: block; }

      .uk-mobile-drawer {
        display: flex; flex-direction: column; justify-content: space-between;
        position: fixed; top: 0; left: 0; bottom: 0; z-index: 95;
        width: min(275px, 82vw);
        padding: 1.1rem 0.9rem calc(1.1rem + env(safe-area-inset-bottom, 0px));
        background: var(--sidebar-bg, #ffffff);
        border-right: 1px solid var(--border, rgba(15, 23, 42, 0.1));
        box-shadow: 18px 0 44px rgba(15, 23, 42, 0.25);
        transform: translateX(-105%);
        transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
      [data-theme="dark"] .uk-mobile-drawer {
        background: #0d1324;
        border-right-color: rgba(148, 163, 184, 0.16);
      }
      .uk-mobile-drawer.open { transform: translateX(0); }
      .uk-md-head { display: flex; align-items: center; justify-content: space-between; padding-bottom: 0.9rem; margin-bottom: 0.6rem; border-bottom: 1px solid var(--border, rgba(15, 23, 42, 0.08)); }
      .uk-md-head img { height: 28px; width: auto; object-fit: contain; }
      .uk-md-nav { display: flex; flex-direction: column; gap: 0.28rem; }
      .uk-md-link {
        display: flex; align-items: center; gap: 0.7rem;
        padding: 0.68rem 0.82rem; border-radius: 12px;
        text-decoration: none; font-size: 0.9rem; font-weight: 700;
        color: var(--text-soft, #334155);
      }
      [data-theme="dark"] .uk-md-link { color: #cbd5e1; }
      .uk-md-link.active { background: rgba(91, 99, 246, 0.14); color: #5b63f6; }
      .uk-md-link svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

      /* Clean 4-Tab Bottom Bar (No Crowding) */
      .mobile-nav {
        padding: 0.42rem 0.45rem calc(0.45rem + env(safe-area-inset-bottom, 0px)) !important;
        gap: 0.25rem !important;
        box-shadow: 0 -8px 24px rgba(15, 23, 42, 0.08);
      }
      .mobile-nav a {
        flex: 1 1 0; min-width: 0;
        padding: 0.34rem 0.2rem !important;
        font-size: 0.67rem !important;
      }
      .mobile-nav a[href="books.html"],
      .mobile-nav a[href="progress.html"] { display: none !important; }

      /* Page Spacing, 2-Col KPIs & Zero Overflow */
      .main-inner { padding: 0.95rem 0.9rem calc(5.6rem + env(safe-area-inset-bottom, 0px)) !important; }
      .app-footer { padding: 0.9rem 0.9rem calc(5.6rem + env(safe-area-inset-bottom, 0px)) !important; font-size: 0.74rem !important; }
      .topbar { flex-direction: column; align-items: stretch !important; gap: 0.7rem !important; margin-bottom: 1rem !important; }
      .welcome-name { font-size: 1.32rem !important; line-height: 1.2 !important; }
      .search-wrap { width: 100% !important; min-width: 0 !important; }
      .fynex-kpi-pair { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 0.65rem !important; }
      .grad-kpi { padding: 0.9rem 0.85rem !important; border-radius: 16px !important; }
      .grad-kpi-val { font-size: 1.55rem !important; }
      .controls-row { flex-wrap: nowrap !important; overflow-x: auto !important; -webkit-overflow-scrolling: touch; scrollbar-width: none; padding-bottom: 4px; }
      .controls-row::-webkit-scrollbar { display: none; }
      .controls-row .btn { flex-shrink: 0; }
      .tilt-grid, .glass-book-grid { grid-template-columns: 1fr !important; gap: 0.95rem !important; }
      .card { padding: 1rem !important; border-radius: 16px !important; }
      .cbt-body { grid-template-columns: 1fr !important; }
      .cbt-q-col { border-right: none !important; border-bottom: 1px solid #cbd5e1; }
      .cbt-q-scroll { max-height: none !important; padding: 1rem !important; }
      .cbt-btn { flex: 1 1 auto; text-align: center; }
    }
  `;
  document.head.appendChild(style);
}

function injectChrome() {
  injectMobileStyles();

  // 1. Official UKPCS Test Mocks sidebar logo + favicon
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

  // 2. Desktop sidebar Digital Books link right under Book-Wise
  const curFile = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  const digitalIcon = `<svg class="nav-svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7" x2="16" y2="7"/><line x1="9" y1="11" x2="16" y2="11"/></svg>`;

  const sideNav = document.querySelector(".side-nav");
  if (sideNav && !sideNav.querySelector('a[href="digital-books.html"]')) {
    const link = document.createElement("a");
    link.href = "digital-books.html";
    link.className = "side-link" + (curFile === "digital-books.html" ? " active" : "");
    link.innerHTML = `${digitalIcon}<span>Digital Books</span>`;
    const booksLink = sideNav.querySelector('a[href="books.html"]');
    if (booksLink) booksLink.insertAdjacentElement("afterend", link);
    else sideNav.appendChild(link);
  }

  const mobileNav = document.querySelector(".mobile-nav");
  if (mobileNav && !mobileNav.querySelector('a[href="digital-books.html"]')) {
    const mLink = document.createElement("a");
    mLink.href = "digital-books.html";
    if (curFile === "digital-books.html") mLink.className = "active";
    mLink.innerHTML = `${digitalIcon}Library`;
    const mBooks = mobileNav.querySelector('a[href="books.html"]');
    if (mBooks) mBooks.insertAdjacentElement("afterend", mLink);
    else mobileNav.appendChild(mLink);
  }

  const logoutIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`;
  const sunSvg = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
  const moonSvg = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
  const menuSvg = `<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`;
  const closeSvg = `<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  async function handleLogout() {
    if (!confirm("Sign out of UKPCS Prelims?")) return;
    try { await signOut(auth); } catch {}
    localStorage.removeItem("ukpcs_user_v1");
    location.replace("login.html?switch=1");
  }

  // 3. Sticky Mobile Top Header + Full Slide-Out Drawer (All 6 Pages)
  const mainArea = document.querySelector(".main-area");
  if (mainArea && !document.getElementById("ukMobileHeader")) {
    const isDarkNow = () => document.documentElement.getAttribute("data-theme") === "dark";

    const hdr = document.createElement("header");
    hdr.id = "ukMobileHeader";
    hdr.className = "uk-mobile-header";
    hdr.innerHTML = `
      <div class="uk-mh-left">
        <button type="button" id="ukMobileMenuBtn" class="uk-mh-btn" aria-label="Open menu">${menuSvg}</button>
        <a href="index.html" class="uk-mh-brand" aria-label="UKPCS Home">
          <img src="./logo.png" alt="UKPCS Test Mocks" />
        </a>
      </div>
      <div class="uk-mh-actions">
        <button type="button" id="ukMobileThemeBtn" class="uk-mh-btn" aria-label="Toggle theme">${isDarkNow() ? sunSvg : moonSvg}</button>
        <button type="button" id="ukMobileSignOutBtn" class="uk-mh-btn is-logout" aria-label="Sign out">${logoutIcon}</button>
      </div>
    `;
    mainArea.insertBefore(hdr, mainArea.firstChild);

    const backdrop = document.createElement("div");
    backdrop.id = "ukDrawerBackdrop";
    backdrop.className = "uk-drawer-backdrop";

    const drawer = document.createElement("aside");
    drawer.id = "ukMobileDrawer";
    drawer.className = "uk-mobile-drawer";
    const items = [
      { href: "index.html", label: "Dashboard", svg: `<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>` },
      { href: "topics.html", label: "Topic-Based", svg: `<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>` },
      { href: "books.html", label: "Book-Wise", svg: `<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>` },
      { href: "digital-books.html", label: "Digital Books", svg: `<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="7" x2="16" y2="7"/><line x1="9" y1="11" x2="16" y2="11"/>` },
      { href: "progress.html", label: "Progress", svg: `<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>` },
      { href: "leaderboard.html", label: "Leaderboard", svg: `<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>` }
    ];
    drawer.innerHTML = `
      <div>
        <div class="uk-md-head">
          <img src="./logo.png" alt="UKPCS Test Mocks" />
          <button type="button" id="ukDrawerCloseBtn" class="uk-mh-btn" aria-label="Close menu">${closeSvg}</button>
        </div>
        <nav class="uk-md-nav">
          ${items.map(it => `<a href="${it.href}" class="uk-md-link ${curFile === it.href ? "active" : ""}"><svg viewBox="0 0 24 24" aria-hidden="true">${it.svg}</svg>${it.label}</a>`).join("")}
        </nav>
      </div>
      <button type="button" id="ukDrawerLogoutBtn" class="uk-md-link" style="border:1px solid rgba(220,38,38,0.28);background:rgba(220,38,38,0.08);color:#dc2626;cursor:pointer;">${logoutIcon}Sign Out</button>
    `;
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    const toggleDrawer = (open) => {
      drawer.classList.toggle("open", open);
      backdrop.classList.toggle("open", open);
    };
    document.getElementById("ukMobileMenuBtn").onclick = () => toggleDrawer(true);
    document.getElementById("ukDrawerCloseBtn").onclick = () => toggleDrawer(false);
    backdrop.onclick = () => toggleDrawer(false);
    document.getElementById("ukDrawerLogoutBtn").onclick = handleLogout;
    document.getElementById("ukMobileSignOutBtn").onclick = handleLogout;

    const mThemeBtn = document.getElementById("ukMobileThemeBtn");
    mThemeBtn.onclick = () => {
      const next = isDarkNow() ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("ukpcs_theme", next);
      mThemeBtn.innerHTML = next === "dark" ? sunSvg : moonSvg;
      document.querySelectorAll("[data-theme-set]").forEach(b => b.classList.toggle("active", b.dataset.themeSet === next));
    };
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
    // map.html has its own unlock screen, where visitors can see the previews and pay before they sign in. The map stays locked.
    if (page.toLowerCase() === "map.html") { document.documentElement.style.visibility = ""; return; }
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