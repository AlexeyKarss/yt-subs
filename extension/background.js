/* Owns dynamic injection and serializes the ten-video local memory across all tabs. */
"use strict";
importScripts("core.js");
const settings = new YSS.Settings(chrome.storage.local);
const matches = ["https://www.youtube.com/*", "https://youtube.com/*"];
const scripts = [
  {id: "yss-page", matches, js: ["page-bridge.js"], runAt: "document_start", world: "MAIN", persistAcrossSessions: true},
  {id: "yss-content", matches, js: ["core.js", "appearance.js", "content.js"], runAt: "document_start", world: "ISOLATED", persistAcrossSessions: true}
];
let enabled = true;
async function register() {
  const present = await chrome.scripting.getRegisteredContentScripts();
  const missing = scripts.filter(script => !present.some(item => item.id === script.id));
  if (missing.length) await chrome.scripting.registerContentScripts(missing);
  const existing = scripts.filter(script => present.some(item => item.id === script.id));
  if (existing.length) await chrome.scripting.updateContentScripts(existing);
}
async function unregister() {
  const present = await chrome.scripting.getRegisteredContentScripts();
  const ids = present.filter(item => scripts.some(script => script.id === item.id)).map(item => item.id);
  if (ids.length) await chrome.scripting.unregisterContentScripts({ids});
}
async function inject(tabId) {
  const target = {tabId, frameIds: [0]};
  await chrome.scripting.executeScript({target, world: "MAIN", files: ["page-bridge.js"]});
  await chrome.scripting.executeScript({target, world: "ISOLATED", files: ["core.js", "appearance.js", "content.js"]});
}
async function cleanTab(tabId) {
  try { await chrome.tabs.sendMessage(tabId, {type: "shutdown"}); } catch { /* No current content script. */ }
  // Synchronous cleanup also covers a lost page-message handshake or partially injected document.
  await chrome.scripting.executeScript({target: {tabId, frameIds: [0]}, world: "MAIN", func: () => window.__YSSPage?.dispose()});
}
async function setPower(value) {
  if (typeof value !== "boolean") throw new Error("Некорректное состояние переключателя.");
  if (value === enabled) { if (value) await register(); else await unregister(); return; }
  await chrome.storage.local.set({enabled: value}); enabled = value;
  if (enabled) await register(); else await unregister();
  const tabs = await chrome.tabs.query({url: matches});
  const results = await Promise.allSettled(tabs.map(tab => enabled ? inject(tab.id) : cleanTab(tab.id)));
  // Tabs may navigate or close during cleanup; no script remains registered while off.
  const failed = results.filter(result => result.status === "rejected");
  if (failed.length) return "Некоторые вкладки изменились. При необходимости обновите их.";
}
let powerQueue = (async () => {
  // Otherwise a compromised content script could bypass message validation via storage.local.
  await chrome.storage.local.setAccessLevel({accessLevel: "TRUSTED_CONTEXTS"});
  await settings.migrate();
  enabled = (await chrome.storage.local.get(["enabled"])).enabled !== false;
  if (enabled) await register(); else await unregister();
})();
chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !["power:get", "power:set", "settings:load", "settings:save"].includes(request?.type)) return;
  const popupOrigin = `chrome-extension://${chrome.runtime.id}`;
  const popup = sender.origin === popupOrigin && sender.url === `${popupOrigin}/popup.html`;
  let page = false;
  try { page = sender.tab && sender.frameId === 0 && matches.some(pattern => new URL(sender.url).origin + "/*" === pattern); } catch {}
  if (!popup && !page) return;
  if (request.type === "power:set" && !popup) return;
  if (request.type.startsWith("settings:") && !popup && request.videoId !== YSS.videoId(sender.url)) return;
  let operation;
  if (request.type === "power:set") {
    operation = powerQueue.then(async () => ({ok: true, enabled: request.enabled, warning: await setPower(request.enabled)}));
    powerQueue = operation.catch(() => {});
  } else operation = (async () => {
    await powerQueue;
    if (request.type === "power:get") return {ok: true, enabled};
    if (request.type === "settings:load") return {ok: true, settings: await settings.load(request.videoId)};
    return {ok: true, settings: await settings.saveOffset(request.videoId, request.offset, request.step, request.appearanceSync)};
  })();
  operation.then(respond, err => respond({ok: false, error: err.message}));
  return true;
});
