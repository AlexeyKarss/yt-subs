/* Read-only sampling of native captions. Failures affect our styling only, never timing. */
(() => {
  "use strict";
  if (typeof module === "undefined" && globalThis.YSSAppearance) return;
  const textProperties = ["font-family", "font-size", "font-weight", "font-style", "font-variant", "line-height",
    "letter-spacing", "word-spacing", "color", "text-shadow", "text-decoration", "text-transform",
    "background-color", "border-radius", "padding-top", "padding-right", "padding-bottom", "padding-left",
    "-webkit-text-stroke-width", "-webkit-text-stroke-color", "direction"];
  const windowProperties = ["background-color", "border-radius", "padding-top", "padding-right", "padding-bottom", "padding-left", "box-shadow"];
  const transparent = value => value === "transparent" || /rgba\([^)]*,\s*0(?:\.0+)?\s*\)/.test(value);
  class NativeAppearance {
    constructor(player, wrap, text) {
      this.player = player; this.wrap = wrap; this.text = text;
      this.enabled = false; this.cache = null; this.lastRead = 0; this.state = "off";
    }
    clear() {
      this.wrap.removeAttribute("style"); this.text.removeAttribute("style");
      this.wrap.classList.remove("native-appearance");
    }
    setEnabled(enabled) {
      if (this.enabled === enabled) return;
      this.enabled = enabled; this.lastRead = 0;
      if (!enabled) { this.cache = null; this.clear(); this.state = "off"; }
      else this.update(true);
    }
    sample() {
      const container = this.player.querySelector("#ytp-caption-window-container");
      if (!container) return null;
      let checked = 0;
      for (const window of container.querySelectorAll(".caption-window")) {
        if (++checked > 32) break;
        const segment = window.querySelector(".ytp-caption-segment");
        if (!segment?.textContent.trim()) continue;
        const caption = window.querySelector(".captions-text") || window;
        const box = window.getBoundingClientRect(), playerBox = this.player.getBoundingClientRect();
        const w = getComputedStyle(window), c = getComputedStyle(caption), t = getComputedStyle(segment);
        if (!box.width || !box.height || !playerBox.width || !playerBox.height || w.display === "none" || t.display === "none") continue;
        const fontSize = parseFloat(t.fontSize);
        if (!Number.isFinite(fontSize) || fontSize <= 0) continue;
        const align = ["left", "right", "start", "end"].includes(w.textAlign) ? w.textAlign : "center";
        const isRight = align === "right" || (align === "end" && t.direction !== "rtl") || (align === "start" && t.direction === "rtl");
        const isLeft = align === "left" || (align === "start" && t.direction !== "rtl") || (align === "end" && t.direction === "rtl");
        const x = isRight ? box.right : isLeft ? box.left : (box.left + box.right) / 2;
        const topAnchored = !window.style.bottom && Boolean(window.style.top);
        const y = topAnchored ? box.top - playerBox.top : playerBox.bottom - box.bottom;
        const result = {
          text: Object.fromEntries(textProperties.map(name => [name, t.getPropertyValue(name)])),
          window: Object.fromEntries(windowProperties.map(name => [name, w.getPropertyValue(name)])),
          x: Math.max(0, Math.min(100, (x - playerBox.left) / playerBox.width * 100)),
          y: Math.max(0, Math.min(100, y / playerBox.height * 100)), topAnchored, align,
          translate: isRight ? "-100%" : isLeft ? "0%" : "-50%",
          textOpacity: t.opacity, windowOpacity: String(Number(w.opacity) * (caption === window ? 1 : Number(c.opacity)))
        };
        // YouTube may paint the window background on the inner captions-text wrapper.
        if (transparent(result.window["background-color"]) && !transparent(c.backgroundColor)) result.window["background-color"] = c.backgroundColor;
        return result;
      }
      return null;
    }
    apply(sample) {
      this.wrap.classList.add("native-appearance");
      for (const [name, value] of Object.entries(sample.window)) this.wrap.style.setProperty(name, value);
      for (const [name, value] of Object.entries(sample.text)) this.text.style.setProperty(name, value);
      Object.assign(this.wrap.style, {
        left: `${sample.x}%`, top: sample.topAnchored ? `${sample.y}%` : "auto",
        bottom: sample.topAnchored ? "auto" : `${sample.y}%`, width: "max-content", maxWidth: "96%",
        transform: `translateX(${sample.translate})`, textAlign: sample.align, opacity: sample.windowOpacity,
        fontSize: sample.text["font-size"], lineHeight: sample.text["line-height"]
      });
      this.text.style.opacity = sample.textOpacity;
      this.text.style.whiteSpace = "pre-wrap";
    }
    update(force = false) {
      if (!this.enabled) return;
      if (!force && Date.now() - this.lastRead < 150) return;
      this.lastRead = Date.now();
      try {
        const sample = this.sample();
        if (sample) this.cache = sample;
        // A shifted cue can be active while the native track is in a gap.
        if (this.cache) { this.apply(this.cache); this.state = "synced"; }
        else { this.clear(); this.state = "waiting"; }
      } catch {
        this.cache = null; this.clear(); this.state = "fallback";
      }
    }
    dispose() { this.enabled = false; this.cache = null; this.clear(); this.state = "off"; }
  }
  if (typeof module !== "undefined" && module.exports) module.exports = NativeAppearance;
  else globalThis.YSSAppearance = NativeAppearance;
})();
