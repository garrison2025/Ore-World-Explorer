import java.io.*;
import java.lang.instrument.*;
import java.lang.reflect.*;
import java.security.ProtectionDomain;
import org.objectweb.asm.*;

// Temporary, read-only observation at official OreFeature.place entry.
// No random calls, no game state writes, no original game code distributed.
public final class OreTraceAgent {
    private static PrintWriter out;
    private static boolean failed;
    private static final long pid=ProcessHandle.current().pid();
    public static void premain(String args, Instrumentation inst) throws Exception {
        out=new PrintWriter(new FileWriter(System.getenv("ORE_TRACE_PATH"),true),true);
        out.println("AGENT "+pid);
        inst.addTransformer(new ClassFileTransformer() {
            @Override public byte[] transform(ClassLoader loader,String name,Class<?> c,ProtectionDomain pd,byte[] bytes) {
                if(name==null || !name.endsWith("/OreFeature"))return null;
                try {
                    ClassReader reader=new ClassReader(bytes);
                    ClassWriter writer=new ClassWriter(reader,0);
                    final int[] count={0};
                    reader.accept(new ClassVisitor(Opcodes.ASM9,writer) {
                        @Override public MethodVisitor visitMethod(int access,String n,String desc,String sig,String[] exceptions) {
                            MethodVisitor mv=super.visitMethod(access,n,desc,sig,exceptions);
                            if(!n.equals("place") || (access&Opcodes.ACC_STATIC)!=0)return mv;
                            out.println("PLACE_SIGNATURE "+pid+" "+desc);
                            org.objectweb.asm.Type[] args=org.objectweb.asm.Type.getArgumentTypes(desc);
                            if(org.objectweb.asm.Type.getReturnType(desc).getSort()!=org.objectweb.asm.Type.BOOLEAN)return mv;
                            int local=1, context=-1, position=-1, configuration=-1;
                            for(org.objectweb.asm.Type arg:args){
                                if(arg.getSort()==org.objectweb.asm.Type.OBJECT){
                                    String type=arg.getClassName();
                                    if(type.endsWith("FeaturePlaceContext"))context=local;
                                    if(type.endsWith(".BlockPos"))position=local;
                                    if(type.endsWith(".OreConfiguration"))configuration=local;
                                }
                                local+=arg.getSize();
                            }
                            if(context<0 && position<0)return mv;
                            final int ci=context, pi=position, fi=configuration;
                            count[0]++;
                            return new MethodVisitor(Opcodes.ASM9,mv) {
                                @Override public void visitCode() {
                                    super.visitCode();
                                    if(ci>=0){
                                        super.visitVarInsn(Opcodes.ALOAD,ci);
                                        super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceAgent","observe","(Ljava/lang/Object;)V",false);
                                    }else{
                                        super.visitVarInsn(Opcodes.ALOAD,pi);
                                        super.visitVarInsn(Opcodes.ALOAD,fi>=0?fi:0);
                                        super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceAgent",fi>=0?"observeDirect":"observeInstance","(Ljava/lang/Object;Ljava/lang/Object;)V",false);
                                    }
                                }
                                @Override public void visitMaxs(int stack,int locals) { super.visitMaxs(Math.max(stack,2),locals); }
                            };
                        }
                    },0);
                    out.println("HOOK "+pid+" "+count[0]);
                    return count[0]==1?writer.toByteArray():null;
                } catch(Throwable t){out.println("HOOK_ERROR "+pid+" "+t.getClass().getName()+" "+t.getMessage());return null;}
            }
        });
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
        if(failed)return;
        try {
            int x=((Number)pos.getClass().getMethod("getX").invoke(pos)).intValue();
            int z=((Number)pos.getClass().getMethod("getZ").invoke(pos)).intValue();
            if(x<1440||x>=1520||z< -752||z>= -672)return;
            boolean emerald=false;
            for(Class<?> c=config.getClass();c!=null;c=c.getSuperclass()) for(Field f:c.getDeclaredFields()){
                if(Modifier.isStatic(f.getModifiers()) || !(Iterable.class.isAssignableFrom(f.getType()) || f.getType().isArray()))continue;
                f.setAccessible(true);
                Object fieldValue=f.get(config);
                if(fieldValue==null)continue;
                Iterable<?> targets=fieldValue instanceof Iterable<?> it?it:java.util.Arrays.asList((Object[])fieldValue);
                for(Object target:targets){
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
                out.println("ORIGIN "+pid+" "+x+" "+y+" "+z);
            }
        }catch(Throwable t){failed=true;out.println("OBSERVE_ERROR "+pid+" "+t.getClass().getName()+" "+t.getMessage());}
    }
}
