/* UKPCS Atlas Studio Module:
 * Feature 1: Printable A4 PDF Sheets (Blank/Labelled, State/District, B&W-safe, Non-overlapping labels, Answer Key)
 * Feature 2: Approved Bilingual Mnemonics (Hindi & English, hideable)
 * Feature 7: Grounded "Ask About This Place" AI Helper (server-called, source-cited, report button, disabled during timed tests)
 */
(function (global) {
  "use strict";

  const STORAGE_HIDE_MNEMONICS = "ukpcs_hide_mnemonics_v1";
  // Set your deployed Firebase Cloud Functions v2 base URL (asia-south1 or us-central1)
  const FUNCTIONS_BASE = global.UKPCS_FUNCTIONS_URL || "https://asia-south1-ukpcs-test.cloudfunctions.net";

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function getHideMnemonics() {
    try { return localStorage.getItem(STORAGE_HIDE_MNEMONICS) === "1"; } catch (e) { return false; }
  }
  function setHideMnemonics(hide) {
    try { localStorage.setItem(STORAGE_HIDE_MNEMONICS, hide ? "1" : "0"); } catch (e) {}
  }

  // ==================== FEATURE 2: BILINGUAL APPROVED MNEMONICS ====================
  function renderMnemonicsHTML(targetId, extraApproved) {
    if (getHideMnemonics()) return "";
    const DATA = global.UKPCS_MAP_DATA;
    const base = (DATA && Array.isArray(DATA.MNEMONICS)) ? DATA.MNEMONICS : [];
    const all = base.concat(Array.isArray(extraApproved) ? extraApproved : []);
    const matched = all.filter(function (m) {
      return m && m.approved === true && Array.isArray(m.targetIds) && m.targetIds.includes(targetId);
    });
    if (!matched.length) return "";

    return matched.map(function (m) {
      return (
        '<div class="fact-item" style="border-left:3px solid #5b63f6;background:rgba(91,99,246,0.06);">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">' +
            '<strong style="font-size:12px;color:#5b63f6;">Memory Trick · ' + esc(m.title_en || "") + '</strong>' +
            '<button type="button" class="proof-btn" data-hide-mnemonics="1" style="font-size:11px;padding:2px 7px;">Hide</button>' +
          '</div>' +
          '<div style="font-size:12.5px;margin-bottom:4px;"><strong>EN:</strong> ' + esc(m.trick_en || "") + '</div>' +
          '<div style="font-size:12.5px;"><strong>हिन्दी:</strong> ' + esc(m.trick_hi || "") + '</div>' +
          '<div class="fact-meta" style="margin-top:4px;"><span>Approved · Source: ' + esc(m.source || "Official") + ' (' + esc(m.verifiedDate || "2026") + ')</span></div>' +
        '</div>'
      );
    }).join("");
  }

  // ==================== FEATURE 1: PRINTABLE A4 PDF SHEETS (NO SERVER NEEDED) ====================
  function projectRingToSVG(ring, bounds, W, H, pad) {
    const minLng = bounds.minLng, maxLng = bounds.maxLng, minLat = bounds.minLat, maxLat = bounds.maxLat;
    // One degree of longitude is shorter than one of latitude here, so correct for it or the map prints too wide
    const kx = Math.cos((minLat + maxLat) / 2 * Math.PI / 180);
    const spanLng = Math.max(0.01, (maxLng - minLng) * kx);
    const spanLat = Math.max(0.01, maxLat - minLat);
    const scale = Math.min((W - 2 * pad) / spanLng, (H - 2 * pad) / spanLat);
    const offX = (W - spanLng * scale) / 2;
    const offY = (H - spanLat * scale) / 2;
    return ring.map(function (pt) {
      const lat = Array.isArray(pt) ? pt[0] : pt.lat;
      const lng = Array.isArray(pt) ? pt[1] : pt.lng;
      const x = offX + (lng - minLng) * kx * scale;
      const y = H - (offY + (lat - minLat) * scale);
      return [x, y];
    });
  }

  // Try positions further and further from the pin until the label is clear of the others
  function placeNonOverlappingLabels(items, W, H) {
    const placed = [];
    const offsets = [[0, -14], [0, 18], [16, -8], [-16, -8], [18, 12], [-18, 12], [0, -28], [0, 30], [28, 0], [-28, 0]];
    for (let d = 40; d <= 200; d += 14) for (let a = 0; a < 16; a++) offsets.push([Math.cos(a * Math.PI / 8) * d, Math.sin(a * Math.PI / 8) * d]);
    // Labels must not cover other pins either
    items.forEach(function (it) { placed.push({ x1: it.x - 5, y1: it.y - 5, x2: it.x + 5, y2: it.y + 5 }); });
    return items.map(function (it) {
      const bw = Math.max(46, Math.min(130, (it.label.length * 6.2) + 12));
      const bh = 16;
      let chosen = { x: it.x, y: it.y - 14 };
      for (let k = 0; k < offsets.length; k++) {
        const cx = Math.max(bw / 2 + 6, Math.min(W - bw / 2 - 6, it.x + offsets[k][0]));
        const cy = Math.max(bh + 6, Math.min(H - 8, it.y + offsets[k][1]));
        const box = { x1: cx - bw / 2, y1: cy - bh + 2, x2: cx + bw / 2, y2: cy + 4 };
        const clash = placed.some(function (b) {
          return !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2);
        });
        if (!clash) {
          placed.push(box);
          chosen = { x: cx, y: cy };
          break;
        }
      }
      return Object.assign({}, it, { lx: chosen.x, ly: chosen.y });
    });
  }

  async function generatePrintableA4Sheet(opts) {
    const DATA = global.UKPCS_MAP_DATA;
    const scope = opts.scope || "state"; // "state" or districtId
    const mode = opts.mode || "labelled"; // "labelled" or "blank"
    const includeKey = Boolean(opts.includeKey);
    const title = opts.title || (scope === "state" ? "Uttarakhand Practice Map" : ("Uttarakhand District Map: " + scope));
    const now = new Date(); // local date; toISOString() is still "yesterday" in India before 5:30 am
    const todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

    let geojson = null;
    try { geojson = await DATA.fetchUttarakhandGeoJSON(); } catch (e) {}
    const features = (geojson && Array.isArray(geojson.features)) ? geojson.features : [];

    // Filter to single district if requested
    const activeFeats = scope === "state"
      ? features
      : features.filter(function (f) {
          return DATA.districtIdOfFeature(f) === scope;
        });

    const rings = [];
    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
    function scanRing(coords) {
      const r = coords.map(function (c) {
        const lat = c[1], lng = c[0];
        if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng; if (lng > maxLng) maxLng = lng;
        return [lat, lng];
      });
      rings.push(r);
    }
    (activeFeats.length ? activeFeats : features).forEach(function (f) {
      const g = f && f.geometry;
      if (!g) return;
      if (g.type === "Polygon" && g.coordinates[0]) scanRing(g.coordinates[0]);
      else if (g.type === "MultiPolygon") g.coordinates.forEach(function (p) { if (p && p[0]) scanRing(p[0]); });
    });
    if (!rings.length) {
      DATA.UK_FALLBACK_POLY[0].forEach(function (c) {
        if (c[0] < minLat) minLat = c[0]; if (c[0] > maxLat) maxLat = c[0];
        if (c[1] < minLng) minLng = c[1]; if (c[1] > maxLng) maxLng = c[1];
      });
      rings.push(DATA.UK_FALLBACK_POLY[0]);
    }

    const W = 980, H = 610, PAD = 38;
    const bounds = { minLat, maxLat, minLng, maxLng };
    const pathsSVG = rings.map(function (r) {
      const pts = projectRingToSVG(r, bounds, W, H, PAD);
      const d = pts.map(function (p, i) { return (i === 0 ? "M" : "L") + p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ") + " Z";
      return '<path d="' + d + '" fill="#ffffff" stroke="#111111" stroke-width="1.6" stroke-linejoin="round" />';
    }).join("");

    // Select points matching scope
    const locs = DATA.LOCATIONS.filter(function (l) {
      if (scope === "state") return l.category === "district" || l.category === "peak" || l.category === "prayag" || l.category === "pass";
      return l.id === scope || l.districtId === scope;
    });

    const projPts = locs.map(function (l, idx) {
      const p = projectRingToSVG([[l.lat, l.lng]], bounds, W, H, PAD)[0];
      return { num: idx + 1, x: p[0], y: p[1], label: mode === "blank" ? String(idx + 1) : l.name, fullName: l.name, cat: l.category, div: l.division || "" };
    });
    const placed = placeNonOverlappingLabels(projPts, W, H);

    // Distinct B&W-readable shapes: District=circle, Peak=triangle, Prayag=diamond, Pass=square
    const markersSVG = placed.map(function (it) {
      let shape = '<circle cx="' + it.x.toFixed(1) + '" cy="' + it.y.toFixed(1) + '" r="4.5" fill="#111" stroke="#fff" stroke-width="1.2" />';
      if (it.cat === "peak") shape = '<polygon points="' + it.x.toFixed(1) + ',' + (it.y - 6).toFixed(1) + ' ' + (it.x + 5.5).toFixed(1) + ',' + (it.y + 4.5).toFixed(1) + ' ' + (it.x - 5.5).toFixed(1) + ',' + (it.y + 4.5).toFixed(1) + '" fill="#111" stroke="#fff" stroke-width="1" />';
      else if (it.cat === "prayag") shape = '<polygon points="' + it.x.toFixed(1) + ',' + (it.y - 5.5).toFixed(1) + ' ' + (it.x + 5.5).toFixed(1) + ',' + it.y.toFixed(1) + ' ' + it.x.toFixed(1) + ',' + (it.y + 5.5).toFixed(1) + ' ' + (it.x - 5.5).toFixed(1) + ',' + it.y.toFixed(1) + '" fill="#fff" stroke="#111" stroke-width="1.8" />';
      else if (it.cat === "pass") shape = '<rect x="' + (it.x - 4.5).toFixed(1) + '" y="' + (it.y - 4.5).toFixed(1) + '" width="9" height="9" fill="#fff" stroke="#111" stroke-width="1.8" />';
      const leader = '<line x1="' + it.x.toFixed(1) + '" y1="' + it.y.toFixed(1) + '" x2="' + it.lx.toFixed(1) + '" y2="' + (it.ly - 4).toFixed(1) + '" stroke="#555" stroke-width="0.7" stroke-dasharray="2,2" />';
      const text = '<text x="' + it.lx.toFixed(1) + '" y="' + it.ly.toFixed(1) + '" text-anchor="middle" font-family="Arial,sans-serif" font-size="10.5" font-weight="700" fill="#000" stroke="#fff" stroke-width="2.6" paint-order="stroke">' + it.label + '</text>';
      return leader + shape + text;
    }).join("");

    // Only list symbols that are on this sheet. Lakes, parks, dams and airports share the dot.
    const SYMBOLS = { district: "● District", peak: "▲ Himalayan Peak", prayag: "◇ Panch Prayag", pass: "□ Mountain Pass" };
    const cats = placed.map(function (it) { return it.cat; });
    const legendHTML = Object.keys(SYMBOLS).filter(function (k) { return cats.includes(k); }).map(function (k) { return "<span>" + SYMBOLS[k] + "</span>"; })
      .concat(cats.some(function (c) { return !SYMBOLS[c]; }) ? ["<span>● Lake / Park / Dam / Airport</span>"] : []).join(" ");

    const keyRows = placed.map(function (it) {
      return '<tr><td style="font-weight:700;width:36px;">' + it.num + '</td><td>' + it.fullName + '</td><td style="color:#444;">' + it.cat.toUpperCase() + '</td><td>' + it.div + '</td></tr>';
    }).join("");

    const win = global.open("", "_blank");
    if (!win) { alert("Please allow pop-ups to generate the printable A4 PDF sheet."); return; }
    win.document.write(
      '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" />' +
      '<title>' + title + ' — A4 Printable Sheet</title>' +
      '<style>' +
        '@page { size: A4 landscape; margin: 10mm; }' +
        'body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }' +
        '.sheet { width: 100%; max-width: 1040px; margin: 0 auto; }' +
        '.hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111; padding-bottom: 6px; margin-bottom: 8px; }' +
        '.hdr h1 { margin: 0; font-size: 18px; } .hdr .meta { font-size: 11px; color: #333; text-align: right; }' +
        '.map-frame { border: 1.5px solid #111; background: #fff; padding: 4px; }' +
        '.legend { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; font-size: 11px; margin-top: 8px; padding: 6px 10px; border: 1px solid #111; }' +
        '.foot { display: flex; justify-content: space-between; font-size: 10px; color: #333; margin-top: 6px; }' +
        '.page-break { page-break-before: always; margin-top: 18px; }' +
        'table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 8px; }' +
        'th, td { border: 1px solid #222; padding: 5px 8px; text-align: left; } th { background: #eee; }' +
        '.no-print { margin: 12px 0; text-align: right; } .no-print button { padding: 8px 16px; font-weight: 700; cursor: pointer; }' +
        '@media print { .no-print { display: none; } }' +
      '</style></head><body><div class="sheet">' +
        '<div class="no-print"><button onclick="window.print()">Save / Print A4 PDF</button></div>' +
        '<div class="hdr"><div><h1>' + title + '</h1><div style="font-size:11.5px;">Mode: ' + (mode === "blank" ? "Blank Practice Sheet (Numbered)" : "Labelled Study Sheet") + ' · B&amp;W Print-Ready</div></div>' +
        '<div class="meta"><div><strong>UKPCS Test Mocks Atlas</strong></div><div>Date: ' + todayStr + '</div></div></div>' +
        '<div class="map-frame"><svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="auto">' + pathsSVG + markersSVG + '</svg></div>' +
        '<div class="legend"><strong>Symbol Key (B&amp;W):</strong> ' + legendHTML + '</div>' +
        '<div class="foot"><span>Sources: Survey of India, NMCG, UK State Profile, OpenStreetMap contributors (ODbL). Non-official study sheet.</span><span>© UKPCS Test Mocks</span></div>' +
        (includeKey ? ('<div class="page-break"><h2>Answer Key — ' + title + '</h2><table><thead><tr><th>#</th><th>Name</th><th>Category</th><th>Division / District</th></tr></thead><tbody>' + keyRows + '</tbody></table></div>') : '') +
      '</div></body></html>'
    );
    win.document.close();
  }

  // ==================== FEATURE 7: GROUNDED "ASK ABOUT THIS PLACE" AI HELPER ====================
  async function askPlaceAI(itemId, placeName, verifiedNotes, question, lang, idToken) {
    if (!idToken) throw new Error("Please sign in to use Ask About This Place.");
    const res = await fetch(FUNCTIONS_BASE + "/askPlaceAI", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + idToken
      },
      body: JSON.stringify({
        itemId: itemId,
        placeName: placeName,
        verifiedNotes: verifiedNotes,
        question: question,
        language: lang || "en"
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "AI request failed.");
    return data;
  }

  global.UKPCS_ATLAS_STUDIO = {
    FUNCTIONS_BASE: FUNCTIONS_BASE,
    getHideMnemonics: getHideMnemonics,
    setHideMnemonics: setHideMnemonics,
    renderMnemonicsHTML: renderMnemonicsHTML,
    generatePrintableA4Sheet: generatePrintableA4Sheet,
    askPlaceAI: askPlaceAI
  };
})(window);
