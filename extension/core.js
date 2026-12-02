/* Shared pure logic. No page data is ever interpreted as HTML or JavaScript. */
(() => {
  "use strict";
  if (typeof module === "undefined" && globalThis.YSS) return;
  const round = n => Math.abs(n) <= Number.MAX_SAFE_INTEGER / 1000 ? Math.round(n * 1000) / 1000 : n;
  const limits = Object.freeze({body: 8 * 1024 * 1024, events: 100000, segments: 150000,
    text: 8 * 1024 * 1024, windows: 32, rows: 20000, xmlNodes: 200000, xmlDepth: 64});
  function number(value, step = false) {
    if (typeof value !== "string" && typeof value !== "number") return null;
    if (typeof value === "string" && value.length > 128) return null;
    const text = String(value).trim().replace(",", ".").replace("−", "-");
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
    const n = Number(text);
    if (!Number.isFinite(n) || (step && n < 0.001)) return null;
    return round(n);
  }
  function videoId(href) {
    try {
      const u = new URL(href);
      if (u.protocol !== "https:" || !["youtube.com", "www.youtube.com"].includes(u.hostname)) return null;
      const id = u.pathname === "/watch" ? u.searchParams.get("v") : null;
      return /^[\w-]{11}$/.test(id || "") ? id : null;
    } catch { return null; }
  }
  const offsetKey = id => `offset:${id}`;
  const format = n => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(round(n))}`;
  const adjust = (offset, step, direction) => Number.isFinite(offset + step * direction) ? round(offset + step * direction) : offset;
  function hotkey(event) {
    if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return 0;
    const path = event.composedPath?.() || [event.target];
    if (path.some(el => el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName || "") ||
      ["textbox", "searchbox", "combobox", "spinbutton", "slider", "menuitem"].includes(el?.getAttribute?.("role")))) return 0;
    return event.code === "KeyZ" ? -1 : event.code === "KeyX" ? 1 : 0;
  }
  function compile(data) {
    if (!Array.isArray(data?.events) || data.events.length > limits.events) throw new Error("Invalid caption events");
    const events = data.events.filter(e => Number.isFinite(e?.tStartMs) && e.tStartMs >= 0)
      .sort((a, b) => a.tStartMs - b.tStartMs);
    const cues = [], windows = new Map(), windowIds = new Set();
    let group = 0, segments = 0, retainedText = 0;
    for (const e of events) {
      const rawWindow = e.wWinId ?? 0;
      if (!["string", "number"].includes(typeof rawWindow) || String(rawWindow).length > 128) throw new Error("Invalid caption window");
      const start = e.tStartMs / 1000, windowId = String(rawWindow);
      windowIds.add(windowId);
      if (windowIds.size > limits.windows) throw new Error("Too many caption windows");
      const previous = windows.get(windowId);
      if (previous) for (const cue of previous.cues) cue.end = Math.min(cue.end, start);
      if (!Array.isArray(e.segs)) { windows.delete(windowId); continue; }
      if (e.segs.length > 10000) throw new Error("Caption event too large");
      let text = e.aAppend && previous ? previous.text : "";
      const rowId = e.aAppend && previous ? previous.rowId : ++group;
      if (group > limits.rows) throw new Error("Too many transcript rows");
      const end = start + (Number.isFinite(e.dDurationMs) && e.dDurationMs > 0 ? Math.min(e.dDurationMs / 1000, 86400) : 5);
      const fragments = [];
      for (const seg of e.segs) {
        if (++segments > limits.segments) throw new Error("Too many caption segments");
        if (typeof seg?.utf8 !== "string") continue;
        text = (text + seg.utf8.slice(0, 10000)).slice(-20000);
        const at = start + (Number.isFinite(seg.tOffsetMs) ? Math.max(0, seg.tOffsetMs / 1000) : 0);
        // JSON3 auto captions progressively reveal words within each window.
        const last = fragments.at(-1);
        if (last && at < last.start) throw new Error("Invalid caption segment order");
        if (last && last.start === at) { retainedText -= last.text.length; last.text = text; }
        else { if (last) last.end = Math.min(last.end, at); fragments.push({start: at, end, text, windowId, rowId}); }
        retainedText += text.length;
        if (retainedText > limits.text) throw new Error("Caption text budget exceeded");
      }
      cues.push(...fragments);
      if (cues.length > limits.segments) throw new Error("Too many caption segments");
      windows.set(windowId, {text, cues: fragments, rowId});
    }
    const sorted = cues.filter(c => c.start < c.end && c.text.trim()).sort((a, b) => a.start - b.start);
    let maxEnd = 0;
    for (const cue of sorted) { maxEnd = Math.max(maxEnd, cue.end); cue.maxEnd = maxEnd; }
    // Bound per-frame lookup even when thousands of obsolete cues overlap one long cue.
    const byWindow = new Map();
    for (const cue of sorted) {
      if (!byWindow.has(cue.windowId)) byWindow.set(cue.windowId, []);
      byWindow.get(cue.windowId).push(cue);
    }
    Object.defineProperty(sorted, "byWindow", {value: byWindow});
    return sorted;
  }
  function activeCues(cues, currentTime, offset) {
    const time = currentTime - offset;
    if (!Number.isFinite(time)) return [];
    if (cues.byWindow) {
      const active = [];
      for (const track of cues.byWindow.values()) {
        let lo = 0, hi = track.length;
        while (lo < hi) { const mid = (lo + hi) >>> 1; if (track[mid].start <= time) lo = mid + 1; else hi = mid; }
        const cue = track[lo - 1];
        if (cue?.end > time) active.push(cue);
      }
      return active.sort((a, b) => a.start - b.start || a.rowId - b.rowId).slice(-8);
    }
    let lo = 0, hi = cues.length;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (cues[mid].start <= time) lo = mid + 1; else hi = mid; }
    const active = new Map();
    for (let i = lo - 1; i >= 0 && cues[i].maxEnd > time; i--) {
      const c = cues[i];
      if (c.end > time && !active.has(c.windowId)) active.set(c.windowId, c);
      if (active.size >= 8) break;
    }
    return [...active.values()].reverse();
  }
  const activeText = (cues, currentTime, offset) => activeCues(cues, currentTime, offset)
    .map(c => c.text.trim()).join("\n").split("\n").slice(-3).join("\n");
  function transcript(cues) {
    const groups = new Map();
    for (const cue of cues) {
      const previous = groups.get(cue.rowId);
      if (previous) { previous.end = cue.end; previous.text = cue.text.trim(); previous.anchor = cue.start; }
      else groups.set(cue.rowId, {id: cue.rowId, start: cue.start, end: cue.end, anchor: cue.start, text: cue.text.trim()});
    }
    return [...groups.values()].sort((a, b) => a.start - b.start);
  }
  // Place the media clock inside the final fragment, so a progressive ASR row is visible in full.
  function alignOffset(currentTime, row) {
    if (!Number.isFinite(currentTime) || !Number.isFinite(row?.anchor) || !(row.end > row.anchor)) throw new Error("Invalid transcript fragment");
    return round(currentTime - row.anchor - Math.min(0.05, (row.end - row.anchor) / 2));
  }
  function timestamp(time) {
    const total = Math.max(0, Math.floor(time));
    const hours = Math.floor(total / 3600), minutes = Math.floor(total % 3600 / 60), seconds = total % 60;
    return `${hours ? `${hours}:` : ""}${hours ? String(minutes).padStart(2, "0") : minutes}:${String(seconds).padStart(2, "0")}`;
  }
  function parseBody(body) {
    if (typeof body !== "string" || body.length > limits.body) throw new Error("Caption response too large");
    if (body.trim().startsWith("{")) return compile(JSON.parse(body));
    // Caption XML never needs a DTD. Reject before invoking any browser XML parser.
    if (/<!DOCTYPE|<!ENTITY/i.test(body)) throw new Error("Caption XML declarations forbidden");
    const xml = new DOMParser().parseFromString(body, "application/xml");
    if (xml.querySelector("parsererror")) throw new Error("Invalid caption XML");
    const stack = [[xml, 0]]; let count = 0;
    while (stack.length) {
      const [node, depth] = stack.pop();
      if (++count > limits.xmlNodes || depth > limits.xmlDepth) throw new Error("Caption XML too complex");
      for (let child = node.lastChild; child; child = child.previousSibling) stack.push([child, depth + 1]);
    }
    const nodes = [...xml.querySelectorAll("text, body > p")];
    if (!nodes.length) throw new Error("Empty or unsupported caption format");
    if (nodes.length > limits.rows || nodes.some(n => n.parentElement?.closest("text, body > p"))) throw new Error("Invalid caption XML structure");
    const events = nodes.map(n => ({
      tStartMs: n.hasAttribute("start") ? Number(n.getAttribute("start")) * 1000 : Number(n.getAttribute("t")),
      dDurationMs: n.hasAttribute("dur") ? Number(n.getAttribute("dur")) * 1000 : Number(n.getAttribute("d")),
      wWinId: n.getAttribute("w") || 0,
      segs: [{utf8: n.textContent}]
    }));
    return compile({events});
  }
  class Settings {
    constructor(storage, send = null) { this.storage = storage; this.send = send; this.queue = Promise.resolve(); }
    enqueue(operation) {
      const task = this.queue.then(operation); this.queue = task.catch(() => {}); return task;
    }
    async remote(type, fields) {
      const response = await this.send({type, ...fields});
      if (!response?.ok) throw new Error(response?.error || "Не удалось сохранить настройки.");
      return response.settings;
    }
    clean(value) {
      const seen = new Set();
      return (Array.isArray(value) ? value.slice(0, 100) : []).filter(item => {
        if (typeof item?.id !== "string" || !/^[\w-]{11}$/.test(item.id) || seen.has(item.id) || number(item.offset) === null || number(item.offset) === 0) return false;
        seen.add(item.id); return true;
      }).slice(0, 10).map(item => ({id: item.id, offset: number(item.offset), step: number(item.step, true) ?? 0.5, appearanceSync: item.appearanceSync === true}));
    }
    migrate() {
      return this.enqueue(async () => {
        const data = await this.storage.get(null);
        if (data.memoryVersion === 2) return;
        const entries = Object.entries(data).filter(([key, value]) => key.startsWith("offset:") && /^[\w-]{11}$/.test(key.slice(7)) && number(value) !== null && number(value) !== 0);
        const videos = this.clean(entries.reverse().map(([key, value]) => ({id: key.slice(7), offset: number(value), step: number(data.step, true) ?? 0.5})));
        await this.storage.set({videoMemory: videos, memoryVersion: 2});
        const old = Object.keys(data).filter(key => key === "step" || key.startsWith("offset:"));
        if (old.length) await this.storage.remove(old);
      });
    }
    load(id) {
      if (id !== null && (typeof id !== "string" || !/^[\w-]{11}$/.test(id))) return Promise.reject(new Error("Invalid video ID"));
      if (this.send) return this.remote("settings:load", {videoId: id});
      return this.enqueue(async () => {
        const data = await this.storage.get(["videoMemory"]), videos = this.clean(data.videoMemory);
        const found = videos.find(item => item.id === id);
        if (found && videos[0]?.id !== id) await this.storage.set({videoMemory: [found, ...videos.filter(item => item.id !== id)]});
        return {step: found?.step ?? 0.5, offset: found?.offset ?? 0, appearanceSync: found?.appearanceSync === true};
      });
    }
    saveOffset(id, value, step, appearanceSync) {
      if (typeof id !== "string" || !/^[\w-]{11}$/.test(id) || number(value) === null || (step !== undefined && number(step, true) === null) || (appearanceSync !== undefined && typeof appearanceSync !== "boolean")) return Promise.reject(new Error("Invalid video settings"));
      if (this.send) return this.remote("settings:save", {videoId: id, offset: number(value), step, appearanceSync});
      return this.enqueue(async () => {
        const data = await this.storage.get(["videoMemory"]), videos = this.clean(data.videoMemory);
        const previous = videos.find(item => item.id === id);
        const updated = {id, offset: number(value), step: number(step, true) ?? previous?.step ?? 0.5,
          appearanceSync: appearanceSync ?? previous?.appearanceSync ?? false};
        const others = videos.filter(item => item.id !== id);
        await this.storage.set({videoMemory: updated.offset === 0 ? others : [updated, ...others].slice(0, 10)});
        return {offset: updated.offset, step: updated.step, appearanceSync: updated.appearanceSync};
      });
    }
    saveStep(id, value, offset = 0) {
      if (number(value, true) === null) return Promise.reject(new Error("Invalid step"));
      return this.saveOffset(id, offset, value);
    }
  }
  const api = {limits, number, videoId, offsetKey, format, adjust, hotkey, compile, activeCues, activeText, transcript, alignOffset, timestamp, parseBody, Settings};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.YSS = Object.freeze(api);
})();
