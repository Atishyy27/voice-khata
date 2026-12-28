import { demoShop } from "./demo.mjs";

// The demo shop and the shopkeeper's own khata are separate databases, so sample data never mixes with real udhaar.
let dbName = "vk-mine";
let demo = false;
let dbPromise = null;

export const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const wrap = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
const done = (tx) => new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(tx.error); });

export function useShop(isDemo) {
  demo = isDemo;
  dbName = isDemo ? "vk-demo" : "vk-mine";
}

function openDb() {
  dbPromise ||= (async () => {
    const req = indexedDB.open(dbName, 1);
    let fresh = false;
    req.onupgradeneeded = () => {
      fresh = true;
      req.result.createObjectStore("entries", { keyPath: "id" });
      req.result.createObjectStore("meta", { keyPath: "nameKey" });
    };
    const db = await wrap(req);
    if (fresh && demo) await fill(db, demoShop(todayIST()));
    return db;
  })().catch((e) => { dbPromise = null; throw e; });
  return dbPromise;
}

async function fill(db, data) {
  const tx = db.transaction(["entries", "meta"], "readwrite");
  tx.objectStore("entries").clear();
  tx.objectStore("meta").clear();
  for (const e of data.entries) tx.objectStore("entries").put(e);
  for (const m of data.meta) tx.objectStore("meta").put(m);
  await done(tx);
}

export const replaceAll = async (data) => fill(await openDb(), data);
export const resetDemo = () => replaceAll(demoShop(todayIST()));
export const allEntries = async () => wrap((await openDb()).transaction("entries").objectStore("entries").getAll());
export const allMeta = async () => wrap((await openDb()).transaction("meta").objectStore("meta").getAll());

export async function patchMeta(nameKey, patch) {
  const tx = (await openDb()).transaction("meta", "readwrite");
  const os = tx.objectStore("meta");
  const req = os.get(nameKey);
  req.onsuccess = () => os.put({ ...req.result, nameKey, ...patch });
  await done(tx);
}

export async function applyOps(ops) {
  const tx = (await openDb()).transaction("entries", "readwrite");
  const os = tx.objectStore("entries");
  for (const op of ops || []) {
    if (op.op === "add") os.put(op.entry);
    else if (op.op === "remove") os.delete(op.id);
    else if (op.op === "update") {
      const req = os.get(op.id);
      req.onsuccess = () => { if (req.result) os.put({ ...req.result, ...op.patch }); };
    }
  }
  await done(tx);
}
