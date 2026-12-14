import java.io.*;
import java.lang.reflect.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;

// Bootstrap-visible helper. Returns are candidate source events, not committed blocks.
public final class VeinTraceObserver {
 private static final long pid=ProcessHandle.current().pid();
 private static final int[] bounds=Arrays.stream(System.getenv("VEIN_RANGE").split(",")).mapToInt(Integer::parseInt).toArray();
 private static final Set<String> IDS=Set.of("minecraft:copper_ore","minecraft:deepslate_iron_ore","minecraft:raw_iron_block","minecraft:raw_copper_block","minecraft:iron_ore","minecraft:deepslate_copper_ore");
 private static final Pattern PAT=Pattern.compile("minecraft:[a-z_]+");
 private static final ConcurrentMap<Object,String> names=new ConcurrentHashMap<>();
 private static final PrintWriter out=open();
 private static final ThreadLocal<Object> legacyContext=new ThreadLocal<>();
 private static volatile Method[] xyz;
 private static volatile boolean failed;
 private static PrintWriter open(){try{return new PrintWriter(new FileWriter(System.getenv("VEIN_TRACE_PATH"),true),true);}catch(IOException e){throw new UncheckedIOException(e);}}
 private static String name(Object state){
  if(state==null)return "";
  return names.computeIfAbsent(state,s->{Matcher m=PAT.matcher(s.toString());return m.find()&&IDS.contains(m.group())?m.group():"";});
 }
 private static void emit(String id,int x,int y,int z){
  if(id.isEmpty()||x<bounds[0]*16||x>bounds[2]*16+15||z<bounds[1]*16||z>bounds[3]*16+15||y< -64||y>=320)return;
  out.println("VEIN_RETURN "+pid+" "+x+" "+y+" "+z+" "+id);
 }
 public static void modern(Object state,int x,int y,int z){
  if(failed||state==null||x<bounds[0]*16||x>bounds[2]*16+15||z<bounds[1]*16||z>bounds[3]*16+15)return;
  try{emit(name(state),x,y,z);}catch(Throwable t){failed=true;out.println("VEIN_OBSERVE_ERROR "+pid+" "+t);}
 }
 private static synchronized Method[] coordinates(Object ctx)throws Exception{
  if(xyz!=null)return xyz;
  Class<?> c=Class.forName("euj$b",false,ctx.getClass().getClassLoader());
  String[] mapped=System.getenv("VEIN_CONTEXT_METHODS").split(",");
  if(mapped.length!=3)throw new IllegalStateException("Missing verified context mapping");
  Method[] m=new Method[3];
  for(int i=0;i<3;i++){m[i]=c.getMethod(mapped[i]);m[i].setAccessible(true);if(m[i].getReturnType()!=int.class)throw new IllegalStateException("Coordinate mapping type");}
  return xyz=m;
 }
 public static void legacyEnter(Object ctx){legacyContext.set(ctx);}
 public static void legacyReturn(Object state){
  Object ctx=legacyContext.get();legacyContext.remove();
  if(ctx==null){failed=true;out.println("VEIN_OBSERVE_ERROR "+pid+" missing legacy context");return;}
  legacy(state,ctx);
 }
 private static void legacy(Object state,Object ctx){
  if(failed||state==null)return;
  try{String id=name(state);if(id.isEmpty())return;Method[] m=coordinates(ctx);emit(id,(Integer)m[0].invoke(ctx),(Integer)m[1].invoke(ctx),(Integer)m[2].invoke(ctx));}
  catch(Throwable t){failed=true;out.println("VEIN_OBSERVE_ERROR "+pid+" "+t);}
 }
}
