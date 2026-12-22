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
   private @Nullable Runnable beforeTasks;

   public void setBeforeTasks(Runnable receive) {
      this.beforeTasks = receive;
   }

   public void receiveBeforeTasks(PacketListener current) {
      if (this.beforeTasks != null && this.packetListener == current && this.isConnected()) {
         this.beforeTasks.run();
      }
   }`],
  ["this.eaglerTransportPump = pump;", "this.beforeTasks = null;\n      this.eaglerTransportPump = pump;"],
  ["this.eaglerTransportPump = null;", "this.eaglerTransportPump = null; this.beforeTasks = null;",2]
]);
patch(sockets+"WebSocketPacketBridge", [
  ["this.connection.setEaglerTransport(this::pump, this::close, eaglerFrames ? this::drainOutbound : null);",
   `this.connection.setEaglerTransport(this::pump, this::close, eaglerFrames ? this::drainOutbound : null);
        if (eaglerFrames) this.connection.setBeforeTasks(this::receiveSmallBatch);`],
  ["public void pump() {",`private void receiveSmallBatch() {
        if (closed || socket.getState() != EnumEaglerConnectionState.CONNECTED) return;
        int pending = socket.availableFrames();
        // Drain a FIFO prefix even if more packets remain. Leave severe backlogs to the tick.
        if (pending > 0 && pending < 512) pump(true);
    }

    public void pump() {
        pump(false);
    }

    private void pump(boolean extra) {`],
  ["int frameLimit = WebSocketPumpPolicy.frameLimit(queuedAtStart);","int frameLimit = extra ? 16 : WebSocketPumpPolicy.frameLimit(queuedAtStart);"],
  ["long timeBudgetMillis = WebSocketPumpPolicy.timeBudgetMillis(queuedAtStart);","long timeBudgetMillis = extra ? 1L : WebSocketPumpPolicy.timeBudgetMillis(queuedAtStart);"],
  ["int frames = 0;", "int frames = 0;\n        int remainingBytes = 16384;"],
  ["++frames;", "++frames;\n            if (extra) remainingBytes -= frame.getLength();"],
  ["if (frames >= frameLimit) {", "if (frames >= frameLimit || (extra && remainingBytes <= 0)) {"],
  ["Math.max(64 * 1024, framedLength)", "Math.max(extra || queuedAtStart <= 16 ? 2048 : 64 * 1024, framedLength)"]
]);
patch("minecraft/client/Minecraft", [
  ['profiler.push("scheduledPacketProcessing");',`profiler.push("scheduledPacketProcessing");
            if (this.level != null && this.packetProcessor.queuedPacketCount() == 0) {
               ClientPacketListener play = this.getConnection();
               if (play != null) play.getConnection().receiveBeforeTasks(play);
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
