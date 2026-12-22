const test = require("node:test");
const assert = require("node:assert/strict");
const gate = require("../scripts/frame-gate");
function fixture() {
  const messages=[], tasks=[], timers=new Map(), replies=[];
  let now=0, id=0, stopped=0;
  const page={
    performance:{now:()=>now},
    queueMicrotask:fn=>tasks.push(fn),
    setTimeout(fn){timers.set(++id,fn);return id;},
    clearTimeout(key){timers.delete(key);},
    MessageChannel:class {
      port1={};
      port2={postMessage:data=>messages.push(()=>this.port1.onmessage({data}))};
    },
    Blob, URL,
    Worker:class {
      postMessage(data){replies.push(()=>this.onmessage({data}));}
      terminate(){stopped++;}
    }
  };
  const g=gate(page);
  g.track(true);
  return {page,g,messages,tasks,timers,replies,time:t=>now=t,stopped:()=>stopped};
}
test("socket wins once and stale channel reply cannot resume next frame",()=>{
 const {g,tasks,messages}=fixture();
 let count=0;
 g.wait(()=>{count++;g.wait(()=>count++,false);},false);
 g.signal();g.signal();
 assert.equal(count,0);
 tasks.forEach(f=>f());
 messages.shift()();
 assert.equal(count,1);
 messages.shift()();
 assert.equal(count,2);
});
test("channel can win, disconnected sockets do not wake",()=>{
 const {g,tasks,messages}=fixture();
 let n=0;
 g.wait(()=>n++,false);g.signal();messages.shift()();
 g.track(false);g.wait(()=>n++,false);g.signal();tasks.forEach(f=>f());
 assert.equal(n,1);messages.shift()();assert.equal(n,2);
});
test("hidden timers race safely and rate limit bursts",()=>{
 const {g,tasks,timers,replies,time,stopped}=fixture();
 let n=0;
 g.wait(()=>n++,true);
 const late=[...timers.values()][0];
 replies.shift()();
 g.wait(()=>n++,true);late();g.signal();
 assert.equal(tasks.length,0);assert.equal(n,1);
 time(51);g.signal();tasks.shift()();replies.shift()();
 assert.equal(n,2);assert.equal(timers.size,0);
 g.track(false);assert.equal(stopped(),1);
});
test("no worker or channel available",()=>{
 const {g,page,timers}=fixture();
 delete page.Worker;delete page.MessageChannel;
 let n=0;
 for(const hidden of [true,false]){
   g.wait(()=>n++,hidden);[...timers.values()][0]();
 }
 assert.equal(n,2);
});
