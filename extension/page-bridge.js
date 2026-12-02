/* The only MAIN-world component. No Chrome APIs, storage or privileged commands. */
(() => {
  "use strict";
  if (window.__YSSPage) return;
  const CHANNEL = "yss:page:v1", COMMAND = "yss:control:v1", MAX_BODY = 8 * 1024 * 1024;
  const originalFetch = window.fetch;
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const xhrUrls = new WeakMap();
  const observations = [];
  let observedVideo = null, observationEpoch = 0, reloadNudged = false, ccWasOn = false;
  let state = null, cached = null, capturedUrl = null, enabled = false;
  let attempts = 0, nextAttempt = 0, loading = false, controller = null, disposed = false;
  let lastResult = "idle";
  const reads = new Set();
  // Read decompressed bytes incrementally. Never buffer an unlimited cloned response.
  async function readBody(response) {
    if (disposed || reads.size >= 2 || Number(response.headers.get("content-length")) > MAX_BODY || !response.body?.getReader) throw new Error("Caption response rejected");
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let size = 0, text = "", complete = false, expired = false;
    reads.add(reader);
    const timeout = setTimeout(() => { expired = true; void reader.cancel().catch(() => {}); }, 12000);
    try {
      while (!disposed) {
        const {done, value} = await reader.read();
        if (done) { complete = true; break; }
        size += value.byteLength;
        if (size > MAX_BODY) throw new Error("Caption response too large");
        text += decoder.decode(value, {stream: true});
      }
      if (!complete || disposed || expired) throw new Error("Caption read cancelled");
      return text + decoder.decode();
    } finally {
      clearTimeout(timeout); reads.delete(reader);
      // A tee branch's cancellation can wait for the native branch. Do not await it.
      if (!complete) void reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  }
  const emit = data => window.postMessage({channel: CHANNEL, ...data}, location.origin);
  function syncVideo() {
    const id = location.pathname === "/watch" ? new URL(location.href).searchParams.get("v") : null;
    if (id !== observedVideo) { observedVideo = id; observationEpoch++; observations.length = 0; }
    return id;
  }
  function timedtext(value) {
    try {
      const u = new URL(value, location.href);
      return u.origin === location.origin && u.protocol === "https:" && u.pathname === "/api/timedtext" ? u : null;
    } catch { return null; }
  }
  function matches(url, current) {
    return current && (!url.searchParams.has("v") || url.searchParams.get("v") === current.videoId) &&
      url.searchParams.get("lang") === current.language &&
      (url.searchParams.get("tlang") || "") === current.translation &&
      (url.searchParams.get("kind") || "") === current.kind;
  }
  function accept(url, body, identity) {
    if (disposed || !state || identity !== state.identity || !matches(url, state) || typeof body !== "string" ||
        !body.trim() || body.length > MAX_BODY || !/^[{<]/.test(body.trim())) return;
    capturedUrl = url.href;
    lastResult = "received";
    cached = {type: "data", videoId: state.videoId, key: state.key, body};
    emit(cached);
  }
  function remember(url) {
    const id = syncVideo();
    if (!id || (url.searchParams.has("v") && url.searchParams.get("v") !== id)) return null;
    let record = observations.find(item => item.url.href === url.href);
    if (!record) {
      record = {url, videoId: id, epoch: observationEpoch, body: null};
      observations.push(record);
      if (observations.length > 4) observations.shift();
    }
    if (state?.videoId === id && matches(url, state)) {
      if (capturedUrl !== url.href) { attempts = 0; nextAttempt = 0; }
      capturedUrl = url.href;
    }
    return record;
  }
  function observeBody(record, body) {
    syncVideo();
    if (!record || record.epoch !== observationEpoch || record.videoId !== observedVideo ||
      typeof body !== "string" || body.length > MAX_BODY || !/^[{<]/.test(body.trim())) return;
    record.body = body;
    // The first native response often arrives before getOption reports the selected track.
    if (state?.videoId === record.videoId && matches(record.url, state)) accept(record.url, body, state.identity);
  }
  // Observe only caption responses; never consume, replace or delay the player's response.
  const wrappedFetch = function(...args) {
    if (disposed) return originalFetch.apply(this, args);
    const result = originalFetch.apply(this, args);
    const value = typeof args[0] === "string" || args[0] instanceof URL ? String(args[0]) : args[0]?.url;
    const url = timedtext(value), record = url ? remember(url) : null;
    if (url) result.then(response => {
      if (disposed || !response.ok || reads.size >= 2 || Number(response.headers.get("content-length")) > MAX_BODY ||
        (response.url && !timedtext(response.url))) return;
      readBody(response.clone()).then(body => observeBody(record, body)).catch(() => {});
    }).catch(() => {});
    return result;
  };
  const wrappedOpen = function(method, url, ...rest) {
    if (disposed) return originalOpen.call(this, method, url, ...rest);
    xhrUrls.set(this, timedtext(url));
    return originalOpen.call(this, method, url, ...rest);
  };
  const wrappedSend = function(...args) {
    if (disposed) return originalSend.apply(this, args);
    const url = xhrUrls.get(this), record = url ? remember(url) : null;
    if (url) this.addEventListener("load", () => {
      try {
        if (this.status !== 200) return;
        if (!this.responseType || this.responseType === "text") observeBody(record, this.responseText);
        else if (this.responseType === "json") observeBody(record, JSON.stringify(this.response));
        else if (this.responseType === "arraybuffer" && this.response?.byteLength <= MAX_BODY) {
          observeBody(record, new TextDecoder().decode(this.response));
        } else if (this.responseType === "blob" && this.response?.size <= MAX_BODY) {
          this.response.text().then(body => observeBody(record, body)).catch(() => {});
        } else if (this.responseType === "document" && this.responseXML) {
          observeBody(record, new XMLSerializer().serializeToString(this.responseXML));
        }
      } catch { /* An unusual player response remains untouched. */ }
    }, {once: true});
    return originalSend.apply(this, args);
  };
  window.fetch = wrappedFetch;
  XMLHttpRequest.prototype.open = wrappedOpen;
  XMLHttpRequest.prototype.send = wrappedSend;
  function labelText(value) {
    const text = typeof value === "string" ? value : value?.simpleText ||
      (Array.isArray(value?.runs) ? value.runs.map(run => typeof run?.text === "string" ? run.text : "").join("") : "");
    return typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, 180) : "";
  }
  function inspect() {
    const player = document.getElementById("movie_player");
    let track, response, video;
    try {
      track = player?.getOption?.("captions", "track");
      response = player?.getPlayerResponse?.();
      video = player?.getVideoData?.();
    } catch { return null; }
    const id = new URL(location.href).searchParams.get("v");
    if (location.pathname !== "/watch" || !/^[\w-]{11}$/.test(id || "") || video?.video_id !== id) return null;
    const language = track?.languageCode || "";
    const translation = track?.translationLanguage?.languageCode || "";
    const kind = track?.kind || (String(track?.vssId || "").startsWith("a.") ? "asr" : "");
    const key = JSON.stringify([track?.vssId || "", language, kind, translation]);
    const tracks = response?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    const selected = tracks.find(t => track?.vssId ? t.vssId === track.vssId : t.languageCode === language && (t.kind || "") === kind);
    const name = labelText(selected?.name) || labelText(track?.languageName) || labelText(track?.displayName) || language;
    const translated = response?.captions?.playerCaptionsTracklistRenderer?.translationLanguages?.find(t => t.languageCode === translation);
    const translatedName = labelText(track?.translationLanguage?.languageName) || labelText(translated?.languageName) || translation;
    const trackLabel = language ? `${name}${kind === "asr" && !/авто|auto/i.test(name) ? " · auto-generated" : ""}${translation ? ` → ${translatedName} (auto-translated)` : ""}` : "";
    const base = timedtext(track?.baseUrl || selected?.baseUrl);
    if (base && translation) base.searchParams.set("tlang", translation);
    return {videoId: id, key, identity: `${id}:${key}`, language, translation, kind, trackLabel,
      live: Boolean(response?.videoDetails?.isLiveContent), baseUrl: base?.href || null};
  }
  async function load() {
    if (!enabled || !state?.language || state.live || cached || loading || attempts >= 3 || Date.now() < nextAttempt) return;
    const url = timedtext(capturedUrl || state.baseUrl);
    if (!url || !matches(url, state)) { lastResult = url ? "track-url-mismatch" : "missing-track-url"; return; }
    loading = true; attempts++; nextAttempt = Date.now() + (attempts === 1 ? 2000 : 8000);
    const identity = state.identity;
    const abort = new AbortController(); controller = abort;
    const timeout = setTimeout(() => abort.abort(), 12000);
    // Keep signed parameters intact. JSON3 handles automatic/translated tracks too.
    url.searchParams.set("fmt", "json3");
    try {
      const response = await originalFetch.call(window, url.href, {credentials: "same-origin", redirect: "error", signal: abort.signal});
      lastResult = `http-${response.status}`;
      if (response.ok && Number(response.headers.get("content-length")) <= MAX_BODY) {
        const body = await readBody(response); lastResult = body.trim() ? "unaccepted-body" : "empty-body";
        accept(url, body, identity);
      }
    } catch { lastResult = "request-failed"; }
    finally { clearTimeout(timeout); if (controller === abort) { loading = false; controller = null; } }
  }
  function tick() {
    if (disposed) return;
    syncVideo();
    const next = inspect();
    if (next?.identity !== state?.identity) {
      controller?.abort(); controller = null; loading = false;
      cached = null; capturedUrl = null; attempts = 0; nextAttempt = 0; lastResult = "idle";
      reloadNudged = false;
    }
    state = next;
    const ccOn = document.querySelector?.("#movie_player .ytp-subtitles-button")?.getAttribute("aria-pressed") === "true";
    if (ccOn && !ccWasOn) { reloadNudged = false; attempts = 0; nextAttempt = 0; }
    ccWasOn = ccOn;
    const observed = state && observations.findLast(item => item.videoId === state.videoId && matches(item.url, state));
    if (observed) capturedUrl = observed.url.href;
    emit({type: "state", videoId: state?.videoId || null, key: state?.key || null,
      selected: Boolean(state?.language), live: state?.live || false, trackLabel: state?.trackLabel || "",
      diagnostic: {language: state?.language || "", kind: state?.kind || "", baseAvailable: Boolean(state?.baseUrl), captured: Boolean(capturedUrl), attempts, reloadNudged, result: lastResult}});
    if (observed?.body && cached?.body !== observed.body) accept(observed.url, observed.body, state.identity);
    if (enabled && state?.language && !state.live && ccOn && !cached && !capturedUrl && !reloadNudged) {
      reloadNudged = true;
      try {
        const player = document.getElementById("movie_player");
        if (typeof player?.setOption === "function") {
          // Ask YouTube to fetch its chosen track with its own authentication parameters.
          // Do not toggle CC, alter the language, seek or resume playback.
          nextAttempt = Date.now() + 800;
          player.setOption("captions", "reload", true);
        }
      } catch { /* A missing undocumented method leaves the ordinary fallback available. */ }
    }
    void load();
  }
  function onControl(event) {
    if (!event.isTrusted || event.source !== window || event.origin !== location.origin || event.data?.channel !== COMMAND) return;
    if (event.data.type === "enable" && typeof event.data.enabled === "boolean") {
      enabled = event.data.enabled;
      if (enabled && cached) emit(cached);
      tick();
    }
    if (event.data.type === "dispose") dispose();
  }
  window.addEventListener("message", onControl);
  const timer = setInterval(tick, 400);
  function dispose() {
    if (disposed) return;
    disposed = true; enabled = false; cached = null; observations.length = 0;
    clearInterval(timer); controller?.abort();
    for (const reader of reads) void reader.cancel().catch(() => {});
    window.removeEventListener("message", onControl);
    if (window.fetch === wrappedFetch) window.fetch = originalFetch;
    if (XMLHttpRequest.prototype.open === wrappedOpen) XMLHttpRequest.prototype.open = originalOpen;
    if (XMLHttpRequest.prototype.send === wrappedSend) XMLHttpRequest.prototype.send = originalSend;
    if (window.__YSSPage === lifecycle) delete window.__YSSPage;
  }
  const lifecycle = {dispose}; window.__YSSPage = lifecycle;
  tick();
})();
