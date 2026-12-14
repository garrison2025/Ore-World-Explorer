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
        // Minecraft's bundled server uses an isolated loader. Only the base-JDK helper
        // enters the bootstrap search path; the agent and ASM stay system-loaded.
        inst.appendToBootstrapClassLoaderSearch(new java.util.jar.JarFile(System.getenv("ORE_TRACE_HELPER")));
        Class.forName("OreTraceObserver",false,null);
        inst.addTransformer(new ClassFileTransformer() {
            @Override public byte[] transform(ClassLoader loader,String name,Class<?> c,ProtectionDomain pd,byte[] bytes) {
                if(name==null || !name.endsWith("/OreFeature"))return null;
                try {
                    ClassReader reader=new ClassReader(bytes);
                    ClassWriter writer=new ClassWriter(reader,0);
                    final int[] count={0},geometryCount={0};
                    reader.accept(new ClassVisitor(Opcodes.ASM9,writer) {
                        @Override public MethodVisitor visitMethod(int access,String n,String desc,String sig,String[] exceptions) {
                            MethodVisitor mv=super.visitMethod(access,n,desc,sig,exceptions);
                            if(n.equals("doPlace") && (access&Opcodes.ACC_STATIC)==0){
                                geometryCount[0]++;
                                return new MethodVisitor(Opcodes.ASM9,mv){
                                    @Override public void visitCode(){
                                        super.visitCode();
                                        super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceObserver","enteredGeometry","()V",false);
                                    }
                                };
                            }
                            if(!n.equals("place") || (access&Opcodes.ACC_STATIC)!=0)return mv;
                            out.println("PLACE_SIGNATURE "+pid+" "+desc);
                            org.objectweb.asm.Type[] args=org.objectweb.asm.Type.getArgumentTypes(desc);
                            if(org.objectweb.asm.Type.getReturnType(desc).getSort()!=org.objectweb.asm.Type.BOOLEAN)return mv;
                            int local=1, context=-1, position=-1, configuration=-1, random=-1;
                            for(org.objectweb.asm.Type arg:args){
                                if(arg.getSort()==org.objectweb.asm.Type.OBJECT){
                                    String type=arg.getClassName();
                                    if(type.endsWith("FeaturePlaceContext"))context=local;
                                    if(type.endsWith(".BlockPos"))position=local;
                                    if(type.endsWith(".RandomSource"))random=local;
                                    if(type.endsWith(".OreConfiguration"))configuration=local;
                                }
                                local+=arg.getSize();
                            }
                            if(context<0 && position<0)return mv;
                            final int ci=context, pi=position, fi=configuration, ri=random;
                            count[0]++;
                            return new MethodVisitor(Opcodes.ASM9,mv) {
                                @Override public void visitCode() {
                                    super.visitCode();
                                    if(ci>=0){
                                        super.visitVarInsn(Opcodes.ALOAD,ci);
                                        super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceObserver","observe","(Ljava/lang/Object;)V",false);
                                    }else{
                                        super.visitVarInsn(Opcodes.ALOAD,pi);
                                        super.visitVarInsn(Opcodes.ALOAD,fi>=0?fi:0);
                                        if(fi<0&&ri>=0){
                                            super.visitVarInsn(Opcodes.ALOAD,ri);
                                            super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceObserver","observeRng","(Ljava/lang/Object;Ljava/lang/Object;Ljava/lang/Object;)V",false);
                                        }else super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceObserver",fi>=0?"observeDirect":"observeInstance","(Ljava/lang/Object;Ljava/lang/Object;)V",false);
                                    }
                                }
                                @Override public void visitInsn(int opcode){
                                    if(opcode==Opcodes.IRETURN){
                                        if(ri>=0&&fi<0&&ci<0){
                                            super.visitVarInsn(Opcodes.ALOAD,ri);
                                            super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceObserver","exitRng","(Ljava/lang/Object;)V",false);
                                        }else super.visitMethodInsn(Opcodes.INVOKESTATIC,"OreTraceObserver","clear","()V",false);
                                    }
                                    super.visitInsn(opcode);
                                }
                                @Override public void visitMaxs(int stack,int locals) { super.visitMaxs(Math.max(stack,3),locals); }
                            };
                        }
                    },0);
                    out.println("HOOK "+pid+" "+count[0]);
                    out.println("GEOMETRY_HOOK "+pid+" "+geometryCount[0]);
                    return count[0]==1&&geometryCount[0]==1?writer.toByteArray():null;
                } catch(Throwable t){out.println("HOOK_ERROR "+pid+" "+t.getClass().getName()+" "+t.getMessage());return null;}
            }
        });
    }
}
