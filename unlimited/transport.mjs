import {routes,canRecord} from "./network.mjs";

// Bridge for the editable 1.12.2 game. Only this adapter opens game sockets.
// Feed protocol events synchronously, before a following close event can run.
export function gameTransport(client, Socket=WebSocket) {
  if(client.protocol!==340) throw Error("A 1.12.2 client is required");
  let current;
  function disconnect() {
    const old=current;
    current=null;
    if(old) {
      clearTimeout(old.deadline);
      old.socket.close();
      old.game?.release();
    }
  }
  function connect(url,events) {
    if(!routes.includes(url))throw Error("Unknown server");
    disconnect();
    let socket;
    try { socket=new Socket(url); }
    catch { events.closed({code:1006,reason:""});return; }
    const link=current={socket};
    socket.binaryType="arraybuffer";
    let timedOut=false, refused=false;
    const terminal=message=>{
      if(current!==link || refused)return;
      refused=true;
      clearTimeout(link.deadline);
      events.refused(message);
      socket.close();
    };
    link.deadline=setTimeout(()=>{
      if(current===link && !refused){timedOut=true;socket.close();}
    },25000);
    socket.onopen=()=>{
      if(current!==link || timedOut)return;
      try {
        link.game=client.begin({
          url,protocol:340,allowRedirects:false,passwordPrompt:false,waitForPack:false,
          automaticStatus:false,rememberCredentials:false,
          send:bytes=>{
            if(current===link && !refused && !timedOut && socket.readyState===1)socket.send(bytes);
          },
          joined:()=>{
            if(current!==link || refused || timedOut)return;
            clearTimeout(link.deadline);
            events.joined();
          },
          refused:terminal,kicked:terminal,
          recordChat:text=>{
            if(current===link && canRecord(text))client.history(text);
          }
        });
      } catch {terminal("Client failed to start the protocol.");}
    };
    socket.onmessage=event=>{
      if(current!==link || refused)return;
      try {link.game.receive(event.data);}
      catch {terminal("The server sent an unsupported packet.");}
    };
    socket.onclose=event=>{
      if(current!==link)return;
      clearTimeout(link.deadline);
      current=null;
      try { link.game?.release(); }
      finally {
        events.closed({code:event.code,reason:event.reason,timeout:timedOut});
      }
    };
    // No onerror reconnect. The browser dispatches close after a network error.
  }
  return {protocol:340,connect,disconnect};
}
