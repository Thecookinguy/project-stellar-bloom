"use strict";
const fs = require("node:fs");
const root = process.argv[2];
const client = "game/src/main/java/net/minecraft/client/";
const renderer = client + "renderer/";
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
  ["if (boundingBox.hasNaN() || boundingBox.getSize() == 0.0) {", "if (bounds.hasNaN() || ((X - x) + (Y - y) + (Z - z)) / 3.0 == 0.0) {"],
  ["boundingBox = new AABB(entity.getX() - 2.0, entity.getY() - 2.0, entity.getZ() - 2.0, entity.getX() + 2.0, entity.getY() + 2.0, entity.getZ() + 2.0);",`x = entity.getX() - 2.0; y = entity.getY() - 2.0; z = entity.getZ() - 2.0;
         X = entity.getX() + 2.0; Y = entity.getY() + 2.0; Z = entity.getZ() + 2.0;`],
  ["if (culler.isVisible(boundingBox)) {","if (culler.visibleBounds(x, y, z, X, Y, Z)) {"],
  ["boundingBox.minmax(leasherBox)","new AABB(x, y, z, X, Y, Z).minmax(leasherBox)"]
]);
edit(renderer+"extract/LevelExtractor",[
  ["RenderRegionCache cache = new RenderRegionCache();","RenderRegionCache cache = null;"],
  ["this.levelRenderState\n                  .sectionUpdateRenderStates", "if (cache == null) cache = new RenderRegionCache();\n               this.levelRenderState\n                  .sectionUpdateRenderStates"],
  // Block entity bounds are exactly a unit cube padded by half a block.
  ["AABB renderBounds = AABB.unitCubeFromLowerCorner(Vec3.atLowerCornerOf(blockPos)).inflate(0.5);\n               if (!frustum.isVisible(renderBounds)) {",
   "double bx = blockPos.getX(), by = blockPos.getY(), bz = blockPos.getZ();\n               if (!frustum.visibleBounds(bx - 0.5, by - 0.5, bz - 0.5, bx + 1.5, by + 1.5, bz + 1.5)) {"],
  ["PoseStack poseStack = new PoseStack();", "PoseStack poseStack = null;\n      long visibilityTime = Util.getMillis();"],
  ["section.getVisibility(Util.getMillis())","section.getVisibility(visibilityTime)"],
  ["poseStack.pushPose();","if (poseStack == null) poseStack = new PoseStack();\n                  poseStack.pushPose();"]
]);
edit(renderer+"LevelRenderer",[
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

// Keep the X-fastest traversal used by betweenClosed, including for negative origins.
// A mutable cursor is local to the compile job, just like the original iterator.
edit(renderer+"chunk/SectionCompiler",[
  ["BlockPos maxPos = minPos.offset(15, 15, 15);", "BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();"],
  ["for (BlockPos pos : BlockPos.betweenClosed(minPos, maxPos)) {",`for (int cell = 0; cell < 4096; ++cell) {
         int localX = cell & 15, localY = (cell >>> 4) & 15, localZ = cell >>> 8;
         pos.set(minPos.getX() + localX, minPos.getY() + localY, minPos.getZ() + localZ);`],
  ...["X","Y","Z"].map(axis => ["SectionPos.sectionRelative(pos.get"+axis+"())","local"+axis])
]);
