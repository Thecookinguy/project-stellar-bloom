"use strict";
const fs = require("node:fs");
const root = process.argv[2];
const client = "game/src/main/java/net/minecraft/client/";
const renderer = client + "renderer/";
const web = "platform-teavm/src/main/java/net/lax1dude/eaglercraft/v1_8/internal/";
function edit(file, changes) {
  const path = root + "/" + file + ".java";
  let s = fs.readFileSync(path,"utf8").replaceAll("\r\n","\n");
  for (const [from,to] of changes) {
    if (s.split(from).length !== 2) throw Error(file + ": " + from);
    s = s.replace(from, () => to);
  }
  fs.writeFileSync(path,s);
}

// Preserve the exact half-block expansion without constructing temporary boxes.
// Keep the special fallback and the leash union on their original slow paths.
edit(renderer+"culling/Frustum",[
  ["public boolean isVisible(final AABB bb) {",`public boolean visibleBounds(double x, double y, double z, double X, double Y, double Z) {
      int result = this.cubeInFrustum(x, y, z, X, Y, Z);
      return result == -2 || result == -1;
   }

   public boolean isVisible(final AABB bb) {`]
]);
edit(renderer+"entity/EntityRenderer",[
  ["AABB boundingBox = this.getBoundingBoxForCulling(entity).inflate(0.5);",`AABB bounds = this.getBoundingBoxForCulling(entity);
      double x = bounds.minX - 0.5, y = bounds.minY - 0.5, z = bounds.minZ - 0.5;
      double X = bounds.maxX + 0.5, Y = bounds.maxY + 0.5, Z = bounds.maxZ + 0.5;`],
  ["if (boundingBox.hasNaN() || boundingBox.getSize() == 0.0) {", "if (bounds.hasNaN() || (X == x && Y == y && Z == z)) {"],
  ["boundingBox = new AABB(entity.getX() - 2.0, entity.getY() - 2.0, entity.getZ() - 2.0, entity.getX() + 2.0, entity.getY() + 2.0, entity.getZ() + 2.0);",`x = entity.getX() - 2.0; y = entity.getY() - 2.0; z = entity.getZ() - 2.0;
         X = entity.getX() + 2.0; Y = entity.getY() + 2.0; Z = entity.getZ() + 2.0;`],
  ["if (culler.isVisible(boundingBox)) {","if (culler.visibleBounds(x, y, z, X, Y, Z)) {"],
  ["boundingBox.minmax(leasherBox)","new AABB(x, y, z, X, Y, Z).minmax(leasherBox)"]
]);
edit(renderer+"extract/LevelExtractor",[
  ["RenderRegionCache cache = new RenderRegionCache();","RenderRegionCache cache = null;"],
  ["this.levelRenderState\n                  .sectionUpdateRenderStates", "if (cache == null) cache = new RenderRegionCache();\n               this.levelRenderState\n                  .sectionUpdateRenderStates"],
  ["PoseStack poseStack = new PoseStack();", "PoseStack poseStack = null;\n      long visibilityTime = Util.getMillis();"],
  ["section.getVisibility(Util.getMillis())","section.getVisibility(visibilityTime)"],
  ["poseStack.pushPose();","if (poseStack == null) poseStack = new PoseStack();\n                  poseStack.pushPose();"]
]);
edit(renderer+"LevelRenderer",[
  ["drawGroups.put(layer, new Int2ObjectOpenHashMap());","drawGroups.put(layer, new Int2ObjectOpenHashMap<>(2));"],
  ["int resortsLeftx = Math.max(this.visibleSections.size() / 8, 15);","int resortsLeftx = Math.min(this.visibleSections.size(), Math.max(this.visibleSections.size() / 8, 15));"],
  ["pointOfView.set(cameraPos, section.getSectionNode());",`if (!section.hasTranslucentGeometry() || section.transparencyResortingScheduled()) return;
      pointOfView.set(cameraPos, section.getSectionNode());`],
  ["(resortBecauseBlockPosChanged || pointOfViewChanged) && !section.transparencyResortingScheduled() && section.hasTranslucentGeometry()","resortBecauseBlockPosChanged || pointOfViewChanged"],
  ["getRenderSectionSlice(sectionMesh, layer);","getRenderSectionSlice(sectionMesh, layer, draw.hasCustomIndexBuffer());"]
]);
edit(renderer+"chunk/SectionRenderDispatcher",[
  ["SectionRenderDispatcher.SectionUberBuffers uberBuffers = this.chunkUberBuffers.get(layer);\n      TlsfAllocator.Allocation vertexSlice",`return this.getRenderSectionSlice(sectionMesh, layer, true);
   }

   public SectionRenderDispatcher.@Nullable RenderSectionBufferSlice getRenderSectionSlice(
         SectionMesh sectionMesh, ChunkSectionLayer layer, boolean customIndex) {
      SectionRenderDispatcher.SectionUberBuffers uberBuffers = this.chunkUberBuffers.get(layer);
      TlsfAllocator.Allocation vertexSlice`],
  ["indexSlice = uberBuffers.indexBuffer.getAllocation(sectionMesh);","indexSlice = customIndex ? uberBuffers.indexBuffer.getAllocation(sectionMesh) : null;"]
]);
edit(renderer+"chunk/ChunkSectionsToRender",[
  ["ChunkSectionLayer[] layers = group.layers();",""],
  ["RenderSystem.AutoStorageIndexBuffer autoIndices =",`ChunkSectionLayer[] layers = group.layers();
      boolean nonempty = false;
      for (ChunkSectionLayer layer : layers) {
         if (!this.drawGroupsPerLayer.get(layer).isEmpty()) { nonempty = true; break; }
      }
      if (!nonempty) return;
      RenderSystem.AutoStorageIndexBuffer autoIndices =`],
  ["renderPass.setPipeline(wireframe", "if (this.drawGroupsPerLayer.get(layer).isEmpty()) continue;\n            renderPass.setPipeline(wireframe"]
]);

// Only world text uses this path. Snapshot the actual styled characters once:
// a server may reuse a sequence while changing its contents. Never cache
// matrices, light, depth, visibility or obfuscated/random glyph choices.
const layout = `
   private static int worldFontGeneration;
   public static void invalidateWorldText() { ++worldFontGeneration; }
   private int seenGeneration = -1;
   private final WorldLine[] worldLines = new WorldLine[128];
   private WorldLine scratchLine = new WorldLine();

   private final class WorldLine implements FormattedCharSink {
      final int[] positions = new int[96], chars = new int[96];
      final Style[] styles = new Style[96];
      int count, hash, color, bg;
      float x, y;
      boolean shadow;
      PreparedTextBuilder prepared;

      public boolean accept(int pos, Style style, int code) {
         if (prepared != null) return prepared.accept(pos, style, code);
         if (count == chars.length || style.isObfuscated()) {
            build();
            return prepared.accept(pos, style, code);
         }
         positions[count] = pos;
         styles[count] = style;
         chars[count++] = code;
         hash = 31 * hash + code;
         return true;
      }
      void build() {
         prepared = new PreparedTextBuilder(x, y, color, bg, shadow, false);
         for (int i=0; i<count; ++i) prepared.accept(positions[i], styles[i], chars[i]);
      }
      boolean matches(WorldLine other) {
         if (other == null || hash != other.hash || count != other.count || color != other.color ||
             bg != other.bg || shadow != other.shadow || x != other.x || y != other.y) return false;
         for (int i=0; i<count; ++i) {
            if (chars[i] != other.chars[i] || positions[i] != other.positions[i] || styles[i] != other.styles[i]) return false;
         }
         return true;
      }
      void clear() {
         java.util.Arrays.fill(styles, 0, count, null);
         count = 0;
         prepared = null;
      }
   }

   public PreparedText prepareWorldText(FormattedCharSequence text, float x, float y, int color,
                                         boolean shadow, boolean includeEmpty, int bg) {
      if (includeEmpty || scratchLine == null) return prepareText(text, x, y, color, shadow, includeEmpty, bg);
      if (seenGeneration != worldFontGeneration) {
         java.util.Arrays.fill(worldLines, null);
         seenGeneration = worldFontGeneration;
      }
      WorldLine line = scratchLine;
      scratchLine = null;
      try {
         line.x = x; line.y = y; line.color = color; line.bg = bg; line.shadow = shadow;
         line.hash = (color * 31 + bg) * 31 + (shadow ? 1 : 0);
         text.accept(line);
         if (line.prepared != null) return line.prepared;
         int slot = (line.hash ^ (line.hash >>> 16)) & (worldLines.length - 1);
         WorldLine hit = worldLines[slot];
         if (line.matches(hit)) return hit.prepared;
         line.build();
         worldLines[slot] = line;
         line = hit == null ? new WorldLine() : hit;
         return worldLines[slot].prepared;
      } finally {
         line.clear();
         scratchLine = line;
      }
   }
`;
edit(client+"gui/Font", [["public class Font {","public class Font {"+layout]]);
edit(client+"gui/font/FontManager",[
   "private void apply(final FontManager.Preparation preparations, final ProfilerFiller profiler) {",
   "public void updateOptions(final Options options) {",
   "\n   public void close() {"
].map(s=>[s,s+"\n      Font.invalidateWorldText();"]));
for (const name of ["NameTagFeatureRenderer","TextFeatureRenderer"]) {
   const init = name+".GlyphRenderer glyphRenderer = new "+name+".GlyphRenderer();";
   const signature = "   @Override\n   protected void buildGroup(";
   const patch = [
      [init,""],
      [signature, "   private final GlyphRenderer glyphRenderer = new GlyphRenderer();\n\n"+signature],
      ["font.prepareText(","font.prepareWorldText("]
   ];
   if(name==="TextFeatureRenderer")patch[2]=["font.prepareText(\n","font.prepareWorldText(\n"];
   edit(renderer+"feature/"+name,patch);
}
// Reject the first-person camera before dispatching to a model renderer.
edit(renderer+"extract/LevelExtractor",[
  ["if (this.isEntityVisible(entity, frustum, camX, camY, camZ)\n            && (entity != camera.entity()", "if ((entity != camera.entity()"],
  ["&& (!(entity instanceof LocalPlayer) || camera.entity() == entity)) {", "&& (!(entity instanceof LocalPlayer) || camera.entity() == entity)\n            && this.isEntityVisible(entity, frustum, camX, camY, camZ)) {"]
]);
