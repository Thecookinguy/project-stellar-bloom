#!/usr/bin/env node
"use strict";

const fs = require("node:fs");

const [inputFile, runtimeFile] = process.argv.slice(2);
if (!inputFile || !runtimeFile) {
  throw new Error("Usage: node patch-render-resolution.js PlatformInput.java PlatformRuntime.java");
}

// Keep canvas creation and later resize calculations on the same scale.
// The CSS canvas remains full size; only its backing resolution is capped.
const cappedRatio = "var d=win.devicePixelRatio||1;var display=win.__gameDisplay26;" +
  "if(display&&display.resolution==='fullresolution')return d;if(!display&&/[?&]fullresolution(?:[=&]|$)/.test(win.location.search))return d;" +
  "var q=display?'?'+display.resolution+'=1':win.location.search;var plus=/[?&]hd900(?:[=&]|$)/.test(q);" +
  "var ultra=/[?&]ultralite(?:[=&]|$)/.test(q);" +
  "var lite=/[?&]lite(?:[=&]|$)/.test(q);" +
  "var balanced=/[?&]balanced(?:[=&]|$)/.test(q);" +
  "var hd=/[?&]hd1080(?:[=&]|$)/.test(q);" +
  "var mem=typeof win.navigator.deviceMemory==='number'?win.navigator.deviceMemory:0;" +
  "var cores=typeof win.navigator.hardwareConcurrency==='number'?win.navigator.hardwareConcurrency:0;" +
  "var smallcpu=cores>0&&cores<=4&&(win.innerWidth||0)<=1400&&(mem===0||mem<=8);" +
  "var mw=ultra?640:lite?960:balanced?1280:plus?1600:hd?1920:mem>0&&mem<=2||smallcpu?640:mem>0&&mem<=4?800:1920;" +
  "var mh=ultra?360:lite?540:balanced?720:plus?900:hd?1080:mem>0&&mem<=2||smallcpu?360:mem>0&&mem<=4?450:1080;" +
  "var p=win.document.getElementById('game_frame');" +
  "var w=(p&&p.clientWidth)||win.innerWidth||mw;" +
  "var h=(p&&p.clientHeight)||win.innerHeight||mh;" +
  "return Math.max(0.1,Math.min(d,mw/w,mh/h));";

function replaceOnce(file, oldText, newText) {
  const source = fs.readFileSync(file, "utf8");
  const start = source.indexOf(oldText);
  if (start < 0 || source.indexOf(oldText, start + oldText.length) >= 0) {
    throw new Error(`Expected one device pixel ratio definition in ${file}`);
  }
  fs.writeFileSync(file, source.slice(0, start) + newText + source.slice(start + oldText.length));
}

replaceOnce(inputFile,
  '@JSBody(params = { "win" }, script = "return (typeof win.devicePixelRatio === \\"number\\") ? win.devicePixelRatio : 1.0;")',
  `@JSBody(params = { "win" }, script = "${cappedRatio}")`);
replaceOnce(runtimeFile,
  '@JSBody(params = { "win" }, script = "return win.devicePixelRatio || 1.0;")',
  `@JSBody(params = { "win" }, script = "${cappedRatio}")`);

console.log("Adaptive browser canvas cap: 1920x1080, 800x450 on <=4 GiB, 640x360 on <=2 GiB or small 4-core devices");
