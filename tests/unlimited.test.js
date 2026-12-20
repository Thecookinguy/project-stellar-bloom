const test=require("node:test"),assert=require("node:assert/strict");
const api=import("../unlimited/network.mjs");
async function fixture(){
  const {Session}=await api;
  const calls=[], reports=[], timers=[];
  let time=0;
  const session=new Session({
    connect:(url,events)=>calls.push({url,...events}),
    display:r=>reports.push(r),clock:()=>time,random:()=>0.4,
    schedule:(callback,ms)=>{timers.push({callback,ms});return timers.length;},
    cancel:()=>{}
  });
  return {calls,reports,timers,session,tick:ms=>time+=ms};
}
test("WSS routes, one pre-login fallback and explicit Retry",async()=>{
  const {routes}=await api;
  assert.deepEqual(routes,["wss://dol8uzq3t49zd.cloudfront.net/","wss://unlimitedsmp.dedyn.io/","wss://unlimitedsmp.dedyn.io:25565/"]);
  for(let i=0;i<3;i++){
    const {session,calls,reports,timers}=await fixture();
    session.start(i);
    calls[0].closed({code:1006});
    if(i<2)calls[1].closed({code:1006});
    assert.deepEqual(calls.map(c=>c.url),routes.slice(i,i+2));
    assert.equal(reports.at(-1).state,"retry");
    assert.equal(timers.length,0);
  }
});
test("server refusals survive abnormal socket closure and cancel retries",async()=>{
  for(const joined of [false,true]){
    const {session,calls,reports,timers,tick}=await fixture();
    session.start(0);
    if(joined)calls[0].joined();
    tick(912000);
    const text="Access refused\nTime left 12h\nAppeal https://example.org/appeal"+"!".repeat(2000);
    calls[0].refused(text);
    calls[0].closed({code:1006});
    assert.equal(reports.at(-1).message,text);
    assert.equal(reports.at(-1).durationMs,912000);
    assert.equal(calls.length,1);assert.equal(timers.length,0);
  }
});
test("no auto-retry for explicit close messages, normal closes or policy codes",async()=>{
  for(const event of [{code:1000},{code:1008},{code:4000},{code:1012,reason:"kicked"}]){
    const {session,calls,timers}=await fixture();session.start(0);calls[0].joined();
    calls[0].closed(event);assert.equal(timers.length,0);
  }
});
test("transport loss makes five delayed attempts on the same route",async()=>{
  const {session,calls,reports,timers}=await fixture();
  session.start(2);calls[0].joined();
  for(let i=0;i<=5;i++){
    calls[i].closed({code:1006});
    if(i<5)timers[i].callback();
  }
  assert.deepEqual(timers.map(t=>t.ms),[5200,10200,20200,30200,30200]);
  assert.equal(calls.length,6);assert.ok(calls.every(c=>c.url===calls[0].url));
  assert.equal(reports.at(-1).state,"retry");
});
test("manual stop and stale events cannot reconnect",async()=>{
  const {session,calls,timers}=await fixture();session.start(1);calls[0].joined();
  calls[0].closed({code:1006});session.stop();timers[0].callback();calls[0].closed({code:1006});
  assert.equal(calls.length,1);
});
test("MOTD timing, deduplication and cooldown",async()=>{
  const {query,routes,statusBatch}=await api;
  let time=5,saved,opens=0;
  class WS{
    constructor(){opens++;queueMicrotask(()=>this.onopen())}
    send(line){assert.equal(line,"Accept: MOTD");time+=63;this.onmessage({data:JSON.stringify({data:{motd:["Hi"],online:3}})})}
    close(){this.onclose()}
  }
  const batch=()=>statusBatch(()=>saved,r=>saved=r,u=>query(u,WS,()=>time),()=>time);
  const refresh=batch();
  const [a,b]=await Promise.all([refresh(),refresh()]);
  assert.equal(b,null);assert.equal(a[0].ping,63);assert.equal(opens,3);
  await batch()();assert.equal(opens,3);
  time+=32000;await refresh();assert.equal(opens,6);
});
test("sensitive command families excluded from recording",async()=>{
  const {canRecord}=await api;
  for(const text of [" /LoGIN ","/register","/AUTHME:login ","/reg ","/l ","/changepassword "])assert.equal(canRecord(text),false);
  assert.equal(canRecord("/server main"),true);
});
test("adapter waits for close and never retries a kick, even on an abnormal close", async()=>{
  const {gameTransport}=await import("../unlimited/transport.mjs");
  const {routes,Session}=await api;
  let socket, closed=0, connections=0;
  const history=[], reports=[];
  class Socket {
    constructor(url){assert.equal(url,routes[0]);socket=this;connections++;}
    close(){closed++;}
  }
  const adapter=gameTransport({protocol:340,history:t=>history.push(t),begin(opts){
    assert.equal(opts.passwordPrompt,false);
    assert.equal(opts.waitForPack,false);
    assert.equal(opts.allowRedirects,false);
    opts.joined();
    opts.recordChat("/register ");
    opts.recordChat("/login ");
    opts.recordChat("/server main");
    return {receive:text=>opts.kicked(text),release(){}};
  }},Socket);
  const s=new Session({connect:adapter.connect,display:r=>reports.push(r),schedule:()=>assert.fail("unexpected retry")});
  s.start(0);socket.onopen();
  const reason="Access refused\nTime left 1 day\nAppeal https://example.org/appeal";
  socket.onmessage({data:reason});
  assert.equal(closed,1);
  socket.onclose({code:1006,reason:""});
  assert.deepEqual(history,["/server main"]);
  assert.equal(connections,1);assert.equal(reports.at(-1).message,reason);
  assert.equal(reports.at(-1).code,1006);assert.equal(reports.at(-1).state,"stopped");
});
