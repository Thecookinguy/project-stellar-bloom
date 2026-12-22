"use strict";
const fs = require("node:fs");
const root = process.argv[2] + "/game/src/main/java/net/";
const sockets = "lax1dude/eaglercraft/v1_8/socket/";
function patch(file, edits) {
  const path = root + file + ".java";
  let src = fs.readFileSync(path, "utf8").replaceAll("\r\n","\n");
  for(const [before, after, count=1] of edits) {
    if(src.split(before).length !== count+1) throw Error(file + ": " + before);
    src = src.replaceAll(before,()=>after);
  }
  fs.writeFileSync(path,src);
}
patch("minecraft/network/Connection", [
  ["private @Nullable Runnable eaglerTransportPump;",`private @Nullable Runnable eaglerTransportPump;
   private @Nullable Runnable betweenTicks;

   public void setBetweenTicks(Runnable receive) {
      this.betweenTicks = receive;
   }

   public void receiveBetweenTicks(PacketListener current) {
      if (this.betweenTicks != null && this.packetListener == current && this.isConnected()) {
         this.betweenTicks.run();
      }
   }`],
  ["this.eaglerTransportPump = pump;", "this.betweenTicks = null;\n      this.eaglerTransportPump = pump;"],
  ["this.eaglerTransportPump = null;", "this.eaglerTransportPump = null; this.betweenTicks = null;",2]
]);
patch(sockets+"WebSocketPacketBridge", [
  ["this.connection.setEaglerTransport(this::pump, this::close, eaglerFrames ? this::drainOutbound : null);",
   `this.connection.setEaglerTransport(this::pump, this::close, eaglerFrames ? this::drainOutbound : null);
        if (eaglerFrames) this.connection.setBetweenTicks(this::receiveSmallBatch);`],
  ["public void pump() {",`private void receiveSmallBatch() {
        if (closed || socket.getState() != EnumEaglerConnectionState.CONNECTED) return;
        int pending = socket.availableFrames();
        // Bulk chunk traffic keeps the normal tick budget and batching.
        if (pending > 0 && pending <= 8) pump(true);
    }

    public void pump() {
        pump(false);
    }

    private void pump(boolean extra) {`],
  ["int frameLimit = WebSocketPumpPolicy.frameLimit(queuedAtStart);","int frameLimit = extra ? 8 : WebSocketPumpPolicy.frameLimit(queuedAtStart);"],
  ["long timeBudgetMillis = WebSocketPumpPolicy.timeBudgetMillis(queuedAtStart);","long timeBudgetMillis = extra ? 1L : WebSocketPumpPolicy.timeBudgetMillis(queuedAtStart);"],
  ["Math.max(64 * 1024, framedLength)", "Math.max(extra ? 2048 : 64 * 1024, framedLength)"]
]);
patch("minecraft/client/Minecraft", [
  ['profiler.push("scheduledPacketProcessing");',`profiler.push("scheduledPacketProcessing");
            if (ticksToDo == 0 && this.level != null && this.packetProcessor.queuedPacketCount() == 0) {
               ClientPacketListener play = this.getConnection();
               if (play != null) play.getConnection().receiveBetweenTicks(play);
            }`]
]);
patch(sockets+"EaglerXStatusQuery",[
  ["if (attempts < MAX_ATTEMPTS &&",`if (!isUnlimitedRoute() && attempts < MAX_ATTEMPTS &&`],
  ["private void retryOrFail() {",`private boolean isUnlimitedRoute() {
        String endpoint = uri.endsWith("/") ? uri : uri + "/";
        return endpoint.equalsIgnoreCase("wss://dol8uzq3t49zd.cloudfront.net/")
            || endpoint.equalsIgnoreCase("wss://unlimitedsmp.dedyn.io/")
            || endpoint.equalsIgnoreCase("wss://unlimitedsmp.dedyn.io:25565/");
    }

    private void retryOrFail() {`]
]);
