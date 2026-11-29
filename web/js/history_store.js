/**
 * history_store.js
 * ----------------
 * Local IndexedDB persistence layer for storing up to the 10 most recent
 * Gemini Vision leaf diagnoses (including image data URL, consensus result,
 * and per-model comparison details) so users can browse past diagnoses
 * without re-scanning leaves.
 */
(function (global) {
  "use strict";

  const DB_NAME = "rabi_crop_doctor_history_db";
  const DB_VERSION = 1;
  const STORE_NAME = "diagnoses";
  const MAX_ITEMS = 10;
  const FALLBACK_KEY = "rabi_crop_doctor_history_fallback_v1";

  let dbPromise = null;
  let idbUnavailable = false;

  function isIndexedDBSupported() {
    try {
      return typeof global.indexedDB !== "undefined" && global.indexedDB !== null;
    } catch {
      return false;
    }
  }

  function sortNewestFirst(items) {
    return (items || []).slice().sort((a, b) => {
      const ta = Date.parse(a && a.timestamp ? a.timestamp : "") || 0;
      const tb = Date.parse(b && b.timestamp ? b.timestamp : "") || 0;
      return tb - ta;
    });
  }

  function readFallback() {
    try {
      const raw = global.localStorage ? global.localStorage.getItem(FALLBACK_KEY) : null;
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? sortNewestFirst(parsed).slice(0, MAX_ITEMS) : [];
    } catch {
      return [];
    }
  }

  function writeFallback(items) {
    const trimmed = sortNewestFirst(items).slice(0, MAX_ITEMS);
    try {
      if (global.localStorage) {
        global.localStorage.setItem(FALLBACK_KEY, JSON.stringify(trimmed));
      }
    } catch {
      // If localStorage quota is exceeded by large images, store fewer items gracefully
      try {
        if (global.localStorage) {
          global.localStorage.setItem(FALLBACK_KEY, JSON.stringify(trimmed.slice(0, 3)));
        }
      } catch {}
    }
    return trimmed;
  }

  function openDB() {
    if (idbUnavailable || !isIndexedDBSupported()) {
      return Promise.reject(new Error("IndexedDB unavailable"));
    }
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
      let req;
      try {
        req = global.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        idbUnavailable = true;
        dbPromise = null;
        reject(err);
        return;
      }

      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("by_timestamp", "timestamp", { unique: false });
        }
      };

      req.onsuccess = (event) => {
        const db = event.target.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      req.onerror = () => {
        idbUnavailable = true;
        dbPromise = null;
        reject(req.error || new Error("Failed to open IndexedDB"));
      };

      req.onblocked = () => {
        dbPromise = null;
        reject(new Error("IndexedDB open blocked"));
      };
    });

    return dbPromise;
  }

  function sanitizeRecord(record) {
    const nowIso = new Date().toISOString();
    const id =
      record && record.id
        ? String(record.id)
        : `diag_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    return {
      id,
      timestamp: record && record.timestamp ? String(record.timestamp) : nowIso,
      cropFilterAtScan: record && record.cropFilterAtScan ? String(record.cropFilterAtScan) : "all",
      dataUrl: record && typeof record.dataUrl === "string" ? record.dataUrl : "",
      ai: record && record.ai ? record.ai : null,
    };
  }

  async function getAllDiagnoses() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const sorted = sortNewestFirst(req.result || []).slice(0, MAX_ITEMS);
          resolve(sorted);
        };
        req.onerror = () => reject(req.error || new Error("IndexedDB read error"));
      });
    } catch {
      return readFallback();
    }
  }

  async function saveDiagnosis(rawRecord) {
    const clean = sanitizeRecord(rawRecord);
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        let finalList = [];

        store.put(clean);
        const allReq = store.getAll();
        allReq.onsuccess = () => {
          const sorted = sortNewestFirst(allReq.result || []);
          const toKeep = sorted.slice(0, MAX_ITEMS);
          const toDelete = sorted.slice(MAX_ITEMS);
          toDelete.forEach((oldItem) => {
            if (oldItem && oldItem.id) {
              store.delete(oldItem.id);
            }
          });
          finalList = toKeep;
        };

        tx.oncomplete = () => resolve({ saved: clean, items: finalList });
        tx.onerror = () => reject(tx.error || new Error("IndexedDB write error"));
        tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
      });
    } catch {
      const existing = readFallback().filter((it) => it.id !== clean.id);
      existing.unshift(clean);
      const items = writeFallback(existing);
      return { saved: clean, items };
    }
  }

  async function deleteDiagnosis(id) {
    const key = String(id || "");
    if (!key) return getAllDiagnoses();
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error("IndexedDB delete error"));
      });
      return getAllDiagnoses();
    } catch {
      const next = readFallback().filter((it) => it.id !== key);
      return writeFallback(next);
    }
  }

  async function clearAllDiagnoses() {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error("IndexedDB clear error"));
      });
      return [];
    } catch {
      return writeFallback([]);
    }
  }

  global.RabiHistoryStore = {
    DB_NAME,
    STORE_NAME,
    MAX_ITEMS,
    isIndexedDBSupported,
    getAllDiagnoses,
    saveDiagnosis,
    deleteDiagnosis,
    clearAllDiagnoses,
  };
})(typeof window !== "undefined" ? window : globalThis);
