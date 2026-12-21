"use strict";
// Applied after the existing 26.2 video and rendering patches.
const fs = require("node:fs");
const base = process.argv[2] + "/game/src/main/java/net/minecraft/";
function edit(file, changes) {
  const path = base + file + ".java";
  let src = fs.readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  for (const [before, after, count = 1] of changes) {
    if (src.split(before).length !== count + 1) throw Error(file + ": " + before);
    src = src.replaceAll(before, () => after);
  }
  fs.writeFileSync(path, src);
}
edit("client/Options", [
  ["private final OptionInstance<Boolean> vignette =", `public final OptionInstance<Boolean> customPackVisuals = OptionInstance.createBoolean(
      "Custom 3D Models & Textures",
      OptionInstance.cachedConstantTooltip(Component.literal(
         "Use models and textures from your selected local packs. Turn off for default visuals. Sounds stay enabled. Applies when you leave Video Settings."
      )), true
   );
   private final OptionInstance<Boolean> vignette =`],
  ['access.process("vignette", this.vignette);', `access.process("customPackVisuals", this.customPackVisuals);
      access.process("vignette", this.vignette);`]
]);
edit("client/gui/screens/options/VideoSettingsScreen", [
  ["private final int oldMipmaps;", "private final boolean oldPackVisuals;\n   private final int oldMipmaps;"],
  ["this.oldMipmaps =", "this.oldPackVisuals = options.customPackVisuals.get();\n      this.oldMipmaps ="],
  ["this.list.addHeader(QUALITY_HEADER);", `this.list.addHeader(QUALITY_HEADER);
      this.list.addBig(this.options.customPackVisuals);`],
  ["if (this.options.mipmapLevels().get() != this.oldMipmaps", `if (this.options.customPackVisuals.get() != this.oldPackVisuals
         || this.options.mipmapLevels().get() != this.oldMipmaps`]
]);
edit("client/Minecraft", [
  ["this.resourcePackRepository.openAllSelected()", "this.resourcePackRepository.openClientPacks(this.options.customPackVisuals.get())", 2]
]);
edit("server/packs/repository/PackRepository", [
  ["public List<PackResources> openAllSelected() {", `public List<PackResources> openClientPacks(boolean visuals) {
      if (visuals) return this.openAllSelected();
      return this.selected.stream().map(pack -> {
         PackResources resources = pack.open();
         if (!pack.isRequired() && pack.getPackSource() == PackSource.DEFAULT && pack.getId().startsWith("file/")) {
            return (PackResources)new net.minecraft.server.packs.DefaultVisualsPack(resources);
         }
         return resources;
      }).collect(ImmutableList.toImmutableList());
   }

   public List<PackResources> openAllSelected() {`]
]);
// A local pack's filter metadata must not hide the underlying vanilla visuals.
edit("server/packs/resources/MultiPackResourceManager", [
  ["location -> filterSection.isPathFiltered(location.getPath())", `location ->
            (!(pack instanceof net.minecraft.server.packs.DefaultVisualsPack)
               || !net.minecraft.server.packs.DefaultVisualsPack.visual(location.getPath()))
               && filterSection.isPathFiltered(location.getPath())`]
]);
fs.copyFileSync(__dirname + "/DefaultVisualsPack.java", base + "server/packs/DefaultVisualsPack.java");
