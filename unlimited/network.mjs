export const routes = Object.freeze([
  "wss://dol8uzq3t49zd.cloudfront.net/",
  "wss://unlimitedsmp.dedyn.io/",
  "wss://unlimitedsmp.dedyn.io:25565/"
]);

// One explicit batch at a time. Share the cooldown between tabs when supported.
// The status clock starts at MOTD send, excluding DNS, TCP and TLS setup.
export function query(url, WebSocketImpl=WebSocket, clock=()=>performance.now()) {
  if (!routes.includes(url)) throw Error("Unknown server");
  return new Promise(resolve => {
    let socket, started, done=false;
    const finish = result => {
      if(done) return;
      done=true;
      clearTimeout(timer);
      resolve(result);
      try { socket?.close(); } catch {}
    };
    const timer=setTimeout(()=>finish({error:"Timed out"}),8000);
    try {
      socket=new WebSocketImpl(url);
      socket.onopen=()=>{
        if(done) return;
        started=clock();
        try {socket.send("Accept: MOTD");} catch {finish({error:"Send failed"});}
      };
      socket.onmessage=event=>{
        if(done || typeof event.data!=="string" || started===undefined) return;
        const ping=Math.round(clock()-started);
        try {
          const body=JSON.parse(event.data);
          const payload={data:body.data??body};
          if(!payload.data || !Array.isArray(payload.data.motd)) throw Error();
          finish({ping, online:Number.isSafeInteger(payload.data.online)?payload.data.online:null});
        } catch {finish({error:"Invalid reply"});}
      };
      socket.onclose=()=>finish({error:"No reply"});
      socket.onerror=()=>finish({error:"Unavailable"});
    } catch {finish({error:"Connection failed"});}
  });
}
export function statusBatch(read,write,probe=query,now=Date.now) {
  let active=false, last;
  return async function refresh() {
    if(active) return null;
    active=true;
    try {
      const time=now(), prior=[last,read()].filter(Boolean).sort((a,b)=>b.at-a.at)[0];
      if(prior && time-prior.at<31000) return prior.results??null;
      last={at:time};
      write(last);
      const results=await Promise.all(routes.map(url=>probe(url)));
      last={at:time,results};
      write(last);
      return results;
    } finally {active=false;}
  };
}

// The client must call refused() for a protocol rejection, kick, or other
// explicit server disconnect BEFORE releasing the socket. Transport errors
// alone never schedule a retry. The close event makes the final decision.
export class Session {
  constructor({connect,display,clock=()=>performance.now(),schedule=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id),random=Math.random}) {
    Object.assign(this,{connect,display,clock,schedule,cancel,random});
    this.generation=0;
  }
  stop() {
    ++this.generation;
    this.cancel(this.timer);
    this.timer=undefined;
    this.active=false;
  }
  start(index) {
    if(!Number.isInteger(index)||!routes[index]) throw Error("Unknown server");
    this.stop();
    this.attempt=0;
    this.fallback=false;
    this.open(index);
  }
  open(index) {
    const id=++this.generation;
    this.active=true;
    this.index=index;
    this.started=this.clock();
    this.inWorld=false;
    this.message=null;
    const current=()=>this.active && id===this.generation;
    this.connect(routes[index],{
      joined:()=>{if(current() && !this.inWorld && this.message===null){
        this.inWorld=true;
        this.started=this.clock();
        this.attempt=0;
      }},
      refused:message=>{
        if(!current())return;
        this.message=String(message);
        this.display({...this.detail(),state:"refused"});
      },
      closed:event=>{if(current())this.closed(event);}
    });
  }
  detail() {
    return {url:routes[this.index],durationMs:Math.max(0,this.clock()-this.started),
      phase:this.inWorld?"session":"connecting",message:this.message};
  }
  closed({code,reason="",timeout=false}) {
    this.active=false;
    const report={...this.detail(),code,reason};
    const lost=(timeout && code===1000) || code===1006 || code===1012 || code===1013;
    if(this.message!==null || reason || !lost) {
      this.display({...report,state:"stopped"});
      return;
    }
    if(!this.inWorld && !this.attempt) {
      if(!this.fallback && this.index+1<routes.length) {
        this.fallback=true;
        this.display({...report,state:"fallback"});
        this.open(this.index+1);
      } else this.display({...report,state:"retry"});
      return;
    }
    if(this.attempt>=5) {
      this.display({...report,state:"retry"});
      return;
    }
    const delay=[5000,10000,20000,30000,30000][this.attempt++]+Math.floor(this.random()*501);
    const id=this.generation;
    this.timer=this.schedule(()=>{if(this.generation===id)this.open(this.index);},delay);
    this.display({...report,state:"waiting",delay,attempt:this.attempt});
  }
}

// Apply before adding a message to either history or logging, including aliases.
export function canRecord(text) {
  return !/^\s*\/+(?:[\w.-]+:)?(?:l|login|log|reg|register|r|changepassword|changepass|cp|unregister|unreg|password|auth|2fa|email|pin|recover)(?:\s|$)/i.test(text);
}
