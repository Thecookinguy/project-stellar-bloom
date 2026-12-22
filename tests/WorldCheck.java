import java.util.Random;
import net.minecraft.client.renderer.culling.Frustum;
import net.minecraft.world.phys.*;
import net.minecraft.core.*;
import org.joml.Matrix4f;

public class WorldCheck {
 static volatile long sink;
 static final Random r = new Random(246);
 static final AABB[] boxes=new AABB[10000];
 static final Frustum view=new Frustum(new Matrix4f(),new Matrix4f().perspective(1.2f,16f/9,0.05f,200f));
 static boolean visible(AABB b) {
   return view.visibleBounds(b.minX-.5,b.minY-.5,b.minZ-.5,b.maxX+.5,b.maxY+.5,b.maxZ+.5);
 }
 static long entity(boolean fast) {
   long t=System.nanoTime(),n=0;
   for(int j=0;j<40;j++)for(AABB b:boxes) if(fast?visible(b):view.isVisible(b.inflate(.5)))n++;
   sink=n;return System.nanoTime()-t;
 }
 static long terrain(boolean fast) {
   long t=System.nanoTime(),n=0;
   for(int i=-125;i<125;i++){
     BlockPos minPos=new BlockPos(i*16,-64,32);
     if(fast){
       BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
       for(int cell=0;cell<4096;cell++){
         int localX=cell&15,localY=(cell>>>4)&15,localZ=cell>>>8;
         pos.set(minPos.getX()+localX,minPos.getY()+localY,minPos.getZ()+localZ);
         n+=pos.asLong();
       }
     }else for(BlockPos pos:BlockPos.betweenClosed(minPos,minPos.offset(15,15,15))) n+=pos.asLong();
   }
   sink=n;return System.nanoTime()-t;
 }
 public static void main(String[] args){
   int count=0;
   for(int origin:new int[]{-30000000,-32,-16,0,16,29999984}){
     BlockPos min=new BlockPos(origin,-64,origin);
     int cell=0;
     for(BlockPos pos:BlockPos.betweenClosed(min,min.offset(15,15,15))){
       if(pos.getX()!=origin+(cell&15)||pos.getY()!=-64+((cell>>>4)&15)||pos.getZ()!=origin+(cell>>>8))throw new AssertionError();
       cell++;
     }
     if(cell!=4096)throw new AssertionError();
     count+=cell;
   }
   for(int run=0;run<20;run++){
     double off=run%2==0?0:-29999900;
     view.prepare(off,60,off);
     for(int i=0;i<boxes.length;i++){
       double x=off+200*r.nextDouble()-100,y=110*r.nextDouble(),z=off+140*r.nextDouble()-120;
       AABB b=boxes[i]=new AABB(x,y,z,x+3*r.nextDouble(),y+4*r.nextDouble(),z+r.nextDouble());
       if(visible(b)!=view.isVisible(b.inflate(.5)))throw new AssertionError();
       BlockPos p=BlockPos.containing(x,y,z);
       double X=p.getX(),Y=p.getY(),Z=p.getZ();
       if(view.isVisible(AABB.unitCubeFromLowerCorner(Vec3.atLowerCornerOf(p)).inflate(.5))!=view.visibleBounds(X-.5,Y-.5,Z-.5,X+1.5,Y+1.5,Z+1.5))throw new AssertionError();
     }
   }
   System.out.println(count+" blocks and 400000 visibility checks match");
   for(int mode=0;mode<2;mode++){
     long[][] times=new long[2][11];
     for(int j=-8;j<11;j++)for(int i=0;i<2;i++){
       int idx=(i+j)&1;
       long ns=mode==0?entity(idx==1):terrain(idx==1);
       if(j>=0)times[idx][j]=ns;
     }
     for(long[] a:times)java.util.Arrays.sort(a);
     System.out.printf("%s original %.2f ms, changed %.2f ms%n",mode==0?"400k visibility":"250 sections traversal",times[0][5]/1e6,times[1][5]/1e6);
   }
 }
}
