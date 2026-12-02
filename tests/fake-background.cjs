/* Runs the real service worker against a deterministic Chrome API adapter. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
function background(seed = {}, hooks = {}) {
  const values = clone(seed), registry = new Map(), executions = [], listeners = [];
  let flags = {};
  const storage = {
    async setAccessLevel(options) { storage.accessLevel = options.accessLevel; },
    async get(keys) {
      if (flags.readDelay) await new Promise(resolve => setTimeout(resolve, flags.readDelay));
      return clone(keys === null ? values : Object.fromEntries(keys.map(key => [key, values[key]])));
    },
    async set(data) {
      if (flags.failStorage) throw new Error('quota');
      if (flags.storageDelay) await new Promise(resolve => setTimeout(resolve, flags.storageDelay));
      const changes = {};
      for (const [key, value] of Object.entries(data)) { changes[key] = {oldValue: clone(values[key]), newValue: clone(value)}; values[key] = clone(value); }
      hooks.changed?.(changes);
    },
    async remove(keys) { for (const key of Array.isArray(keys) ? keys : [keys]) delete values[key]; }
  };
  const chrome = {
    runtime: {id: 'fixture-extension', onMessage: {addListener: fn => listeners.push(fn)}},
    storage: {local: storage},
    scripting: {
      async getRegisteredContentScripts() { return [...registry.values()].map(clone); },
      async registerContentScripts(scripts) { for (const script of scripts) registry.set(script.id, clone(script)); },
      async updateContentScripts(scripts) { for (const script of scripts) registry.set(script.id, {...registry.get(script.id),...clone(script)}); },
      async unregisterContentScripts({ids}) { for (const id of ids) registry.delete(id); },
      async executeScript(args) { executions.push(args); return hooks.execute?.(args) || []; }
    },
    tabs: {query: async options => hooks.tabs?.(options) || [], sendMessage: async (id, request) => hooks.message?.(id, request)}
  };
  const context = vm.createContext({chrome, URL, console});
  context.importScripts = file => vm.runInContext(fs.readFileSync(path.join(__dirname, '../extension', file), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../extension/background.js'), 'utf8'), context);
  function send(request, options = {}) {
    flags = options;
    return new Promise((resolve, reject) => {
      let handled = false;
      for (const listener of listeners) handled = listener(request, options.sender || {id: chrome.runtime.id, origin: `chrome-extension://${chrome.runtime.id}`, url: `chrome-extension://${chrome.runtime.id}/popup.html`}, result => resolve(clone(result))) === true || handled;
      if (!handled) reject(new Error('No background receiver'));
    });
  }
  return {send, values, registry, executions, storage};
}
module.exports = {background};
