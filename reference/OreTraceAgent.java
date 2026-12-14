import java.io.*;
import java.lang.instrument.*;
import java.lang.reflect.*;
import java.security.ProtectionDomain;
import jdk.internal.org.objectweb.asm.*;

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
                    reader.accept(new ClassVisitor(Opcodes.ASM8,writer) {
                        @Override public MethodVisitor visitMethod(int access,String n,String desc,String sig,String[] exceptions) {
                            MethodVisitor mv=super.visitMethod(access,n,desc,sig,exceptions);
                            if(!n.equals("place") || !desc.endsWith("/FeaturePlaceContext;)Z") || (access&Opcodes.ACC_STATIC)!=0)return mv;
                            count[0]++;
                            return new MethodVisitor(Opcodes.ASM8,mv) {
                                @Override public void visitCode() {
                                    super.visitCode();
                                    super.visitVarInsn(Opcodes.ALOAD,1);
                                    super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceAgent","observe","(Ljava/lang/Object;)V",false);
                                }
                                @Override public void visitMaxs(int stack,int locals) { super.visitMaxs(Math.max(stack,1),locals); }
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
            int x=((Number)pos.getClass().getMethod("getX").invoke(pos)).intValue();
            int z=((Number)pos.getClass().getMethod("getZ").invoke(pos)).intValue();
            if(x<1440||x>=1520||z< -752||z>= -672)return;
            Object config=context.getClass().getMethod("config").invoke(context);
            boolean emerald=false;
            for(Field f:config.getClass().getDeclaredFields()){
                if(Modifier.isStatic(f.getModifiers()) || !Iterable.class.isAssignableFrom(f.getType()))continue;
                f.setAccessible(true);
                for(Object target:(Iterable<?>)f.get(config)){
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
