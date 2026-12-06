// Client data layer: loads per-day records, applies edits instantly (optimistic), and sends them to the
// API as small PATCHes. Edits are queued in localStorage if you're offline and retried automatically,
// so a tap is never lost. Single taps use key-level "merge" so two devices can't clobber each other.
import { useCallback, useEffect, useRef, useState } from "react";
import { emptyDay, dateStr, shiftDate } from "./model.js";
import { seedConfig } from "./defaults.js";

const LS_DAYS = "hl2:days", LS_QUEUE = "hl2:queue", LS_CONFIG = "hl2:config";
const MERGEABLE = new Set(["symptoms", "mood", "habits", "meds", "repro"]);
const read = (k, fb) => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full/blocked: app still works in memory */ } };

function serverCfg() { try { return JSON.parse(localStorage.getItem("health-ledger:server-config") || "null"); } catch { return null; } }
async function api(path, opts = {}) {
  let cfg = serverCfg();
  if (!cfg) { await window.storage.get("config"); cfg = serverCfg(); } // triggers the one-time URL/token prompt
  if (!cfg?.url) throw new Error("no server configured");
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 12000); // never hang forever on a bad connection
  try {
    const r = await fetch(cfg.url + path, { ...opts, signal: ctl.signal, headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.token}`, ...(opts.headers || {}) } });
    if (!r.ok) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(timer); }
}

// apply a local edit {date, set?, merge?} to a day object
export function applyEdit(day, { set = {}, merge = {} }) {
  const next = { ...day };
  for (const [k, v] of Object.entries(merge)) { next[k] = { ...(next[k] || {}) }; for (const [kk, vv] of Object.entries(v)) { if (vv === null) delete next[k][kk]; else next[k][kk] = vv; } }
  for (const [k, v] of Object.entries(set)) next[k] = v;
  return next;
}

export function useStore() {
  const [days, setDays] = useState(() => read(LS_DAYS, {}));
  const [config, setConfigState] = useState(() => read(LS_CONFIG, null));
  const [status, setStatus] = useState({ loaded: false, pending: read(LS_QUEUE, []).length, error: null, legacyEntries: false });
  const queue = useRef(read(LS_QUEUE, []));
  const flushing = useRef(false);

  const flush = useCallback(async () => {
    if (flushing.current) return; flushing.current = true;
    try {
      while (queue.current.length) {
        const item = queue.current[0];
        try { await api(`/days/${item.date}`, { method: "PATCH", body: JSON.stringify({ set: item.set, merge: item.merge }) }); }
        catch (e) { if (e.status === 400 || e.status === 422) { console.warn("dropping edit the server rejected:", e.message, item); } else throw e; } // 400 = this edit can never succeed; don't let it block everything behind it
        queue.current.shift(); write(LS_QUEUE, queue.current); setStatus((s) => ({ ...s, pending: queue.current.length, error: null }));
      }
    } catch (e) { setStatus((s) => ({ ...s, pending: queue.current.length, error: e.message })); }
    finally { flushing.current = false; }
  }, []);

  const refresh = useCallback(async () => {
    try {
      await flush(); // send our edits first so a refresh never hides them
      const from = shiftDate(dateStr(), -400);
      const { days: list } = await api(`/days?from=${from}`);
      if (!queue.current.length) { // only replace local days when nothing of ours is still waiting to be sent
        const map = {}; for (const d of list) map[d.date] = { ...emptyDay(d.date), ...d };
        setDays(map); write(LS_DAYS, map);
      }
      let cfg = null; try { const r = await window.storage.get("config"); cfg = r ? JSON.parse(r.value) : null; } catch { /* ignore */ }
      if (!cfg) { // first run of v2: carry over the old med list
        let old = []; try { const r = await window.storage.get("medList"); old = r ? JSON.parse(r.value) : []; } catch { /* ignore */ }
        cfg = seedConfig(old); if (old.length) await window.storage.set("config", JSON.stringify(cfg)); // only save once the old med list was really read, so a hiccup can never save an empty list
      }
      setConfigState(cfg); write(LS_CONFIG, cfg);
      setStatus((s) => ({ ...s, loaded: true, error: null, pending: queue.current.length, legacyEntries: list.length === 0 }));
    } catch (e) {
      setConfigState((c) => c || seedConfig([]));
      setStatus((s) => ({ ...s, loaded: true, error: e.message, pending: queue.current.length }));
    }
  }, [flush]);

  useEffect(() => {
    const giveUp = setTimeout(() => setConfigState((c) => c || seedConfig([])), 6000); // show the app even if the server never answers
    refresh();
    const onVis = () => { if (document.visibilityState === "visible") refresh(); };
    const onOnline = () => refresh();
    document.addEventListener("visibilitychange", onVis); window.addEventListener("online", onOnline);
    const t = setInterval(flush, 30000);
    return () => { clearTimeout(giveUp); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("online", onOnline); clearInterval(t); };
  }, [refresh, flush]);

  // edit({date, set?, merge?}) — updates the screen immediately, queues the network write
  const edit = useCallback((date, change) => {
    setDays((prev) => { const next = { ...prev, [date]: applyEdit(prev[date] || emptyDay(date), change) }; write(LS_DAYS, next); return next; });
    // coalesce with a queued edit for the same date to keep the queue small
    const last = queue.current[queue.current.length - 1];
    if (last && last.date === date) {
      const m = { ...last.merge }; for (const [k, v] of Object.entries(change.merge || {})) m[k] = { ...(m[k] || {}), ...v };
      const s = { ...last.set, ...(change.set || {}) };
      for (const k of Object.keys(change.set || {})) delete m[k]; // a full replace supersedes earlier key edits of that field
      last.set = s; last.merge = m;
    } else queue.current.push({ date, set: change.set || {}, merge: change.merge || {} });
    write(LS_QUEUE, queue.current); setStatus((s) => ({ ...s, pending: queue.current.length }));
    flush();
  }, [flush]);

  const saveConfig = useCallback((cfg) => { setConfigState(cfg); write(LS_CONFIG, cfg); window.storage.set("config", JSON.stringify(cfg)); }, []);

  return { days, config, status, edit, saveConfig, refresh };
}
export { MERGEABLE };
