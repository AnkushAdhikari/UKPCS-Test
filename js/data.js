// UKPCS-Test/js/data.js (Firestore-first bridge)
import { fetchManifestCloud } from "./cloud.js";

export async function loadManifest() {
  return fetchManifestCloud();
}

export async function loadJsonFile(relPath) {
  const res = await fetch(`./data/${relPath}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load ${relPath}`);
  return res.json();
}