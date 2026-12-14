import java.io.*;
import java.lang.reflect.*;

// Bootstrap-visible observation helper; no ASM or Minecraft dependencies.
public final class OreTraceObserver {
    private static final long pid=ProcessHandle.current().pid();
    private static boolean failed;
    private static final ThreadLocal<String> active=new ThreadLocal<>();
    public static void enteredGeometry(){
        String pos=active.get();
        if(pos!=null)out.println("GEOMETRY "+pid+" "+pos);
    }
    public static void clear(){active.remove();}
    private static String rngState(Object rng,int depth) throws Exception {
        if(rng==null||depth>4)return null;
        Long lo=null,hi=null;
        for(Class<?> c=rng.getClass();c!=null;c=c.getSuperclass()){
            for(Field f:c.getDeclaredFields()){
                if(Modifier.isStatic(f.getModifiers()))continue;
                if(f.getType()==long.class && (f.getName().equals("seedLo")||f.getName().equals("seedHi"))){
                    f.setAccessible(true);
                    if(f.getName().equals("seedLo"))lo=f.getLong(rng);else hi=f.getLong(rng);
                }
            }
        }
        if(lo!=null&&hi!=null)return String.format("%016x:%016x",lo,hi);
        for(Class<?> c=rng.getClass();c!=null;c=c.getSuperclass()){
            for(Field f:c.getDeclaredFields()){
                if(Modifier.isStatic(f.getModifiers()))continue;
                String n=f.getType().getName();
                if(n.contains("RandomSource")||n.contains("Xoroshiro")){
                    f.setAccessible(true);
                    String state=rngState(f.get(rng),depth+1);
                    if(state!=null)return state;
                }
            }
        }
        return null;
    }
    private static void logRng(String stage,Object rng){
        String pos=active.get();
        if(pos==null)return;
        try{
            String state=rngState(rng,0);
            if(state==null)throw new IllegalStateException("Unsupported RNG state layout: "+rng.getClass().getName());
            out.println(stage+" "+pid+" "+pos+" "+state);
        }catch(Throwable t){failed=true;out.println("OBSERVE_ERROR "+pid+" "+t.getClass().getName()+" "+t.getMessage());}
    }
    public static void observeRng(Object pos,Object feature,Object rng){
        observeInstance(pos,feature);
        logRng("RNG_IN",rng);
    }
    public static void exitRng(Object rng){logRng("RNG_OUT",rng);clear();}
    private static final PrintWriter out=open();
    private static PrintWriter open(){
        try {return new PrintWriter(new FileWriter(System.getenv("ORE_TRACE_PATH"),true),true);}
        catch(IOException e){throw new UncheckedIOException(e);}
    }
    public static synchronized void observe(Object context) {
        if(failed)return;
        try {
            Object pos=context.getClass().getMethod("origin").invoke(context);
            Object config=context.getClass().getMethod("config").invoke(context);
            observeDirect(pos,config);
        }catch(Throwable t){failed=true;out.println("OBSERVE_ERROR "+pid+" "+t.getClass().getName()+" "+t.getMessage());}
    }
    public static synchronized void observeInstance(Object pos,Object feature) {
        active.remove();
        if(failed)return;
        try {
            int x=((Number)pos.getClass().getMethod("getX").invoke(pos)).intValue();
            int z=((Number)pos.getClass().getMethod("getZ").invoke(pos)).intValue();
            if(x<1440||x>=1520||z< -752||z>= -672)return;
            // In 26.4 the configured feature may store its parameters on the instance.
            // Inspect only the relevant configuration/target fields; never draw RNG.
            Object config=feature;
            for(Class<?> c=feature.getClass();c!=null;c=c.getSuperclass()){
                for(Field f:c.getDeclaredFields()){
                    if(Modifier.isStatic(f.getModifiers()))continue;
                    if(f.getType().getSimpleName().equals("OreConfiguration")){
                        f.setAccessible(true);config=f.get(feature);
                    }
                }
            }
            observeDirect(pos,config);
        }catch(Throwable t){failed=true;out.println("OBSERVE_ERROR "+pid+" "+t.getClass().getName()+" "+t.getMessage());}
    }
    public static synchronized void observeDirect(Object pos,Object config) {
        active.remove();
        if(failed)return;
        try {
            int x=((Number)pos.getClass().getMethod("getX").invoke(pos)).intValue();
            int z=((Number)pos.getClass().getMethod("getZ").invoke(pos)).intValue();
            if(x<1440||x>=1520||z< -752||z>= -672)return;
            boolean emerald=false;
            for(Class<?> c=config.getClass();c!=null;c=c.getSuperclass()) for(Field f:c.getDeclaredFields()){
                if(Modifier.isStatic(f.getModifiers()) || !(Iterable.class.isAssignableFrom(f.getType()) || (f.getType().isArray() && !f.getType().getComponentType().isPrimitive())))continue;
                f.setAccessible(true);
                Object fieldValue=f.get(config);
                if(fieldValue==null)continue;
                Iterable<?> targets=fieldValue instanceof Iterable<?> it?it:java.util.Arrays.asList((Object[])fieldValue);
                for(Object target:targets){
                    if(target==null)continue;
                    for(Field tf:target.getClass().getDeclaredFields()){
                        if(Modifier.isStatic(tf.getModifiers()) || !tf.getType().getSimpleName().equals("BlockState"))continue;
                        tf.setAccessible(true);
                        Object state=tf.get(target);
                        if(state!=null && state.toString().contains("emerald_ore"))emerald=true;
                    }
                }
            }
            if(emerald){
                int y=((Number)pos.getClass().getMethod("getY").invoke(pos)).intValue();
                String coord=x+" "+y+" "+z;
                active.set(coord);
                out.println("ORIGIN "+pid+" "+coord);
            }
        }catch(Throwable t){failed=true;out.println("OBSERVE_ERROR "+pid+" "+t.getClass().getName()+" "+t.getMessage());}
    }
}
