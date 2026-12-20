"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const script = fs.readFileSync(require.resolve("../scripts/brand-html.js"), "utf8").replaceAll("\r\n","\n");
const body = script.slice(script.indexOf('(function () {\n  var key = "stellarQuality"'), script.lastIndexOf("</script>"));
function setup(search, saved, navigator={}, storage={}) {
  const window={navigator};
  const location = {search, pathname:"/play/", hash:"#test",
    replace(url) {this.redirect=url;}, assign(url){this.next=url;}};
  const nodes = {};
  function getElementById(id) {
    return nodes[id] ??= {classList:{toggle(){}}, addEventListener(type, fn){this[type]=fn;}};
  }
  vm.runInNewContext(body, {window,location, URLSearchParams,
    localStorage:{getItem(key){return storage[key] ?? (key === "stellarQuality" ? saved : null);},setItem(k,v){storage[k]=v;}},
    document:{getElementById,addEventListener(){}}});
  return {location, window,reset:nodes["profile-reset"],summary:nodes["profile-info"], packs:nodes["pack-mode"],info:nodes["pack-info"],warning:nodes["quality-warning"], apply:nodes["stellar-apply"],profile:nodes["stellar-profile"],quality:nodes["stellar-quality-select"]};
}
test("profile changes wait for apply and preserve resolution and unrelated parameters",()=>{
  const {location,apply,profile,quality}=setup("?fullresolution=1&v=4");
  assert.equal(profile.value,"auto");
  assert.equal(quality.value,"fullresolution");
  profile.value="balanced"; profile.change();
  assert.equal(apply.disabled,false);
  assert.equal(location.next,undefined);
  apply.click();
  assert.equal(location.next,"/play/?v=4&profile=balanced&fullresolution=1#test");
});
test("balanced resolution and distance profiles are independent",()=>{
  const {location,apply,profile,quality}=setup("?balanced=1&profile=lite");
  assert.equal(profile.value,"lite");
  assert.equal(quality.value,"balanced");
  profile.value="extreme";profile.change();
  profile.value="lite";profile.change();
  assert.equal(apply.disabled,true);
  profile.value="auto";profile.change();apply.click();
  assert.equal(location.next,"/play/?balanced=1#test");
});
test("saved resolution loads directly and rejects unknown values",()=>{
  assert.equal(setup("?profile=balanced","lite").quality.value,"lite");
  assert.equal(setup("?profile=nope").profile.value,"auto");
});
test("Lite uses Fast by default, while Full and resolution are independent",()=>{
  const {location,apply,packs,info,quality,warning}=setup("?profile=lite");
  assert.match(info.textContent,/Fewer/);
  assert.equal(warning.hidden,true);
  packs.value="full";packs.change();
  assert.match(info.textContent,/Original/);
  quality.value="hd1080";quality.change();
  assert.equal(warning.hidden,false);
  apply.click();
  assert.equal(location.next,"/play/?profile=lite&packmode=full&hd1080=1#test");
});
test("recovery bypasses a saved resolution and native remains selectable",()=>{
  const {location,quality,apply,warning}=setup("?auto=1&packmode=fast","hd1080");
  assert.equal(location.redirect,undefined);
  assert.equal(quality.value,"auto");
  quality.value="fullresolution";quality.change();
  assert.equal(warning.hidden,false);
  apply.click();
  assert.equal(location.next,"/play/?packmode=fast&fullresolution=1#test");
});
test("the browser runtime matches the UI for pack settings",()=>{
  const patch=fs.readFileSync(require.resolve("../scripts/patch-pack-rendering.js"),"utf8");
  const fn=new Function("location", "URLSearchParams","window",patch.match(/script = "([^"]+)"/)[1]);
  for(const profile of ["","lite","compact","balanced","extreme","manual"]) {
    for(const pack of ["","fast","full","other"]) {
      const search="?profile="+profile+"&packmode="+pack;
      assert.equal(fn({search}, URLSearchParams,setup(search).window),setup(search).info.textContent.startsWith("Fewer"));
    }
  }
});
test("a simulated 4-core 4GB Chromebook can exceed the Auto limit",()=>{
  const source=fs.readFileSync(require.resolve("../scripts/patch-render-resolution.js"),"utf8");
  const ratio=vm.runInNewContext(source.slice(source.indexOf("const cappedRatio"),source.indexOf("function replaceOnce"))+"cappedRatio");
  const fn=new Function("win",ratio);
  const win={navigator:{deviceMemory:4,hardwareConcurrency:4},innerWidth:1280,innerHeight:720,
    devicePixelRatio:2,document:{getElementById(){return null;}}};
  for(const [name,w] of Object.entries({auto:640,ultralite:640,lite:960,balanced:1280,hd1080:1920,fullresolution:2560})){
    win.location={search:"?profile=lite&"+name+"=1"};
    assert.equal(fn(win)*1280,w);
  }
});

test("boot chooses matching runtime chunks and pixels with partial hardware hints",()=>{
  const ratioSource=fs.readFileSync(require.resolve("../scripts/patch-render-resolution.js"),"utf8");
  const ratio=new Function("win",vm.runInNewContext(ratioSource.slice(ratioSource.indexOf("const cappedRatio"),ratioSource.indexOf("function replaceOnce"))+"cappedRatio"));
  const distance=fs.readFileSync(require.resolve("../scripts/patch-distance.js"),"utf8");
  const chunks=new Function("window",distance.match(/script = "([^"]+)"/)[1]);
  for(const [cores,mem,name,width,count,fast] of [
    [4,4,"lite",960,2,true],[8,2,"lite",960,2,true],[4,8,"compact",1280,4,true],
    [8,4,"compact",1280,4,true],[8,8,"balanced",1600,6,false],
    [16,8,"extreme",2560,8,false],[undefined,undefined,"compact",1280,4,true],
    [4,undefined,"lite",960,2,true],[12,undefined,"balanced",1600,6,false]]){
    const {window,profile,summary}=setup("",null,{deviceMemory:mem,hardwareConcurrency:cores});
    assert.equal(profile.value,"auto");
    assert.equal(window.__gameDisplay26.profile,name);
    assert.equal(window.__gameDisplay26.fast,fast);
    assert.equal(chunks(window),count);
    assert.ok(summary.textContent.includes(count+" /"));
    Object.assign(window,{devicePixelRatio:2,innerWidth:1280,innerHeight:720,document:{getElementById(){return null}}});
    assert.equal(ratio(window)*1280,width);
  }
});
test("saved overrides survive a new visit, links take priority and reset restores Auto",()=>{
  const store={},open=search=>setup(search,null,{hardwareConcurrency:4,deviceMemory:4},store);
  let a=open("");
  a.profile.value="extreme";a.quality.value="hd900";a.packs.value="full";a.profile.change();
  assert.equal(a.warning.hidden,false);
  a.apply.click();
  let b=open("");
  assert.equal(b.window.__gameDisplay26.profile,"extreme");
  assert.equal(b.window.__gameDisplay26.resolution,"hd900");
  assert.equal(b.window.__gameDisplay26.fast,false);
  assert.equal(open("?profile=manual&balanced=1").window.__gameDisplay26.profile,"manual");
  b.reset.click();b.apply.click();
  assert.equal(open("").window.__gameDisplay26.profile,"lite");
  assert.equal(open("").window.__gameDisplay26.resolution,"lite");
  assert.equal(open("").window.__gameDisplay26.fast,true);
});
