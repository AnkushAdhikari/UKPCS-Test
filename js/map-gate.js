/* UKPCS Map Atlas: payment drawer, key check and preview gallery on the unlock screen (map.html) */
(function () {
  "use strict";

  // ===== SETTINGS: fill in the UPI ID to switch payments on =====
  const UPI_ID = "ankushadhikari9282@okicici";                       // for example "name@bank". While this is empty, no QR code is shown.
  const PAYEE_NAME = "Ankush Singh Adhikari";   // use the name students will see in their UPI app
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
        save(f); say("");
        await showCard("pending", { utr: f.utr, email: f.email, claimedAmount: n });
        keepChecking(f);
      } else if (r === "exists") {
        save(f); await check(f);
      } else say("This UTR was already sent from another account. Please check the number, or contact us.", true);
    } catch (err) { say("Your details could not be sent. Your payment is not lost. Please try again in a minute, or contact us.", true); }
    submitBtn.disabled = false;
  });

  // ---------- Light wave (drawn on a small canvas; without WebGL the card simply changes) ----------
  const card = $("payReady"), glow = $("payGlow"), formView = $("payFormView"), cardView = $("payCardView");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const WAVE_MS = 1150, GLOW_MS = 3000;
  const draw = (function () {
    const gl = glow.getContext("webgl", { premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const FRAG = "precision highp float;uniform vec2 s;uniform vec2 o;uniform float w,f,t,k;" +
      "float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}" +
      "float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+1.),u.x),u.y);}" +
      "vec3 rain(float x){return .55+.45*cos(6.2832*(x+vec3(0.,.36,.64)));}" +
      "void main(){vec2 p=gl_FragCoord.xy;float m=min(s.x,s.y);vec2 q=p/m;" +
      "float wob=n(q*2.2+t*.5)-.5;float d=length((p-o*s)*vec2(1.,.92))/length(s)+wob*.11;" +
      "float r=w*1.25-.12,x=(d-r)/.085;float ring=exp(-x*x)*smoothstep(0.,.12,w)*(1.-smoothstep(.82,1.,w));" +
      "vec2 b=abs(p-s*.5)-s*.5+24.*(m/420.);float e=-(length(max(b,0.))+min(max(b.x,b.y),0.)-24.*(m/420.))/m;" +
      "float lit=smoothstep(.1,-.1,d-r);float pat=smoothstep(.22,.72,n(q*2.1+vec2(t*.35,-t*.25)+3.));float edge=(exp(-e*(24.+40.*n(q*1.7-t*.6)))*(.18+.82*pat)+.4*exp(-e*150.))*lit*f;" +
      "float a=atan(p.y-s.y*.5,p.x-s.x*.5)/6.2832;" +
      "vec3 c1,c2;if(k<.5){c1=mix(rain(x*.17+.12+q.x*.25),vec3(1.),.42*exp(-x*x*3.));c2=mix(rain(a+t*.07+.1),vec3(.72,.74,.95),.34);}" +
      "else if(k<1.5){c1=mix(vec3(.2,.75,.12),vec3(.86,1.,.84),exp(-x*x*2.5));c2=mix(vec3(.25,.8,.1),vec3(.05,.62,.5),n(q*1.5+t*.3));}" +
      "else{c1=mix(vec3(.8,.16,.12),vec3(1.,.8,.76),exp(-x*x*2.5)*.7);c2=vec3(.85,.2,.15);}" +
      "float haze=lit*(1.-smoothstep(.55,1.,w))*.5;" +
      "float A=clamp(ring*.95+edge*.85+haze,0.,1.);vec3 C=c1*ring*.95+c2*edge*.85+vec3(.11)*haze;" +
      "C+=(h(p+t)-.5)*.05*A;gl_FragColor=vec4(min(C,vec3(A)),A);}";
    const make = function (type, src) { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const pr = gl.createProgram();
    gl.attachShader(pr, make(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(pr, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = function (k) { return gl.getUniformLocation(pr, k); }, us = u("s"), uo = u("o"), uw = u("w"), uf = u("f"), ut = u("t"), uk = u("k");
    return function (ms, top, kind) {
      const q = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(glow.clientWidth * q), H = Math.round(glow.clientHeight * q);
      if (!W || !H) return;
      if (glow.width !== W || glow.height !== H) { glow.width = W; glow.height = H; gl.viewport(0, 0, W, H); }
      const w = Math.min(ms / WAVE_MS, 1);
      gl.uniform2f(us, W, H); gl.uniform2f(uo, 0.5, top ? 0.97 : 0.03);
      gl.uniform1f(uw, w * w * (3 - 2 * w)); gl.uniform1f(uf, Math.pow(Math.max(0, 1 - Math.max(0, ms - WAVE_MS) / (GLOW_MS - WAVE_MS)), 1.5));
      gl.uniform1f(ut, ms / 1000); gl.uniform1f(uk, kind); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  })();
  let waveId = 0;
  function wave(top, kind) {
    cancelAnimationFrame(waveId);
    if (!draw) return;
    const t0 = performance.now(); glow.style.opacity = 1;
    (function frame(now) {
      const ms = Math.max(0, now - t0);
      if (ms >= GLOW_MS) { glow.style.opacity = 0; return; }
      draw(ms, top, kind); waveId = requestAnimationFrame(frame);
    })(t0);
  }

  // ---------- Card states: form, pending, approved, rejected ----------
  const COPY = {
    pending: { title: "We are checking your payment", status: "Waiting for approval", note: "Ankush checks each payment by hand. You can close this page and come back later.", btn: "Check Again", kind: 0 },
    approved: { title: "Payment approved", status: "Approved", note: "This key works on one device.", btn: "Use This Key & Unlock", kind: 1 },
    rejected: { title: "Payment not approved", status: "Not found", note: "We could not find this payment. Please check the UTR, or contact us.", btn: "Enter the UTR Again", kind: 2 }
  };
  let turn = 0;
  function fill(view, p) {
    const c = COPY[view];
    card.dataset.view = view;
    formView.hidden = view !== "form"; cardView.hidden = view === "form";
    if (!c) return;
    $("pcTitle").textContent = c.title; $("pcStatus").textContent = c.status; $("pcNote").textContent = c.note;
    $("pcAmount").textContent = "\u20b9" + Number(p.claimedAmount).toLocaleString("en-IN");
    $("pcTo").textContent = PAYEE_NAME; $("pcUtr").textContent = p.utr; $("pcEmail").textContent = p.email;
    $("pcBtn").textContent = c.btn; $("pcBtn").disabled = false;
    $("pcBack").hidden = view !== "pending";
    $("keyText").textContent = view === "approved" ? p.key : ""; $("keyBox").hidden = view !== "approved";
  }
  async function showCard(view, p) {
    if (card.dataset.view === view && (view === "form" || $("pcUtr").textContent === p.utr)) return;
    const my = ++turn, old = formView.hidden ? cardView : formView, hadFocus = card.contains(document.activeElement);
    const back = view === "form";
    if (calm.matches || !card.animate || !card.offsetParent) fill(view, p);
    else {
      const h0 = card.offsetHeight;
      if (!back) wave(view !== "pending", COPY[view].kind);
      const out = old.animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(9px)" }], { duration: back ? 160 : 520, easing: "ease-in", fill: "forwards" });
      await out.finished.catch(function () {});
      out.cancel();
      if (my !== turn) return;
      fill(view, p);
      const h1 = card.offsetHeight;
      card.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" });
      const now = formView.hidden ? cardView : formView;
      Array.from(now.children).forEach(function (el, i) {
        el.animate([
          { opacity: 0, filter: "blur(8px)", transform: "translateY(6px)", textShadow: "-3px 0 rgba(255,80,60,.8), 3px 0 rgba(60,140,255,.8)" },
          { opacity: 1, filter: "blur(0)", transform: "none", textShadow: "0 0 rgba(255,80,60,0), 0 0 rgba(60,140,255,0)" }
        ], { duration: 560, delay: i * 55, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      });
      if (view === "approved") document.querySelector(".pc-i-ok path").animate([{ strokeDashoffset: 18 }, { strokeDashoffset: 0 }], { duration: 380, delay: 320, easing: "ease-out", fill: "backwards" });
    }
    // the form is taller than the card, so on a phone the card could end up above the screen
    const box = card.getBoundingClientRect();
    if (box.top < 0 || box.top > innerHeight * 0.6) card.scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" });
    if (hadFocus) (back ? utrInput : cardView).focus({ preventScroll: true });
  }

  // ---------- Check My Key ----------
  let timer = 0, tries = 0, busy = false, last = null;
  function stopPolling() { clearTimeout(timer); timer = 0; tries = 0; }
  function keepChecking(f) {
    last = f; clearTimeout(timer); timer = 0;
    if (++tries < POLL_MAX) timer = setTimeout(function () { check(f); }, POLL_MS);
    else { stopPolling(); $("pcNote").textContent = "Still waiting. You can close this page and press \u201cCheck Again\u201d later."; }
  }
  async function check(f) {
    if (busy) return;
    busy = true; last = f;
    try {
      const p = await window.UKPCS_MAP_BACKEND.checkPayment(f.utr);
      if (!last) { busy = false; return; } // the student went back to the form while this was loading
      if (!p) { stopPolling(); await showCard("form"); say("No payment found with this UTR in your account. Please check the number, or send your details first.", true); }
      else {
        const view = p.status === "approved" && p.key ? "approved" : p.status === "rejected" ? "rejected" : "pending";
        say(""); if (view !== "rejected") save(f);
        await showCard(view, p);
        if (view === "pending") keepChecking(f); else stopPolling();
      }
    } catch (e) {
      const text = "Could not check right now. Please try again in a minute.";
      if (formView.hidden) { $("pcNote").textContent = text; keepChecking(f); } else say(text, true);
    }
    busy = false;
  }
  checkBtn.addEventListener("click", function () {
    const f = readForm();
    if (f) { stopPolling(); say("Checking..."); check(f); }
  });
  function backToForm() { stopPolling(); last = null; say(""); showCard("form"); }
  $("pcBack").addEventListener("click", backToForm);
  $("pcBtn").addEventListener("click", async function () {
    const view = card.dataset.view, btn = this;
    if (view === "rejected") { backToForm(); return; }
    if (view === "pending") {
      stopPolling(); btn.disabled = true; btn.textContent = "Checking\u2026";
      $("pcNote").textContent = COPY.pending.note;
      await check(last);
      if (card.dataset.view === "pending") { btn.disabled = false; btn.textContent = COPY.pending.btn; }
      return;
    }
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
