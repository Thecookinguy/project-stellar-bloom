#!/usr/bin/env node
"use strict";

const fs = require("node:fs");

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/brand-html.js INPUT_HTML");
  process.exit(2);
}

let html = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
function replaceOnce(before, after) {
  const first = html.indexOf(before);
  if (first < 0 || html.indexOf(before, first + before.length) >= 0) {
    throw new Error(`Expected exactly one branding marker: ${before.slice(0, 80)}`);
  }
  html = html.slice(0, first) + after + html.slice(first + before.length);
}

const mark = fs.readFileSync(require("node:path").join(__dirname, "../assets/stellar-mark.png")).toString("base64");
html = html.replace(/(<link rel="icon" type="image\/png" href="data:image\/png;base64,)[^"]+/, "$1" + mark);
replaceOnce(
  "<title>Eaglercraft 26.2 u1</title>",
  '<title>Project Stellar Bloom · 26.2</title>\n\t<meta name="theme-color" content="#17102c" />\n\t<meta name="description" content="Project Stellar Bloom: a 26.2 browser client for Chromebooks." />'
);
replaceOnce("Eaglercraft could not continue.", "Project Stellar Bloom could not continue.");
replaceOnce('alt="EaglercraftX Wasm-GC"', 'alt="Project Stellar Bloom"');
replaceOnce("Loading Eaglercraft 26.2 runtime…", "Loading Project Stellar Bloom 26.2…");
replaceOnce("Eaglercraft requires landscape mode on phones.", "Project Stellar Bloom works best in landscape mode.");
replaceOnce(
  '<div id="mojang_stage"',
  '<div id="stellar-boot"><img width="52" height="52" alt="" src="data:image/png;base64,' + mark + '"><div class="wordmark">STELLAR BLOOM</div><div class="boot-rule"></div></div>\n\t\t\t\t<div id="mojang_stage"'
);
const bootImage = /<img id="boot_image"[^>]*\/>/g;
if ((html.match(bootImage) || []).length !== 1) throw new Error("Expected one boot image");
html = html.replace(bootImage, "");
replaceOnce(
  'window.eaglercraftXOpts = {\n\t\t\tcontainer: "game_frame",',
  'window.eaglercraftXOpts = {\n\t\t\tservers: [\n\t\t\t\t{ name: "UnlimitedSMP (WSS)", addr: "wss://dol8uzq3t49zd.cloudfront.net/" },\n\t\t\t\t{ name: "UnlimitedSMP (Backup)", addr: "wss://unlimitedsmp.dedyn.io/" },\n\t\t\t\t{ name: "UnlimitedSMP (Relay)", addr: "wss://unlimitedsmp.dedyn.io:25565/" }\n\t\t\t],\n\t\t\tcontainer: "game_frame",'
);

replaceOnce('</body>', `
<style>
  #loading_screen:not(.minecraft-stage) { background:#11171c !important;color:#f4efff; }
  #loading_screen:not(.minecraft-stage) #boot_status { color:#b9a8cf; }
  #loading_screen.minecraft-stage #stellar-boot { display:none; }
  #stellar-boot { text-align:center;font-family:system-ui,sans-serif; }
  #stellar-boot img { display:block;margin:0 auto 18px; }
  #stellar-boot .wordmark { font-size:clamp(25px,5vw,46px);font-weight:800;letter-spacing:.12em; }
  #stellar-boot .boot-rule { width:90px;height:2px;margin:26px auto 0;background:#b58bff; }
  #stellar-quality { position:fixed;right:6px;top:4px;z-index:2147483647;color:#fff;font:13px system-ui,sans-serif; }
  /* Embedded browsers sometimes never grant pointer lock. */
  body.stellar-ready #stellar-quality:not([open]):not(:hover):not(:focus-within) { opacity:0;transition:opacity .18s ease 5s; }
  #stellar-quality.playing { display:none; }
  #stellar-quality summary { cursor:pointer;list-style:none;padding:2px 8px;border-radius:8px;background:#151c22ed;border:1px solid #46535f; }
  #stellar-quality summary { width:fit-content;margin-left:auto;line-height:15px; }
  #stellar-quality button { display:block;margin-top:10px;padding:7px 10px;border-radius:6px;background:#222d37;border:1px solid #46535f;color:#d5dbff;cursor:pointer; }
  #stellar-quality small { display:block;margin-top:6px;color:#b5bfd1; }
  #stellar-quality :is(button,summary,select):is(:hover,:focus-visible) { border-color:#9986ff;background:#344354; }
  #stellar-quality summary::-webkit-details-marker { display:none; }
  #stellar-quality .panel { margin-top:5px;padding:12px;border-radius:8px;background:#151c22fa;border:1px solid #46535f;box-shadow:0 4px 20px #0009;max-height:calc(100dvh - 68px);overflow:auto; }
  #stellar-quality label {display:block;color:#e0d4ff;font-weight:600;}
  #stellar-quality label + select {width:100%;}
  #stellar-quality small[hidden] {display:none;}
  #stellar-quality .panel {width:min(264px,calc(100vw - 42px));}
  #stellar-quality :is(select,small) + label {margin-top:12px;}
  #stellar-quality #stellar-apply {width:100%;background:#58449f;color:white;border-color:#9986ff;}
  #stellar-quality #stellar-apply:disabled {display:none;}
  #stellar-quality select { display:block;margin-top:6px;min-width:150px;padding:5px;color:#fff;background:#222d37;border:1px solid #46535f;border-radius:5px; }
  #stellar-stats {position:fixed;left:4px;top:26px;pointer-events:none;z-index:2147483646;background:#11171ced;color:#d5dbff;padding:4px 6px;font:11px/1.35 monospace;border-left:2px solid #9986ff;white-space:pre;}
  .panel #stellar-stats {position:static;display:block;margin-top:6px;}
  .panel #stellar-stats[hidden] {display:none;}
</style>
<output id="stellar-stats" hidden aria-live="off"></output>
<details id="stellar-quality">
  <summary>Display</summary>
  <div class="panel">
    <label for="stellar-profile">Stellar profile</label>
    <select id="stellar-profile">
      <option value="auto">Auto</option>
      <option value="lite">Ultra Lite · 2 / 2</option>
      <option value="compact">Lite · 4 / 3</option>
      <option value="balanced">Balanced · 6 / 4</option>
      <option value="extreme">Performance · 8 / 6</option>
      <option value="manual">In-game distances</option>
    </select>
    <small id="profile-info" role="status"></small>
    <label for="stellar-quality-select">Resolution</label>
    <select id="stellar-quality-select">
      <option value="auto">Auto</option>
      <option value="ultralite">640×360</option>
      <option value="lite">960×540</option>
      <option value="balanced">1280×720</option>
      <option value="hd900">1600×900</option>
      <option value="hd1080">Full HD · 1920×1080</option>
      <option value="fullresolution">Native resolution</option>
    </select>
    <small id="quality-warning" role="status" hidden>Higher resolutions can lower FPS or cause a crash.</small>
    <label for="pack-mode">Models and textures</label>
    <select id="pack-mode">
      <option value="">Follow profile</option>
      <option value="fast">Fast</option>
      <option value="full">Full detail</option>
    </select>
    <small id="pack-info"></small>
    <button type="button" id="stellar-apply" disabled>Apply and reload</button>
    <button type="button" id="profile-reset">Reset to Auto</button>
    <small>Alt+H · Minimal HUD</small>
    <button type="button" id="stellar-meter" aria-pressed="false">Show terrain stats</button>
    <button type="button" id="stellar-hide-overlay">Hide panel · Ctrl+Shift+H</button>
  </div>
</details>
<script>
(function () {
  var key = "stellarQuality";
  // Stable URL codes preserve 26.2 bookmarks. No hardware data is stored.
  var presets = {
    lite: ["Ultra Lite", "2 / 2", "lite", true],
    compact: ["Lite", "4 / 3", "balanced", true],
    balanced: ["Balanced", "6 / 4", "hd900", false],
    extreme: ["Performance", "8 / 6", "fullresolution", false]
  };
  var labels = {ultralite:"360p", lite:"540p", balanced:"720p", hd900:"900p", hd1080:"1080p", fullresolution:"Native"};
  var modes = Object.keys(labels);
  var nav = window.navigator || {};
  var mem = Number(nav.deviceMemory) || 0;
  var cores = Number(nav.hardwareConcurrency) || 0;
  var detected = (mem && mem <= 2) || (cores && cores <= 4 && (!mem || mem <= 4)) ? "lite"
      : (mem && mem <= 4) || cores <= 6 ? "compact"
      : cores >= 12 && mem >= 8 ? "extreme" : "balanced";
  var params = new URLSearchParams(location.search);
  var reset = params.has("auto");
  if (reset) {
    try {
      localStorage.setItem(key,"auto");
      localStorage.setItem(key+"Profile","auto");
      localStorage.setItem(key+"Pack","");
    } catch (e) {}
  }
  function choice(param, storage, valid, fallback) {
    var value = param;
    try {
      if (value === null && !reset) value = localStorage.getItem(storage);
    } catch (e) {}
    return valid.indexOf(value) >= 0 ? value : fallback;
  }
  var active = choice(params.get("profile"),key+"Profile",Object.keys(presets).concat(["manual"]),"auto");
  var packMode = choice(params.get("packmode"),key+"Pack",["full","fast"],"");
  var mode = choice(modes.find(function (name) {return params.has(name);}) || null,key,modes,"auto");
  function resolve(value, quality, detail) {
    var code = value === "auto" ? detected : value;
    var preset = presets[code] || presets[detected];
    return {profile:code, resolution:quality === "auto" ? preset[2] : quality,
      fast:detail === "fast" || (!detail && code !== "manual" && preset[3])};
  }
  window.__gameDisplay26 = resolve(active,mode,packMode);
  var select = document.getElementById("stellar-quality-select");
  var overlay = document.getElementById("stellar-quality");
  function startAutoHide() {
    document.body.classList.add("stellar-ready");
  }
  document.addEventListener("pointerdown", startAutoHide, {capture:true, once:true});
  document.addEventListener("keydown", startAutoHide, {capture:true, once:true});
  function syncPointerLock() {
    var playing = !!(document.pointerLockElement || document.mozPointerLockElement);
    overlay.classList.toggle("playing", playing);
    if (playing) overlay.open = false;
  }
  document.addEventListener("pointerlockchange", syncPointerLock);
  document.addEventListener("mozpointerlockchange", syncPointerLock);
  syncPointerLock();
  function setOverlayHidden(hidden) {
    overlay.hidden = hidden;
    overlay.open = false;
    try { localStorage.setItem("stellarOverlayHidden", hidden ? "1" : "0"); } catch (e) {}
  }
  try { overlay.hidden = localStorage.getItem("stellarOverlayHidden") === "1"; } catch (e) {}
  document.getElementById("stellar-hide-overlay").addEventListener("click", function () {
    setOverlayHidden(true);
  });
  document.addEventListener("keydown", function (event) {
    if (event.ctrlKey && event.shiftKey && event.code === "KeyH" && !event.repeat) {
      event.preventDefault();
      setOverlayHidden(!overlay.hidden);
    }
  }, true);
  var meter = document.getElementById("stellar-meter");
  var stats = document.getElementById("stellar-stats");
  var timer;
  var panel = meter.parentNode;
  function updateStats() {
    if (document.hidden) return;
    var pool = window.__meshWorkerPool;
    var target = pool && pool.ready > 0 ? document.body : panel;
    if (stats.parentNode !== target) target.appendChild(stats);
    var ms = pool && pool.frameP95Ms;
    var label = pool ? "Workers " + pool.ready + "  ·  Queue " + pool.queuedSections +
        "  ·  Busy " + pool.inFlight +
        (ms > 0 ? "\\nFrame time P95  " + ms.toFixed(1) + " ms" : "") :
        "Waiting for terrain";
    if (stats.textContent !== label) stats.textContent = label;
  }
  meter.addEventListener("click", function () {
    stats.hidden = !stats.hidden;
    meter.setAttribute("aria-pressed", String(!stats.hidden));
    meter.textContent = stats.hidden ? "Show terrain stats" : "Hide terrain stats";
    if (stats.hidden) clearInterval(timer);
    else { updateStats(); timer = setInterval(updateStats, 1000); }
  });
  var profile = document.getElementById("stellar-profile");
  var apply = document.getElementById("stellar-apply");
  var packs = document.getElementById("pack-mode");
  var summary = document.getElementById("profile-info");
  var defaults = document.getElementById("profile-reset");
  packs.value = packMode;
  profile.value = active;
  select.value = mode;
  function checkChanges() {
    var display = resolve(profile.value,select.value,packs.value);
    var preset = presets[display.profile];
    var fast = display.fast;
    summary.textContent = (preset ? preset[0] + " · " + preset[1] + " chunks" : "In-game distances") +
      " · " + labels[display.resolution] + (fast ? " · Fast" : " · Full");
    defaults.disabled = profile.value === "auto" && select.value === "auto" && !packs.value;

    document.getElementById("pack-info").textContent = fast
      ? "Fewer distant item copies. No blending between texture frames."
      : "Original item stacks and texture animations.";
    document.getElementById("quality-warning").hidden = modes.indexOf(display.resolution) <= modes.indexOf(presets[detected][2]);
    apply.disabled = profile.value === active && select.value === mode && packs.value === packMode;
  }
  checkChanges();
  packs.addEventListener("change", checkChanges);
  select.addEventListener("change", checkChanges);
  profile.addEventListener("change", checkChanges);
  defaults.addEventListener("click", function () {
    profile.value = "auto"; select.value = "auto"; packs.value = "";
    checkChanges();
  });
  apply.addEventListener("click", function () {
    if (profile.value !== "auto") params.set("profile", profile.value);
    else params.delete("profile");
    if (packs.value) params.set("packmode", packs.value);
    else params.delete("packmode");
    params.delete("auto");
    var next = select.value;
    try {
      localStorage.setItem(key, next);
      localStorage.setItem(key+"Profile", profile.value);
      localStorage.setItem(key+"Pack", packs.value);
    } catch (e) { params.set("auto","1"); }
    modes.forEach(function (name) { params.delete(name); });
    if (next !== "auto") params.set(next, "1");
    location.assign(location.pathname + (params.toString() ? "?" + params.toString() : "") + location.hash);
  });
})();
</script>
</body>`);

fs.writeFileSync(file, html);
console.log(`Branded ${file}`);
