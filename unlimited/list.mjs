import {routes, Session, statusBatch} from "./network.mjs";
import {gameTransport} from "./transport.mjs";
const el=id=>document.getElementById(id);
const rows=routes.map((url,index)=>{
  const row=document.createElement("div");
  row.className="row";
  const details=document.createElement("div");
  details.className="details";
  const name=document.createElement("strong");
  name.textContent=["Main","Backup","Relay"][index];
  const address=document.createElement("small");
  address.textContent=url;
  const status=document.createElement("output");
  status.textContent="Checking…";
  const button=document.createElement("button");
  button.textContent="Join";
  button.hidden=true;
  details.append(name,address);
  row.append(details,status,button);
  el("list").append(row);
  return {status,button};
});
const key="stellar.smp.status.v1";
const batch=statusBatch(
  ()=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}},
  result=>{try{localStorage.setItem(key,JSON.stringify(result));}catch{}}
);
async function refresh(){
  el("refresh").disabled=true;
  try{
    const results=await (navigator.locks?navigator.locks.request(key,batch):batch());
    rows.forEach(({status},i)=>{
      const item=results?.[i];
      status.textContent=!item?"Check pending":item.error??(item.ping+" ms");
    });
    el("note").textContent="MOTD round trip · cached for 31 seconds";
  }finally{el("refresh").disabled=false;}
}
el("refresh").onclick=refresh;
refresh();

// Enable Join only once a game runtime has provided its lifecycle callbacks.
export function attachClient(client){
  const runtime=gameTransport(client);
  const previous=[];
  if(runtime.protocol!==340)throw Error("Requires Minecraft 1.12.2");
  const lock=value=>rows.forEach(row=>row.button.disabled=value);
  const session=new Session({
    connect(url,events){
      lock(true);
      el("cancel").textContent="Disconnect";
      el("cancel").hidden=false;
      el("retry").hidden=true;
      runtime.connect(url,events);
    },
    display(report){
      const out=el("report");
      out.hidden=false;
      const seconds=(report.durationMs/1000).toFixed(1);
      const lines=[report.url, (report.phase==="session"?"Session ":"Connection attempt ")+seconds+" s"];
      if(report.code!==undefined)lines.push("WebSocket "+report.code);
      if(report.message)lines.push(report.message);
      if(report.reason && report.reason!==report.message)lines.push(report.reason);
      if(report.state==="waiting")lines.push("Retry "+report.attempt+" of 5 in "+(report.delay/1000).toFixed(1)+" s");
      if(report.state==="retry")lines.push("Connection failed. Select Retry to try again.");
      if(report.state==="fallback")lines.push("Trying the next address once.");
      const text=lines.join("\n");
      if(report.code!==undefined){previous.unshift(text);previous.length=Math.min(previous.length,8);}
      out.textContent=(report.code===undefined?[text,...previous]:previous).join("\n\n");
      out.scrollTop=0;
      const finished=report.state==="retry"||report.state==="stopped";
      el("retry").hidden=report.state!=="retry";
      el("cancel").textContent="Stop retrying";
      el("cancel").hidden=finished;
      lock(!finished);
    }
  });
  rows.forEach(({button},index)=>{
    button.hidden=false;
    button.onclick=()=>{el("report").hidden=true;session.start(index);};
  });
  el("retry").onclick=()=>session.start(session.index);
  el("cancel").onclick=()=>{
    session.stop();
    runtime.disconnect();
    el("cancel").hidden=true;
    lock(false);
  };
  return session;
}
