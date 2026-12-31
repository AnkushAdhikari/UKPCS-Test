/* UKPCS Map Atlas: payment drawer, key check and preview gallery on the unlock screen (map.html) */
(function () {
  "use strict";

  // ===== SETTINGS: fill in the UPI ID to switch payments on =====
  const UPI_ID = "";                       // for example "name@bank". While this is empty, no QR code is shown.
  const PAYEE_NAME = "UKPCS Test Mocks";   // use the name students will see in their UPI app
  // ==============================================================

  const MIN_AMOUNT = 49, MAX_AMOUNT = 100000;
  const STORE = "ukpcs_map_payment_v1";
  const POLL_MS = 20000, POLL_MAX = 30; // checks for up to 10 minutes, then the student can press the button again
  const $ = function (id) { return document.getElementById(id); };

  // ---------- Saved payment (survives the trip to the sign-in page) ----------
  function readSaved() {
    try {
      const v = JSON.parse(localStorage.getItem(STORE) || "null");
      return v && /^\d{12}$/.test(v.utr) && typeof v.email === "string" ? v : null;
    } catch (e) { return null; }
  }
  function save(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch (e) {} }

  // ---------- Sign-in hint ----------
  let signedIn = false;
  document.addEventListener("ukpcs:auth", function (e) {
    signedIn = Boolean(e.detail && e.detail.signedIn);
    $("signInHint").hidden = signedIn || !(e.detail && e.detail.online);
    showPay();
  });
  document.addEventListener("ukpcs:unlocked", function () {
    stopPolling();
    try { localStorage.removeItem(STORE); } catch (e) {}
  });

  // ---------- Amount, QR code and UPI link ----------
  const amountInput = $("payAmount");
  function amount() {
    const n = Math.round(Number(amountInput.value) * 100) / 100;
    return Number.isFinite(n) && n >= MIN_AMOUNT && n <= MAX_AMOUNT ? n : null;
  }
  function upiLink(n) {
    return "upi://pay?pa=" + encodeURIComponent(UPI_ID) + "&pn=" + encodeURIComponent(PAYEE_NAME) +
      "&am=" + encodeURIComponent(n.toFixed(2)) + "&cu=INR&tn=" + encodeURIComponent("UKPCS Map Atlas");
  }
  function renderPay() {
    const n = amount(), box = $("upiQr"), link = $("upiPayLink");
    document.querySelectorAll("[data-amount]").forEach(function (b) { b.setAttribute("aria-pressed", String(Number(b.dataset.amount) === n)); });
    box.textContent = "";
    $("amountHint").textContent = n ? "" : "Please enter \u20b9" + MIN_AMOUNT + " or more.";
    $("qrAmount").textContent = n ? "Scan to pay \u20b9" + n : "Enter an amount first";
    if (!n) { link.removeAttribute("href"); link.setAttribute("aria-disabled", "true"); return; }
    link.href = upiLink(n); link.removeAttribute("aria-disabled");
    if (typeof QRCode === "undefined") { box.textContent = "The QR code could not load. Please copy the UPI ID."; return; }
    new QRCode(box, { text: upiLink(n), width: 184, height: 184, colorDark: "#000000", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
    box.removeAttribute("title"); // the library puts the whole payment link in a tooltip
  }
  document.querySelectorAll("[data-amount]").forEach(function (b) {
    b.addEventListener("click", function () { amountInput.value = b.dataset.amount; renderPay(); });
  });
  amountInput.addEventListener("input", renderPay);

  $("copyUpiBtn").addEventListener("click", async function () {
    const btn = this;
    try { await navigator.clipboard.writeText(UPI_ID); btn.textContent = "Copied"; }
    catch (e) { // no clipboard permission: select the text so it can be copied by hand
      const r = document.createRange(); r.selectNodeContents($("upiIdText"));
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      btn.textContent = "Selected";
    }
    setTimeout(function () { btn.textContent = "Copy UPI ID"; }, 1800);
  });

  const drawer = $("payDrawer");
  // Payment opens only after sign-in, because the payment is saved to the student's account
  let resumed = false;
  function showPay() {
    if (!UPI_ID) return;
    $("paySoon").hidden = true;
    $("paySignIn").hidden = signedIn;
    $("payReady").hidden = !signedIn;
    if (!signedIn) return;
    $("upiIdText").textContent = UPI_ID;
    if (drawer.open) renderPay();
    const saved = readSaved();
    if (saved && !resumed) {
      resumed = true;
      emailInput.value = saved.email; utrInput.value = saved.utr; drawer.open = true;
      say("Welcome back. Checking your payment..."); check(saved);
    }
  }
  drawer.addEventListener("toggle", function () { if (drawer.open && UPI_ID && signedIn) renderPay(); });

  // ---------- UTR form ----------
  const form = $("utrForm"), emailInput = $("payEmail"), utrInput = $("payUtr"), msg = $("payMsg");
  const submitBtn = $("utrSubmitBtn"), checkBtn = $("checkKeyBtn");
  function say(text, bad) { msg.textContent = text; msg.classList.toggle("bad", Boolean(bad)); }
  function readForm() {
    const email = emailInput.value.trim().toLowerCase(), utr = utrInput.value.replace(/\s/g, "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say("Please enter a correct email address.", true); emailInput.focus(); return null; }
    if (!/^\d{12}$/.test(utr)) { say("The UTR must be exactly 12 digits. You can find it in your UPI app under the payment details.", true); utrInput.focus(); return null; }
    return { email: email, utr: utr };
  }
  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const f = readForm(), n = amount();
    if (!f) return;
    if (!n) { say("Please enter the amount you paid. It must be \u20b9" + MIN_AMOUNT + " or more.", true); amountInput.focus(); return; }
    submitBtn.disabled = true; say("Sending your payment details...");
    try {
      const r = await window.UKPCS_MAP_BACKEND.sendPayment(f.email, f.utr, n);
      if (r === "sent") {
        save(f);
        say("Received. We will check the payment by hand and then make your key. Press \u201cCheck My Key\u201d here later, even after you close this page.");
      } else if (r === "exists") {
        save(f);
        say("You already sent this UTR. Press \u201cCheck My Key\u201d.");
      } else say("This UTR was already sent from another account. Please check the number, or contact us.", true);
    } catch (err) { say("Your details could not be sent. Your payment is not lost. Please try again in a minute, or contact us.", true); }
    submitBtn.disabled = false;
  });

  // ---------- Check My Key ----------
  let timer = 0, tries = 0, busy = false;
  function stopPolling() { clearTimeout(timer); timer = 0; tries = 0; checkBtn.textContent = "Check My Key"; }
  function showKey(key) {
    $("keyText").textContent = key; $("keyBox").hidden = false; 
    say("Your key is ready.");
  }
  async function check(f) {
    if (busy) return;
    busy = true;
    let again = false;
    try {
      const p = await window.UKPCS_MAP_BACKEND.checkPayment(f.utr);
      if (!p) say("No payment found with this UTR in your account. Please check the number, or send your details first.", true);
      else if (p.status === "approved" && p.key) { save(f); showKey(p.key); }
      else if (p.status === "rejected") say("We could not find this payment, so it was not approved. Please check the UTR, or contact us.", true);
      else { save(f); again = true; say("Your payment is still being checked. This page looks again every 20 seconds."); }
    } catch (e) { say("Could not check right now. Please try again in a minute.", true); }
    busy = false;
    if (again && ++tries < POLL_MAX) { checkBtn.textContent = "Checking\u2026 (stop)"; timer = setTimeout(function () { check(f); }, POLL_MS); }
    else {
      if (again) say("Your payment is still being checked. You can close this page and press \u201cCheck My Key\u201d later.");
      stopPolling();
    }
  }
  checkBtn.addEventListener("click", function () {
    if (timer) { stopPolling(); say("Stopped. Press \u201cCheck My Key\u201d to look again."); return; }
    const f = readForm();
    if (f) { say("Checking..."); check(f); }
  });
  $("useKeyBtn").addEventListener("click", function () {
    $("unlockCodeInput").value = $("keyText").textContent;
    $("unlockForm").requestSubmit();
    $("unlockForm").scrollIntoView({ block: "center" });
  });

  // ---------- Preview gallery ----------
  const cards = Array.from(document.querySelectorAll(".gp-card")), box = $("previewBox");
  document.querySelectorAll(".gp-pic > img").forEach(function (img) {
    // the drawing under the picture stays visible until a real screenshot exists
    const ok = function () { if (img.naturalWidth) img.classList.add("ok"); };
    if (img.complete) ok(); img.addEventListener("load", ok);
  });
  document.querySelectorAll("[data-filter]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("[data-filter]").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
      cards.forEach(function (c) { c.hidden = b.dataset.filter !== "all" && !c.dataset.tags.split(" ").includes(b.dataset.filter); c.classList.toggle("gp-hide", c.hidden); });
    });
  });
  cards.forEach(function (c) {
    c.addEventListener("click", function () {
      $("previewPic").replaceChildren.apply($("previewPic"), Array.from(c.querySelector(".gp-pic").children).map(function (n) { return n.cloneNode(true); }));
      $("previewTitle").textContent = c.querySelector("b").textContent;
      box.showModal();
    });
  });
  $("previewClose").addEventListener("click", function () { box.close(); });
  box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
})();
