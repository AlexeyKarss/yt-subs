(() => {
  "use strict";
  if (globalThis.__YSSContent) return;
  const C = globalThis.YSS, settings = new C.Settings(chrome.storage.local, request => chrome.runtime.sendMessage(request));
  const Appearance = globalThis.YSSAppearance;
  let appearanceSync = false, appearance = null;
  let id = null, offset = 0, step = 0.5, generation = 0, ready = false, stopped = false;
  let trackKey = null, trackLabel = "", selected = false, live = false, cues = [], error = "", storageError = "";
  let player = null, video = null, host = null, subtitle = null, osd = null;
  let osdTimer, frame, timer, nativeStyle, loadingSince = 0;
  let rows = [], transcriptRevision = 0, lastBody = null, transcriptUntil = 0, bridgeEnabled = null;
  let dataTimer, pendingData = null, parseAfter = 0, messageWindow = 0, messageCount = 0;
  const transcriptSession = crypto.randomUUID();
  function enableBridge(force = false) {
    const enabled = Boolean(id && ready && (offset !== 0 || Date.now() < transcriptUntil));
    if (force || enabled !== bridgeEnabled) { bridgeEnabled = enabled; bridge("enable", {enabled}); }
  }
  function clearTrack() {
    clearTimeout(dataTimer); dataTimer = null; pendingData = null;
    cues = []; rows = []; lastBody = null; transcriptRevision++; restore();
  }
  const pendingWrites = new Map(), pendingSettings = new Map(), held = new Set();
  function bridge(type, extra = {}) {
    window.postMessage({channel: "yss:control:v1", type, ...extra}, location.origin);
  }
  function supportedVideo() { return C.videoId(location.href); }
  async function navigate() {
    const next = supportedVideo();
    if (next === id) return;
    const token = ++generation;
    appearanceSync = false; appearance?.setEnabled(false);
    id = next; offset = 0; ready = false; clearTrack(); trackKey = null; trackLabel = "";
    selected = false; live = false; error = ""; storageError = ""; held.clear();
    clearTimeout(osdTimer); if (osd) osd.classList.remove("visible");
    restore(); enableBridge();
    try {
      const saved = await settings.load(next);
      if (token !== generation || stopped) return;
      const current = pendingSettings.get(next) || saved;
      offset = current.offset; step = current.step;
      appearanceSync = current.appearanceSync === true; appearance?.setEnabled(appearanceSync);
      ready = true;
      enableBridge(); render();
    } catch {
      if (token === generation) { ready = true; storageError = "Не удалось прочитать локальные настройки."; }
    }
  }
  function attach() {
    const next = id ? document.getElementById("movie_player") : null;
    if (next === player && host?.isConnected) { video = player?.querySelector("video"); return; }
    restore(); appearance?.dispose(); appearance = null; host?.remove(); host = null; player = next; video = player?.querySelector("video");
    if (!player) return;
    if (!nativeStyle) {
      nativeStyle = document.createElement("style"); nativeStyle.dataset.yssStyle = "native";
      nativeStyle.textContent = "#movie_player.yss-shifted #ytp-caption-window-container{visibility:hidden!important}";
      document.documentElement.append(nativeStyle);
    }
    host = document.createElement("div"); host.className = "yss-host";
    const shadow = host.attachShadow({mode: "closed"});
    const style = document.createElement("style");
    style.textContent = `
      :host{position:absolute;inset:0;z-index:60;pointer-events:none;display:block;container-type:inline-size}
      .subtitle{position:absolute;bottom:12%;left:8%;width:84%;text-align:center;white-space:pre-line;
        font:500 clamp(16px,3cqw,42px)/1.35 Arial,sans-serif;color:white;text-shadow:0 1px 3px black}
      .text{background:rgba(8,8,8,.8);box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:2px 6px;overflow-wrap:anywhere}
      .osd{position:absolute;top:12%;left:50%;transform:translateX(-50%);padding:9px 15px;border-radius:9px;
        background:rgba(20,20,24,.82);color:white;font:500 16px/1.4 Arial,sans-serif;white-space:nowrap;
        opacity:0;transition:opacity .15s ease}.visible{opacity:1}
      @media(prefers-reduced-motion:reduce){.osd{transition:none}}`;
    const wrap = document.createElement("div"); wrap.className = "subtitle";
    subtitle = document.createElement("span"); subtitle.className = "text"; subtitle.hidden = true;
    wrap.append(subtitle);
    osd = document.createElement("div"); osd.className = "osd"; osd.setAttribute("role", "status");
    shadow.append(style, wrap, osd); player.append(host);
    if (Appearance) { appearance = new Appearance(player, wrap, subtitle); appearance.setEnabled(appearanceSync); }
  }
  function restore() {
    player?.classList.remove("yss-shifted");
    if (subtitle) { subtitle.textContent = ""; subtitle.hidden = true; }
  }
  function render() {
    attach();
    appearance?.update();
    const cc = player?.querySelector(".ytp-subtitles-button")?.getAttribute("aria-pressed") === "true";
    const usable = id && ready && offset !== 0 && cues.length && selected && !live && cc && video &&
      !player.classList.contains("ad-showing") && !player.classList.contains("ad-interrupting");
    if (!usable) { restore(); return; }
    const text = C.activeText(cues, video.currentTime, offset);
    if (subtitle.textContent !== text) subtitle.textContent = text;
    subtitle.hidden = !text;
    player.classList.add("yss-shifted");
  }
  function showOSD() {
    attach(); if (!osd) return;
    osd.textContent = `Subtitle offset: ${C.format(offset)}s`;
    osd.classList.add("visible"); clearTimeout(osdTimer);
    osdTimer = setTimeout(() => osd?.classList.remove("visible"), 1250);
  }
  async function setOffset(value, show = false) {
    if (!id || !ready || supportedVideo() !== id || C.number(value) === null) throw new Error("Видео ещё не готово.");
    const target = id, token = generation;
    offset = value; storageError = "";
    enableBridge(); render(); if (show) showOSD();
    await persist(target, value, step, token);
  }
  async function persist(target, value, valueStep, token, valueAppearance = appearanceSync) {
    pendingWrites.set(target, (pendingWrites.get(target) || 0) + 1);
    pendingSettings.set(target, {offset: value, step: valueStep, appearanceSync: valueAppearance});
    try { await settings.saveOffset(target, value, valueStep, valueAppearance); }
    catch (err) { if (token === generation) storageError = "Изменение применено, но не сохранено. Проверьте хранилище Chrome."; throw err; }
    finally { const count = pendingWrites.get(target) - 1; if (count) pendingWrites.set(target, count); else { pendingWrites.delete(target); pendingSettings.delete(target); } }
  }
  function status() {
    let message = "";
    if (!id) message = "Откройте обычное видео YouTube (/watch).";
    else if (!ready) message = "Загрузка настроек…";
    else if (storageError) message = storageError;
    else if (offset === 0) message = "Стандартные тайминги YouTube.";
    else if (live) message = "Прямые эфиры не поддерживаются. Показаны штатные субтитры.";
    else if (!selected) message = "Включите субтитры кнопкой CC и выберите язык.";
    else if (error) message = error;
    else if (!cues.length) message = Date.now() - loadingSince > 15000 ?
      "Дорожка недоступна. Выключите и включите CC; показаны штатные субтитры." : "Загрузка дорожки субтитров…";
    else message = "Смещение применяется при включённых CC.";
    const cc = player?.querySelector(".ytp-subtitles-button")?.getAttribute("aria-pressed") === "true";
    const visible = Boolean(cc && video && !live && !player?.classList.contains("ad-showing") && !player?.classList.contains("ad-interrupting"));
    return {enabled: true, videoId: id, offset, step, appearanceSync, appearanceState: appearance?.state || "off", ready: ready && Boolean(id), message, trackLabel,
      transcriptRevision: `${transcriptSession}:${transcriptRevision}`, transcriptCount: rows.length,
      transcriptMessage: live ? "Текст прямых эфиров недоступен." : !selected ? "Включите CC и выберите язык субтитров." :
        error || (rows.length ? "" : Date.now() - loadingSince > 15000 ? "Не удалось получить текст. Выключите и включите CC." : "Получение текста выбранной дорожки…"),
      activeRowIds: visible ? [...new Set(C.activeCues(cues, video.currentTime, offset).map(c => c.rowId))] : []};
  }
  function onKey(event) {
    if (!event.isTrusted) return;
    const direction = C.hotkey(event);
    if (!direction || held.has(event.code) || !id || !ready || supportedVideo() !== id || !player || player.classList.contains("ad-showing")) return;
    held.add(event.code); event.preventDefault(); event.stopImmediatePropagation();
    void setOffset(C.adjust(offset, step, direction), true).catch(() => {});
  }
  function onKeyUp(event) { held.delete(event.code); }
  function onBlur() { held.clear(); }
  function onPageMessage(event) {
    if (!event.isTrusted || event.source !== window || event.origin !== location.origin || event.data?.channel !== "yss:page:v1") return;
    const data = event.data;
    const now = Date.now();
    if (now - messageWindow >= 1000) { messageWindow = now; messageCount = 0; }
    if (++messageCount > 20) return;
    if (supportedVideo() !== id) { void navigate(); return; }
    if (!id || data.videoId !== id) {
      if (data.type === "state") { if (cues.length) clearTrack(); selected = false; trackLabel = ""; restore(); }
      return;
    }
    if (typeof data.key !== "string" || data.key.length > 1024) return;
    if (data.type === "state") {
      // Page messages are unauthenticated; never spread/serialize arbitrary page objects.
      if (host) host.dataset.yssStatus = JSON.stringify({offset, cues: cues.length});
      if (trackKey !== data.key) {
        trackKey = data.key; clearTrack(); error = ""; loadingSince = Date.now(); restore();
        // Also acts as a handshake if the MAIN script registered after initialization.
        enableBridge(true);
      }
      selected = data.selected === true; live = data.live === true;
      trackLabel = selected && typeof data.trackLabel === "string" ? data.trackLabel.slice(0, 512) : "";
    } else if (data.type === "data" && data.key === trackKey) {
      if (typeof data.body !== "string" || data.body.length > C.limits.body || data.body === lastBody) return;
      pendingData = {key: data.key, body: data.body};
      if (now >= parseAfter) applyData();
      else if (!dataTimer) dataTimer = setTimeout(applyData, parseAfter - now);
    }
    render();
  }
  function applyData() {
    dataTimer = null;
    const data = pendingData; pendingData = null;
    if (stopped || !data || data.key !== trackKey || supportedVideo() !== id || data.body === lastBody) return;
    parseAfter = Date.now() + 500;
    try {
      const parsed = C.parseBody(data.body);
      if (!parsed.length) throw new Error("No captions");
      cues = parsed; rows = C.transcript(cues); transcriptRevision++; error = "";
    } catch { error = "Формат дорожки не поддерживается. Показаны штатные субтитры."; clearTrack(); }
    lastBody = data.body; render();
  }
  async function onStorage(changes, area) {
    if (area !== "local" || stopped) return;
    // Remembered values are loaded on navigation, never pushed into another open video/tab.
    if (changes.enabled?.newValue === false) dispose();
  }
  const listener = (request, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return;
    if (request?.type === "shutdown") { dispose(); respond({ok: true}); return; }
    const popupOrigin = `chrome-extension://${chrome.runtime.id}`;
    if (sender.origin !== popupOrigin || sender.url !== `${popupOrigin}/popup.html`) return;
    if (!["status", "offset", "step", "appearance", "transcript", "align"].includes(request?.type)) return;
    (async () => {
      await navigate();
      if (request.transcript === true || request.type === "transcript") { transcriptUntil = Date.now() + 2500; enableBridge(); }
      if (request.type === "offset") {
        if (request.videoId !== id) throw new Error("Видео изменилось. Повторите ввод.");
        const value = C.number(request.value); if (value === null) throw new Error("Введите корректное число секунд.");
        await setOffset(value);
      } else if (request.type === "step") {
        if (!id || !ready || request.videoId !== id) throw new Error("Видео изменилось. Повторите ввод.");
        const value = C.number(request.value, true); if (value === null) throw new Error("Шаг должен быть не меньше 0,001 секунды.");
        step = value; storageError = "";
        await persist(id, offset, value, generation);
      } else if (request.type === "appearance") {
        if (!id || !ready || request.videoId !== id || typeof request.value !== "boolean") throw new Error("Видео изменилось. Повторите выбор оформления.");
        appearanceSync = request.value; appearance?.setEnabled(appearanceSync); storageError = ""; render();
        await persist(id, offset, step, generation);
      } else if (request.type === "align") {
        if (request.videoId !== id || request.transcriptRevision !== `${transcriptSession}:${transcriptRevision}`) throw new Error("Дорожка изменилась. Выберите фрагмент заново.");
        const row = rows.find(row => row.id === request.rowId);
        if (!row || !video || !selected || live) throw new Error("Фрагмент больше недоступен.");
        if (player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting")) throw new Error("Дождитесь окончания рекламы и выберите фрагмент заново.");
        await setOffset(C.alignOffset(video.currentTime, row), true);
      }
      return {ok: true, ...status(), ...(request.type === "transcript" ? {rows} : {})};
    })().then(respond, err => respond({ok: false, error: err.message}));
    return true;
  };
  function dispose() {
    if (stopped) return;
    stopped = true; cancelAnimationFrame(frame); clearInterval(timer); clearTimeout(osdTimer); clearTimeout(dataTimer); pendingData = null;
    restore(); host?.remove(); bridge("dispose");
    appearance?.dispose(); appearance = null;
    nativeStyle?.remove(); nativeStyle = null;
    document.removeEventListener("keydown", onKey, true); document.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("blur", onBlur); window.removeEventListener("message", onPageMessage);
    document.removeEventListener("yt-navigate-finish", navigate);
    try { chrome.storage.onChanged.removeListener(onStorage); chrome.runtime.onMessage.removeListener(listener); } catch {}
    if (globalThis.__YSSContent === lifecycle) delete globalThis.__YSSContent;
    if (globalThis.YSS === C) delete globalThis.YSS;
    if (globalThis.YSSAppearance === Appearance) delete globalThis.YSSAppearance;
  }
  const lifecycle = {dispose}; globalThis.__YSSContent = lifecycle;
  async function start() {
    try {
      const power = await chrome.runtime.sendMessage({type: "power:get"});
      if (!power?.ok || !power.enabled || stopped) { dispose(); return; }
    } catch { dispose(); return; }
    document.addEventListener("keydown", onKey, true); document.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur); window.addEventListener("message", onPageMessage);
    document.addEventListener("yt-navigate-finish", navigate);
    chrome.storage.onChanged.addListener(onStorage); chrome.runtime.onMessage.addListener(listener);
    timer = setInterval(() => {
    // Extension contexts are invalidated on disable/reload. Remove the custom layer and hooks.
    try { if (!chrome.runtime.id) { dispose(); return; } }
    catch { dispose(); return; }
    void navigate(); enableBridge(); render();
    }, 300);
  function loop() { if (stopped) return; render(); frame = requestAnimationFrame(loop); }
    void navigate(); frame = requestAnimationFrame(loop);
  }
  void start();
})();
