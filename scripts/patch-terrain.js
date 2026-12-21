"use strict";
const fs = require("node:fs");
const [vao, mesh, gui, hud, keyboard] = process.argv.slice(2);
function patch(file, changes) {
  let s = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  for (const [from, to] of changes) {
    const m = typeof from === "string" ? from : s.match(from)?.[0];
    if (!m || s.indexOf(m) < 0 || s.indexOf(m) !== s.lastIndexOf(m)) throw Error(file + ": " + from);
    s = s.replace(m, () => to);
  }
  fs.writeFileSync(file, s);
}

// VAO entries cache the layout. Buffer offsets vary by section.
patch(vao, [
  ["public static final class Entry {", `private static final class Layout {
        final int slot, stride, divisor, channels, type, offset;
        final boolean integer, normalized;

        Layout(int slot, VertexFormat format, VertexFormatElement element) {
            this.slot = slot;
            stride = format.getVertexSize();
            divisor = format.getStepRate();
            offset = element.offset();
            int external = WebGL2Const.toGlExternalId(element.format());
            channels = WebGL2Const.glFormatChannelCount(external);
            type = WebGL2Const.toGlType(element.format());
            integer = WebGL2Const.isGlFormatInteger(external);
            normalized = WebGL2Const.isFormatNormalized(element.format());
        }
    }

    private final Map<VertexFormat[], Layout[]> layouts = new IdentityHashMap<>();

    public static final class Entry {
        Layout[] layout;`],
  [/int attributeIndex = 0;[^]*?\n\t\}\n\}/, `if (entry.lastVertexBindings != vertexBindings) {
            entry.layout = layouts.computeIfAbsent(vertexBindings, bindings -> {
                List<Layout> result = new ArrayList<>();
                for (int i = 0; i < bindings.length; i++) {
                    VertexFormat format = bindings[i];
                    if (format == null) continue;
                    for (VertexFormatElement e : format.getElements()) {
                        result.add(new Layout(i, format, e));
                    }
                }
                return result.toArray(new Layout[0]);
            });
        }
        int slot = -1;
        long start = 0L;
        for (int i = 0; i < entry.layout.length; i++) {
            Layout a = entry.layout[i];
            if (slot != a.slot) {
                slot = a.slot;
                GpuBufferSlice slice = vertexBuffers[slot];
                this.gl.bindBuffer(WebGL2Const.GL_ARRAY_BUFFER, ((WebGL2Buffer)slice.buffer()).handle());
                start = slice.offset() + (long)baseVertex * a.stride;
            }
            int pointer = (int)(start + a.offset);
            if (enable) this.gl.enableVertexAttribArray(i);
            if (a.integer) {
                this.gl.vertexAttribIPointer(i, a.channels, a.type, a.stride, pointer);
            } else {
                this.gl.vertexAttribPointer(i, a.channels, a.type, a.normalized, a.stride, pointer);
            }
            if (entry.attributeDivisors[i] != a.divisor) {
                this.gl.vertexAttribDivisor(i, a.divisor);
                entry.attributeDivisors[i] = a.divisor;
            }
        }
    }
}`]
]);

patch(mesh, [
  ["this.frameBudgetRemainingMs = MESH_FRAME_BUDGET_MS;", `// Leave loading, recovery and backlog catch-up alone. Limit bursts
         // when a visible frame has already exceeded 60 Hz.
         if (previousFrameMs > 16.67 && resultBacklog < 8) {
            this.frameBudgetRemainingMs = 2.0;
            this.frameSnapshotLimit = 1;
            this.frameInstallLimit = 2;
         } else {
            this.frameBudgetRemainingMs = MESH_FRAME_BUDGET_MS;
         }`]
]);

// Single-texture runs avoid a batch map. Mixed runs retain draw order.
patch(gui, [
  [/final Map<RenderPipeline, Map<GpuTextureView, GlyphRenderState>> batches = new IdentityHashMap<>\(\);\s*text.ensurePrepared\(\).visit\(new Font.GlyphVisitor\(\) \{/, `text.ensurePrepared().visit(new Font.GlyphVisitor() {
            private RenderPipeline firstPipeline;
            private GpuTextureView firstView;
            private GlyphRenderState firstBatch;
            private Map<RenderPipeline, Map<GpuTextureView, GlyphRenderState>> batches;`],
  ["TextureSetup textureSetup = GuiRenderer.this.glyphTextureSetups.computeIfAbsent(", `if (firstBatch != null && pipeline == firstPipeline && textureView == firstView) {
                  firstBatch.add(renderable);
                  return;
               }
               TextureSetup textureSetup = GuiRenderer.this.glyphTextureSetups.computeIfAbsent(`],
  ["Map<GpuTextureView, GlyphRenderState> byTexture = batches.computeIfAbsent", `if (firstBatch == null) {
                  firstPipeline = pipeline;
                  firstView = textureView;
                  firstBatch = new GlyphRenderState(pose, pipeline, textureSetup, scissor);
                  GuiRenderer.this.renderState.addGlyphToCurrentLayer(firstBatch);
                  firstBatch.add(renderable);
                  return;
               }
               if (batches == null) batches = new IdentityHashMap<>();
               Map<GpuTextureView, GlyphRenderState> byTexture = batches.computeIfAbsent`]
]);

patch(hud, [
  ["private int tickCount;", `private int tickCount;
   private boolean stellarMinimal;

   public void toggleStellarMinimal() {
      this.stellarMinimal = !this.stellarMinimal;
      this.setOverlayMessage(Component.literal(this.stellarMinimal ? "Minimal HUD" : "Full HUD"), false);
   }`],
  ["this.extractScoreboardSidebar(graphics, deltaTracker);", "if (!this.stellarMinimal) this.extractScoreboardSidebar(graphics, deltaTracker);"],
  ["this.extractChat(graphics, deltaTracker);", "if (!this.stellarMinimal) this.extractChat(graphics, deltaTracker);"]
]);
patch(keyboard, [
  ["if (action != 1\n            || screen instanceof KeyBindsScreen", `if (screen == null && this.minecraft.player != null && !debugModifierDown
               && event.key() == 72 && event.hasAltDown() && !event.hasControlDownWithQuirk() && action != 0) {
            if (action == 1) this.minecraft.gui.hud.toggleStellarMinimal();
            return;
         }

         if (action != 1
            || screen instanceof KeyBindsScreen`]
]);
console.log("Applied terrain, glyph and optional HUD optimizations");
