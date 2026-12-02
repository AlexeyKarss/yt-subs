(() => {
  "use strict";
  const C = globalThis.YSS;
  const offset = document.getElementById("offset"), step = document.getElementById("step");
  const reset = document.getElementById("reset"), status = document.getElementById("status"), error = document.getElementById("error");
  const powerButton = document.getElementById("power");
  const appearanceButton = document.getElementById("appearance");
  let powerEnabled = true, powerBusy = false;
  const list = document.getElementById("transcript-list"), search = document.getElementById("search");
  const meta = document.getElementById("transcript-meta"), confirm = document.getElementById("confirm"), goCurrent = document.getElementById("go-current");
  let transcriptRows = [], nodes = new Map(), loadedSignature = null, wantedSignature = null, fetchingTranscript = false;
  let selectedRow = null, activeRows = [];
  let searchTimer;
  const idleHint = "Click a fragment twice to show it now, without seeking.";
  let current = null, tabId = null, busy = false, pollBusy = false, editRevision = 0;
  let draftVideoId = null;
  let queued = [];
  function fail(message) { error.textContent = message; error.hidden = !message; }
  const signature = state => `${tabId}:${state?.videoId}:${state?.transcriptRevision}`;
  function disarm() {
    if (selectedRow !== null) nodes.get(selectedRow)?.classList.remove("selected");
    selectedRow = null; confirm.textContent = idleHint; confirm.classList.remove("armed");
  }
  function markActive(state) {
    for (const id of activeRows) { nodes.get(id)?.classList.remove("active"); nodes.get(id)?.removeAttribute("aria-current"); }
    activeRows = state?.activeRowIds || [];
    for (const id of activeRows) { nodes.get(id)?.classList.add("active"); nodes.get(id)?.setAttribute("aria-current", "true"); }
    goCurrent.disabled = !activeRows.length;
  }
  function renderRows() {
    clearTimeout(searchTimer); searchTimer = null;
    nodes = new Map();
    const query = search.value.trim().toLowerCase();
    const filtered = query ? transcriptRows.filter(row => row.text.toLowerCase().includes(query)) : transcriptRows;
    const fragment = document.createDocumentFragment();
    let marksLeft = 5000;
    for (const row of filtered) {
      const button = document.createElement("button"); button.className = "cue"; button.type = "button";
      button.dataset.rowId = String(row.id);
      button.setAttribute("aria-label", `${C.timestamp(row.start)} ${row.text}`);
      const time = document.createElement("time"); time.textContent = C.timestamp(row.start);
      const text = document.createElement("span");
      if (!query) text.textContent = row.text;
      else {
        const lower = row.text.toLowerCase(); let from = 0, at;
        while (marksLeft > 0 && (at = lower.indexOf(query, from)) !== -1) {
          marksLeft--;
          text.append(document.createTextNode(row.text.slice(from, at)));
          const mark = document.createElement("mark"); mark.textContent = row.text.slice(at, at + query.length); text.append(mark);
          from = at + query.length;
        }
        text.append(document.createTextNode(row.text.slice(from)));
      }
      button.append(time, text); fragment.append(button); nodes.set(row.id, button);
    }
    if (!filtered.length) {
      const empty = document.createElement("p"); empty.className = "empty";
      empty.textContent = query ? "No matches. Try another word." : current?.transcriptMessage || "No transcript is available for this video yet.";
      fragment.append(empty);
    }
    list.replaceChildren(fragment);
    search.disabled = !transcriptRows.length;
    meta.textContent = transcriptRows.length ? (query ? `Found: ${filtered.length} of ${transcriptRows.length}` : `${transcriptRows.length} fragments · original track time`) : "Selected track transcript";
    markActive(current);
  }
  async function fetchTranscript(state) {
    const wanted = signature(state), targetTab = tabId;
    if (!state.ready || fetchingTranscript || loadedSignature === wanted) return;
    fetchingTranscript = true;
    try {
      const response = await chrome.tabs.sendMessage(targetTab, {type: "transcript", videoId: state.videoId});
      if (wanted !== wantedSignature || targetTab !== tabId || response?.videoId !== current?.videoId || response.transcriptRevision !== current?.transcriptRevision) return;
      if (!response.ok || !Array.isArray(response.rows)) throw new Error(response.error || "Could not read the transcript.");
      transcriptRows = response.rows; loadedSignature = wanted; renderRows();
      nodes.get(activeRows[0])?.scrollIntoView({block: "center"});
    } catch (err) { if (wanted === wantedSignature) fail(err.message); }
    finally { fetchingTranscript = false; }
  }
  function update(state) {
    current = state;
    powerEnabled = state.enabled !== false;
    powerButton.disabled = powerBusy;
    powerButton.setAttribute("aria-checked", String(powerEnabled));
    powerButton.textContent = powerEnabled ? "On" : "Off";
    appearanceButton.disabled = !state.ready || powerBusy || busy;
    appearanceButton.setAttribute("aria-checked", String(state.appearanceSync === true));
    appearanceButton.title = state.appearanceSync ? (state.appearanceState === "synced" ? "Appearance follows YouTube. Click to restore the usual style." : "Waiting for a YouTube caption sample; using the usual style for now.") : "Try YouTube's caption appearance for this video";
    document.body.classList.toggle("is-off", !powerEnabled);
    offset.disabled = reset.disabled = !state.ready;
    if (document.activeElement !== offset) offset.value = state.ready ? C.format(state.offset).replace("−", "-") : "";
    if (document.activeElement !== step) step.value = state.ready ? String(state.step) : "";
    step.disabled = !state.ready;
    document.getElementById("decrease").textContent = `−${state.step} s`;
    document.getElementById("increase").textContent = `+${state.step} s`;
    status.textContent = state.message;
    document.getElementById("track-label").textContent = state.trackLabel ? `Track: ${state.trackLabel}` : "No track selected";
    const nextSignature = signature(state);
    if (nextSignature !== wantedSignature) {
      wantedSignature = nextSignature; loadedSignature = null; disarm(); transcriptRows = []; renderRows();
    } else if (!transcriptRows.length) renderRows();
    markActive(state);
    void fetchTranscript(state);
  }
  async function refresh() {
    if (busy || pollBusy || powerBusy) return;
    pollBusy = true; const revision = editRevision;
    try {
      const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
      const nextTabId = tab?.id;
      const power = await chrome.runtime.sendMessage({type: "power:get"});
      if (!power?.ok) throw new Error(power?.error || "Could not read the extension state.");
      let state = {enabled: power.enabled, ready: false, offset: 0, step: 0.5, videoId: null, message: power.enabled ? "Open a YouTube video." : "Off. Integration with YouTube pages is disabled.", transcriptMessage: power.enabled ? "Choose a video with captions." : "Use the switch in the header to enable the extension."};
      // Sending a message needs no tabs/activeTab permission; only our matching scripts respond.
      if (power.enabled && nextTabId !== undefined) {
        try {
          const response = await chrome.tabs.sendMessage(nextTabId, {type: "status", transcript: true});
          if (response?.ok) state = response;
        } catch { state.message = "Open a YouTube video. Reload its page after installing the extension."; }
      }
      if (revision === editRevision && !busy) { tabId = nextTabId; update(state); }
    } catch { fail("Could not read Chrome settings."); }
    finally { pollBusy = false; }
  }
  async function apply(type, value, targetVideo = current?.videoId) {
    if (busy) {
      queued = queued.filter(item => item.type !== type);
      queued.push({type, value, targetVideo});
      return;
    }
    editRevision++; busy = true; fail("");
    try {
      if (type === "step") {
        const n = C.number(value, true);
        if (n === null) throw new Error("Enter a step of at least 0.001 seconds.");
        const response = await chrome.tabs.sendMessage(tabId, {type: "step", videoId: targetVideo, value: n});
        if (!response?.ok) throw new Error(response?.error || "Could not apply the step.");
        update(response);
      } else if (type === "appearance") {
        const response = await chrome.tabs.sendMessage(tabId, {type: "appearance", videoId: targetVideo, value});
        if (!response?.ok) throw new Error(response?.error || "Could not change the appearance.");
        update(response);
      } else if (type === "align") {
        const response = await chrome.tabs.sendMessage(tabId, {type: "align", videoId: targetVideo, transcriptRevision: value.revision, rowId: value.id});
        if (!response?.ok) throw new Error(response?.error || "Could not apply the offset.");
        update(response);
        confirm.textContent = `Fragment aligned with the current time. Offset: ${C.format(response.offset)} s.`;
      } else {
        const n = C.number(value);
        if (n === null) throw new Error("Enter a valid number of seconds.");
        const response = await chrome.tabs.sendMessage(tabId, {type: "offset", videoId: targetVideo, value: n});
        if (!response?.ok) throw new Error(response?.error || "Could not apply the offset.");
        update(response);
      }
    } catch (err) { fail(err.message); }
    finally {
      busy = false;
      const next = queued.shift();
      if (next) void apply(next.type, next.value, next.targetVideo);
    }
  }
  // Apply on a complete valid edit, with no save button and no video reload.
  offset.addEventListener("focus", () => { draftVideoId = current?.videoId; });
  step.addEventListener("focus", () => { draftVideoId = current?.videoId; });
  offset.addEventListener("input", () => {
    if (C.number(offset.value) !== null) void apply("offset", offset.value, draftVideoId);
  });
  step.addEventListener("input", () => {
    if (C.number(step.value, true) !== null) void apply("step", step.value, draftVideoId);
  });
  for (const [input, type] of [[offset, "offset"], [step, "step"]]) {
    input.addEventListener("change", () => { void apply(type, input.value, draftVideoId); });
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") { event.preventDefault(); input.blur(); }
    });
  }
  reset.addEventListener("click", () => { offset.value = "0"; void apply("offset", 0); });
  appearanceButton.addEventListener("click", () => { if (!busy && current?.ready) { disarm(); void apply("appearance", !current.appearanceSync, current.videoId); } });
  powerButton.addEventListener("click", async () => {
    if (powerBusy || busy) return;
    powerBusy = true; powerButton.disabled = true; editRevision++; queued = []; disarm(); fail("");
    try {
      const result = await chrome.runtime.sendMessage({type: "power:set", enabled: !powerEnabled});
      if (!result?.ok) throw new Error(result?.error || "Could not toggle the extension.");
      if (result.warning) fail(result.warning);
    } catch (err) { fail(err.message); }
    finally { powerBusy = false; powerButton.disabled = false; void refresh(); }
  });
  list.addEventListener("click", event => {
    const button = event.target.closest("button.cue"); if (!button || busy || searchTimer) return;
    const id = Number(button.dataset.rowId);
    if (selectedRow !== id) {
      disarm(); selectedRow = id; button.classList.add("selected");
      confirm.textContent = "Show this fragment now? Click it again. The video will stay in place.";
      confirm.classList.add("armed");
    } else {
      const selection = {id, revision: current.transcriptRevision}; disarm();
      void apply("align", selection, current.videoId);
    }
  });
  search.addEventListener("input", () => { disarm(); clearTimeout(searchTimer); searchTimer = setTimeout(() => { renderRows(); list.scrollTop = 0; }, 120); });
  goCurrent.addEventListener("click", () => {
    disarm(); if (search.value) { search.value = ""; renderRows(); }
    nodes.get(activeRows[0])?.scrollIntoView({block: "center"});
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && selectedRow !== null) { event.preventDefault(); disarm(); } });
  void refresh(); const timer = setInterval(refresh, 500);
  window.addEventListener("pagehide", () => clearInterval(timer), {once: true});
})();
