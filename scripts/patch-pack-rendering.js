"use strict";
// Applied to the pinned 26.2 sources after the distance patch.
const fs = require("node:fs");
const root = process.argv[2];
const client = "game/src/main/java/net/minecraft/client/renderer/";
function edit(file, changes) {
  const path = root + "/" + file + ".java";
  let code = fs.readFileSync(path,"utf8").replaceAll("\r\n","\n");
  for (const [from,to] of changes) {
    if (code.split(from).length !== 2) throw Error(file + ": " + from);
    code = code.replace(from, () => to);
  }
  fs.writeFileSync(path,code);
}
const flag = "net.lax1dude.eaglercraft.v1_8.minecraft.EaglerHosted.fastPackRendering";
edit("game/src/main/java/net/lax1dude/eaglercraft/v1_8/minecraft/EaglerHosted", [
  ["public class EaglerHosted {","public class EaglerHosted {\n   public static boolean fastPackRendering;"]
]);
edit("platform-teavm/src/main/java/net/lax1dude/eaglercraft/v1_8/internal/teavm/ClientMain", [
  ["private static native boolean getPerfDebugFlag();",`private static native boolean getPerfDebugFlag();

   @JSBody(params = {}, script = "if(typeof window!=='undefined'&&window.__gameDisplay26)return window.__gameDisplay26.fast;var p=new URLSearchParams(location.search),m=p.get('packmode');return m==='fast'||(m!=='full'&&(p.get('profile')==='lite'||p.get('profile')==='compact'));")
   private static native boolean fastPackRendering();`],
  ["net.lax1dude.eaglercraft.v1_8.minecraft.EaglerClientPerf.setEnabled(getPerfDebugFlag());",
   `net.lax1dude.eaglercraft.v1_8.minecraft.EaglerClientPerf.setEnabled(getPerfDebugFlag());
            ${flag} = fastPackRendering();`]
]);
// The baked model owns its bounds, so switching resource packs discards the cache.
// Only a single cuboid in GROUND context has a fixed transform here.
edit(client+"item/CuboidItemModelWrapper", [
  ["private final QuadCollection quads;",`private final QuadCollection quads;
   net.minecraft.world.phys.@Nullable AABB groundBounds;`],
  ["layer.prepareQuadList().addAll(this.quads.getAll());","layer.useBakedGeometry(this, this.quads.getAll());"]
]);
edit(client+"item/ItemStackRenderState", [
  ["AABB.Builder collector = new AABB.Builder();",`CuboidItemModelWrapper fixed = this.activeLayerCount == 1 && this.displayContext == ItemDisplayContext.GROUND
            ? this.layers[0].bakedOwner : null;
      if (fixed != null && fixed.groundBounds != null) return this.cachedModelBoundingBox = fixed.groundBounds;
      AABB.Builder collector = new AABB.Builder();`],
  ["this.cachedModelBoundingBox = aabb;", "if (fixed != null) fixed.groundBounds = aabb;\n      this.cachedModelBoundingBox = aabb;"],
  ["private final List<BakedQuad> quads = new ArrayList<>();",`private final List<BakedQuad> quads = new ArrayList<>();
      private @Nullable CuboidItemModelWrapper bakedOwner;
      private @Nullable List<BakedQuad> bakedQuads;
      void useBakedGeometry(CuboidItemModelWrapper model, List<BakedQuad> geometry) {
         this.bakedOwner = model;
         this.bakedQuads = geometry;
      }`],
  ["this.quads.clear();","this.bakedOwner = null;\n         this.bakedQuads = null;\n         this.quads.clear();"],
  ["return this.quads;",`if (this.bakedQuads != null) {
            this.quads.addAll(this.bakedQuads);
            this.bakedQuads = null;
            this.bakedOwner = null;
         }
         return this.quads;`],
  ["tints, this.quads, this.foilType","tints, this.bakedQuads != null ? this.bakedQuads : this.quads, this.foilType"]
]);
// Keep at least one visible copy of every dropped stack and leave other entities alone.
edit(client+"entity/ItemEntityRenderer",[
  ["state.extractItemGroupRenderState(entity, entity.getItem(), this.itemModelResolver);",`state.extractItemGroupRenderState(entity, entity.getItem(), this.itemModelResolver);
      if (${flag} && state.count > 1) {
         if (state.distanceToCameraSq > 24.0 * 24.0) state.count = 1;
         else if (state.distanceToCameraSq > 12.0 * 12.0) state.count = Math.min(2, state.count);
      }`]
]);
// Preserve every animation frame and its duration. Fast mode omits intermediate blends.
edit(client+"texture/SpriteContents",[
  ["frameRowSize, metadata.interpolatedFrames());",`frameRowSize, !${flag} && metadata.interpolatedFrames());`]
]);
// Collect dirty sprites once per tick, preserving atlas order across mip levels.
edit(client+"texture/TextureAtlas",[
  ["private List<SpriteContents.AnimationState> animatedTexturesStates = List.of();",`private List<SpriteContents.AnimationState> animatedTexturesStates = List.of();
   private SpriteContents.AnimationState[] pendingSprites = new SpriteContents.AnimationState[0];`],
  ["this.animatedTexturesStates = animationStates.build();",`this.animatedTexturesStates = animationStates.build();
         this.pendingSprites = new SpriteContents.AnimationState[this.animatedTexturesStates.size()];`],
  ["if (this.animatedTexturesStates.stream().anyMatch(SpriteContents.AnimationState::needsToDraw)) {",`int count = 0;
      for (int i = 0; i < this.animatedTexturesStates.size(); ++i) {
         SpriteContents.AnimationState state = this.animatedTexturesStates.get(i);
         if (state.needsToDraw()) this.pendingSprites[count++] = state;
      }
      if (count > 0) {`],
  [`for (SpriteContents.AnimationState animationState : this.animatedTexturesStates) {
                  if (animationState.needsToDraw()) {
                     animationState.drawToAtlas(renderPass, animationState.getDrawUbo(level));
                  }
               }`,`for (int i = 0; i < count; ++i) {
                  SpriteContents.AnimationState state = this.pendingSprites[i];
                  state.drawToAtlas(renderPass, state.getDrawUbo(level));
               }`],
  ["this.animatedTexturesStates = List.of();", "this.pendingSprites = new SpriteContents.AnimationState[0];\n      this.animatedTexturesStates = List.of();"]
]);

// Bound temporary GPU objects during the static atlas upload. Keep the original
// per-level uniforms, padding and blit pipeline. One full view covers every mip.
{
  const file = client + "texture/TextureAtlas";
  const src = fs.readFileSync(root + "/" + file + ".java","utf8").replaceAll("\r\n","\n");
  const start = src.indexOf("List<GpuTextureView[]> scratchTextures =");
  const end = src.indexOf("\n   }", start);
  if (start < 0 || end < 0 || !src.slice(start,end).includes("this.uploadAnimationFrames();")) throw Error("atlas upload");
  edit(file, [[src.slice(start,end), `final int limit = 128;
      final long budget = 4L * 1024L * 1024L;
      long peak = 0;
      int batches = 0;
      for (int start = 0; start < staticSprites.size();) {
         int end = start;
         long bytes = 0;
         while (end < staticSprites.size() && end - start < limit) {
            SpriteContents sprite = staticSprites.get(end).contents();
            long size = 0;
            for (int mip = 0; mip < this.mipLevelCount; mip++) {
               size += 4L * Math.max(1, sprite.width() >> mip) * Math.max(1, sprite.height() >> mip);
            }
            if (end > start && bytes + size > budget) break;
            bytes += size;
            end++;
         }
         this.blitStaticBatch(device, sampler, staticSprites, start, end, spriteUboSize, uboBlockSize);
         peak = Math.max(peak, bytes);
         batches++;
         start = end;
      }
      this.uploadAnimationFrames();
      if (profileUpload) {
         LOGGER.info("[EagPerfClient] atlas {} static={} batches={} peakScratchBytes={} total={}ms",
            this.location, staticSprites.size(), batches, peak,
            net.lax1dude.eaglercraft.v1_8.EagRuntime.steadyTimeMillis() - totalStarted);
      }
   }

   private void blitStaticBatch(GpuDevice device, GpuSampler sampler, List<TextureAtlasSprite> sprites,
                                int start, int end, int spriteUboSize, int uboBlockSize) {
      int count = end - start;
      GpuTexture[] textures = new GpuTexture[count];
      GpuTextureView[] views = new GpuTextureView[count];
      ByteBuffer buffer = MemoryUtil.memAlloc(count * uboBlockSize);
      try {
         for (int i = 0; i < count; i++) {
            TextureAtlasSprite sprite = sprites.get(start + i);
            sprite.uploadSpriteUbo(buffer, i * uboBlockSize, this.maxMipLevel, this.width, this.height, spriteUboSize);
            textures[i] = device.createTexture(() -> sprite.contents().name().toString(), 5, GpuFormat.RGBA8_UNORM,
               sprite.contents().width(), sprite.contents().height(), 1, this.mipLevelCount);
            for (int level = 0; level < this.mipLevelCount; level++) {
               sprite.uploadFirstFrame(textures[i], level);
            }
            views[i] = device.createTextureView(textures[i]);
         }
         try (GpuBuffer ubo = device.createBuffer(() -> "SpriteAnimationInfo", 128, buffer)) {
            for (int level = 0; level < this.mipLevelCount; level++) {
               try (RenderPass pass = device.createCommandEncoder()
                     .createRenderPass(() -> "Animate " + this.location, this.mipViews[level], Optional.empty())) {
                  RenderSystem.bindDefaultUniforms(pass);
                  pass.setPipeline(RenderPipelines.ANIMATE_SPRITE_BLIT);
                  for (int i = 0; i < count; i++) {
                     pass.bindTexture("Sprite", views[i], sampler);
                     pass.setUniform("SpriteAnimationInfo", ubo.slice(i * uboBlockSize + level * spriteUboSize, SpriteContents.UBO_SIZE));
                     pass.draw(6, 1, 0, 0);
                  }
               }
            }
         }
      } finally {
         MemoryUtil.memFree(buffer);
         for (int i = 0; i < count; i++) {
            if (views[i] != null) views[i].close();
            if (textures[i] != null) textures[i].close();
         }
      }`]]);
}
