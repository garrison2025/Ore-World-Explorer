import java.lang.reflect.Method;
import java.nio.file.*;
import java.util.*;
class OfficialSlime {
 public static void main(String[] a) throws Exception {
  Class<?> worldgen=Class.forName(a[0]),random=Class.forName(a[2]);
  Method seed=worldgen.getDeclaredMethod(a[1],int.class,int.class,long.class,long.class);
  Method next=random.getMethod(a[3],int.class);
  seed.setAccessible(true);next.setAccessible(true);
  List<String> out=new ArrayList<>();
  for(String line:Files.readAllLines(Path.of(a[4]))){
   String[] p=line.split("\\t");
   Object rng=seed.invoke(null,Integer.parseInt(p[1]),Integer.parseInt(p[2]),Long.parseLong(p[0]),987234911L);
   boolean yes=((Number)next.invoke(rng,10)).intValue()==0;
   out.add(line+"\t"+yes);
  }
  Files.write(Path.of(a[5]),out);
  System.out.println("SLIME_OFFICIAL_COUNT "+out.size());
 }
}
