"use strict";
const fs = require("node:fs");
const gate = require("./frame-gate.js");
const base = "/src/main/java/net/lax1dude/eaglercraft/v1_8/";
function edit(module, name, pairs) {
  const file = process.argv[2]+"/"+module+base+name+".java";
  let text = fs.readFileSync(file,"utf8").replaceAll("\r","");
  for (const [a,b] of pairs) {
    if (text.split(a).length !== 2) throw Error(name+" marker missing or repeated: "+a);
    text = text.replace(a,()=>b);
  }
  fs.writeFileSync(file,text);
}
const setup = "if(!window.__gameFrameGate)window.__gameFrameGate=("+gate.toString()+")(window);";
edit("platform","internal/IWebSocketClient",[
  ["void close();","default void trackGameFrames(boolean enabled) {}\n\n    void close();"]
]);
edit("game","socket/WebSocketPacketBridge",[
  ["if (eaglerFrames) this.connection.setBeforeTasks(this::receiveSmallBatch);",
   "if (eaglerFrames) { this.connection.setBeforeTasks(this::receiveSmallBatch); this.socket.trackGameFrames(true); }"],
  ["closed = true;","closed = true;\n        if (eaglerFrames) socket.trackGameFrames(false);"]
]);
edit("platform-teavm","internal/teavm/TeaVMWebSocketClient",[
  ["private boolean closeStarted;",`private boolean closeStarted;
    private boolean gameFrames;

    @Override
    public void trackGameFrames(boolean enabled) {
        if (enabled == gameFrames) return;
        gameFrames = enabled;
        track(enabled);
    }

    @JSBody(params={"enabled"}, script=${JSON.stringify(setup+"window.__gameFrameGate.track(enabled);")})
    private static native void track(boolean enabled);

    @JSBody(script="window.__gameFrameGate.signal();")
    private static native void notifyFrame();`],
  ["addRecievedFrame(new TeaVMWebSocketFrame(evt.getData()));",`addRecievedFrame(new TeaVMWebSocketFrame(evt.getData()));
                if (gameFrames && availableFrames() == 1) notifyFrame();`],
  ["closeCode = evt.getCode();","trackGameFrames(false);\n                closeCode = evt.getCode();"]
]);
edit("platform-teavm","internal/PlatformInput",[
  ["PlatformRuntime.sleep(50);","waitForFrame(true);"],
  ["private static void paceFrameLimit(int fpsLimit, boolean alreadyYielded) {",`@JSFunctor
    private interface ResumeFrame extends JSObject { void run(); }

    @JSBody(params={"resume","hidden"}, script=${JSON.stringify(setup+"window.__gameFrameGate.wait(resume,hidden);")})
    private static native void scheduleFrame(ResumeFrame resume, boolean hidden);

    @Async
    private static native void waitForFrame(boolean hidden);

    private static void waitForFrame(boolean hidden, AsyncCallback<Void> callback) {
        scheduleFrame(() -> callback.complete(null), hidden);
    }

    private static void paceFrameLimit(int fpsLimit, boolean alreadyYielded) {`],
  ["if(!BrowserFramePacing.isLimited(fpsLimit)) {\n\t\t\tsyncTimer = 0.0;\n\t\t\tif(!alreadyYielded) {\n\t\t\t\tPlatformRuntime.swapDelayTeaVM();",
   "if(!BrowserFramePacing.isLimited(fpsLimit)) {\n            syncTimer = 0.0;\n            if(!alreadyYielded) {\n                waitForFrame(false);"]
]);
