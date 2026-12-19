// UKPCS-Test/js/firebase.js (Unified on Firebase v10.14.1)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyApQxR8q2iKIu5vwuM-yIT3Noq6cT30AQs",
  authDomain: "ukpcs-test.firebaseapp.com",
  projectId: "ukpcs-test",
  storageBucket: "ukpcs-test.firebasestorage.app",
  messagingSenderId: "956976876932",
  appId: "1:956976876932:web:494ea78f6176371dd8a1d1",
  measurementId: "G-W21DK9PGSV"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

export const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const makeSetId = (subject, topic, setNum) => `${slug(subject)}__${slug(topic)}__set${setNum}`;

/* ───────── Auth Helpers ───────── */
export async function loginWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureUserDoc(cred.user);
  return cred.user;
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  await ensureUserDoc(cred.user);
  return cred.user;
}

export async function registerWithEmail(name, email, password, target = "UKPSC 2026–27") {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: name });
  await setDoc(doc(db, "users", cred.user.uid), {
    name,
    displayName: name,
    email,
    target,
    optOut: false,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return cred.user;
}

export async function logoutUser() {
  await signOut(auth);
  localStorage.removeItem("ukpcs_user_v1");
}

async function ensureUserDoc(user) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  const name = snap.exists()
    ? (snap.data().displayName || snap.data().name || user.displayName || "Aspirant")
    : (user.displayName || "Aspirant");
  if (!snap.exists()) {
    await setDoc(ref, {
      name,
      displayName: name,
      email: user.email || "",
      target: "UKPSC 2026–27",
      optOut: false,
      updatedAt: serverTimestamp(),
    });
  }
  localStorage.setItem("ukpcs_user_v1", JSON.stringify({ uid: user.uid, name, email: user.email || "" }));
}

export function requireAuth(onReady) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      location.href = "login.html";
      return;
    }
    await ensureUserDoc(user);
    onReady(user);
  });
}

/* ───────── Firestore Data Helpers ───────── */
export async function fetchManifestCloud() {
  const snap = await getDoc(doc(db, "meta", "manifest"));
  if (!snap.exists()) throw new Error("Manifest not found in Firestore. Run upload_to_firebase.mjs first.");
  return snap.data();
}

export async function fetchSetCloud(setId) {
  const snap = await getDoc(doc(db, "question_sets", setId));
  if (!snap.exists()) throw new Error(`Set "${setId}" not found in Firestore.`);
  return snap.data().questions || [];
}

export async function saveAttemptCloud(user, attempt) {
  await addDoc(collection(db, "users", user.uid, "attempts"), {
    ...attempt,
    createdAt: serverTimestamp(),
  });

  if (!attempt.setId) return;
  const userSnap = await getDoc(doc(db, "users", user.uid));
  const profile = userSnap.exists() ? userSnap.data() : {};
  const lbRef = doc(db, "leaderboard", attempt.setId, "entries", user.uid);
  const prev = await getDoc(lbRef);

  const shouldUpdate = !prev.exists() ||
    attempt.netScore > (prev.data().score ?? -999) ||
    (attempt.netScore === prev.data().score && attempt.accuracy > (prev.data().accuracy ?? 0));

  if (shouldUpdate) {
    await setDoc(lbRef, {
      uid: user.uid,
      name: profile.name || user.displayName || "Aspirant",
      displayName: profile.displayName || profile.name || user.displayName || "Aspirant",
      score: attempt.netScore,
      netScore: attempt.netScore,
      maxMarks: attempt.maxMarks,
      accuracy: attempt.accuracy,
      timeSec: attempt.timeTakenSec || 0,
      timeTakenSec: attempt.timeTakenSec || 0,
      optOut: Boolean(profile.optOut),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function fetchLeaderboardCloud(setId) {
  const q = query(
    collection(db, "leaderboard", setId, "entries"),
    where("optOut", "==", false),
    orderBy("score", "desc"),
    orderBy("accuracy", "desc"),
    limit(50)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d, idx) => ({ rank: idx + 1, ...d.data() }));
}