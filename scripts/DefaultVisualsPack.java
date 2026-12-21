package net.minecraft.server.packs;

import java.io.IOException;
import java.io.InputStream;
import java.util.Set;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.metadata.MetadataSectionType;
import net.minecraft.server.packs.resources.IoSupplier;
import org.jspecify.annotations.Nullable;

// This view lasts for one resource reload. Leave the selected pack order intact.
public record DefaultVisualsPack(PackResources source) implements PackResources {
   public static boolean visual(String path) {
      return path.startsWith("models/") || path.startsWith("items/") || path.startsWith("blockstates/")
         || path.startsWith("textures/") || path.startsWith("atlases/") || path.startsWith("equipment/")
         || path.startsWith("particles/") || path.startsWith("font/") || path.startsWith("optifine/");
   }

   @Override public @Nullable IoSupplier<InputStream> getResource(PackType type, Identifier id) {
      return visual(id.getPath()) ? null : source.getResource(type, id);
   }

   @Override public void listResources(PackType type, String namespace, String directory, ResourceOutput output) {
      if (visual(directory + "/")) return;
      source.listResources(type, namespace, directory, (id, data) -> {
         if (!visual(id.getPath())) output.accept(id, data);
      });
   }

   @Override public @Nullable IoSupplier<InputStream> getRootResource(String... path) {
      return source.getRootResource(path);
   }
   @Override public Set<String> getNamespaces(PackType type) { return source.getNamespaces(type); }
   @Override public <T> @Nullable T getMetadataSection(MetadataSectionType<T> type) throws IOException {
      return source.getMetadataSection(type);
   }
   @Override public PackLocationInfo location() { return source.location(); }
   @Override public void close() { source.close(); }
}
