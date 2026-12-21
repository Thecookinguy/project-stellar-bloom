import java.util.*;
import java.io.*;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.*;
import net.minecraft.server.packs.metadata.MetadataSectionType;
import net.minecraft.server.packs.resources.IoSupplier;

public class VideoPackTest {
   static final List<String> paths = List.of("models/item/test.json", "textures/item/test.png",
      "textures/item/test.png.mcmeta", "blockstates/test.json", "items/test.json",
      "atlases/blocks.json", "equipment/test.json", "sounds/test.ogg", "lang/en_us.json");
   static class Sample implements PackResources {
      boolean closed;
      public IoSupplier<InputStream> getResource(PackType t, Identifier id) { return InputStream::nullInputStream; }
      public void listResources(PackType t, String namespace, String dir, ResourceOutput output) {
         for (String path : paths) {
            if (!path.startsWith(dir)) continue;
            Identifier id = Identifier.fromNamespaceAndPath(namespace, path);
            output.accept(id, getResource(t, id));
         }
      }
      public IoSupplier<InputStream> getRootResource(String... path) { return InputStream::nullInputStream; }
      public Set<String> getNamespaces(PackType type) { return Set.of("example"); }
      public <T> T getMetadataSection(MetadataSectionType<T> type) { return null; }
      public PackLocationInfo location() { return null; }
      public void close() { closed = true; }
   }
   public static void main(String[] args) {
      Sample pack = new Sample();
      PackType type = PackType.CLIENT_RESOURCES;
      try (var filtered = new DefaultVisualsPack(pack)) {
         List<String> kept = List.of("sounds/test.ogg", "lang/en_us.json");
         for (String path : paths) {
            var id = Identifier.fromNamespaceAndPath("example", path);
            if ((filtered.getResource(type, id) != null) != kept.contains(path)) throw new AssertionError(path);
         }
         List<String> found = new ArrayList<>();
         filtered.listResources(type,"example","",(id, data) -> found.add(id.getPath()));
         if (!found.equals(kept)) throw new AssertionError(found);
         filtered.listResources(type,"example","textures",(id, data) -> { throw new AssertionError(id); });
         if (filtered.getRootResource("pack.mcmeta") == null) throw new AssertionError();
      }
      if (!pack.closed) throw new AssertionError();
      System.out.println("Video pack test passed");
   }
}
