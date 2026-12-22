"use strict";

// Each frame owns one continuation. The first signal wins. Late channel
// messages and timer replies must never release the following frame.
function frameGate(page) {
  var next = 0, pending = null, channel = null, timer = null, failed = false;
  var last = -Infinity, active = 0;
  function finish(id) {
    var task = pending;
    if (!task || task.id !== id) return;
    pending = null;
    if (task.timeout !== null) page.clearTimeout(task.timeout);
    last = page.performance.now();
    task.resume();
  }
  function stopWorker() {
    if (timer) timer.terminate();
    timer = null;
  }
  function worker() {
    if (timer || failed) return timer;
    var url;
    try {
      var code = "var t; onmessage=function(e){clearTimeout(t);t=setTimeout(function(){postMessage(e.data)},50)}";
      url = page.URL.createObjectURL(new page.Blob([code], {type:"text/javascript"}));
      timer = new page.Worker(url);
      timer.onmessage = function(e) { finish(e.data); };
      timer.onerror = function() { failed = true; stopWorker(); };
    } catch (err) {
      failed = true;
      stopWorker();
    } finally {
      if (url) page.URL.revokeObjectURL(url);
    }
    return timer;
  }
  function wait(resume, hidden) {
    if (pending) {
      page.setTimeout(resume, hidden ? 50 : 0);
      return;
    }
    var id = ++next;
    var task = pending = {id:id, resume:resume, hidden:hidden, timeout:null};
    function timeout() { finish(id); }
    if (hidden) {
      task.timeout = page.setTimeout(timeout, 50);
      if (active && worker()) {
        try { timer.postMessage(id); } catch (err) { failed = true; stopWorker(); }
      }
      return;
    }
    if (timer) stopWorker();
    try {
      if (!channel) {
        channel = new page.MessageChannel();
        channel.port1.onmessage = function(e) { finish(e.data); };
      }
      channel.port2.postMessage(id);
    } catch (err) { task.timeout = page.setTimeout(timeout, 0); }
  }
  return {
    wait:wait,
    track:function(on) {
      active = Math.max(0, active + (on ? 1 : -1));
      if (!active) stopWorker();
    },
    signal:function() {
      if (!active || !pending) return;
      // Never render at packet rate in a hidden tab.
      if (pending.hidden && page.performance.now() - last < 50) return;
      var id = pending.id;
      // Leave the WebSocket callback before resuming TeaVM.
      page.queueMicrotask(function() { finish(id); });
    }
  };
}
module.exports = frameGate;
