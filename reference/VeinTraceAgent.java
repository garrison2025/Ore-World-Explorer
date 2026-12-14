import java.io.*;
import java.lang.instrument.*;
import java.security.ProtectionDomain;
import org.objectweb.asm.*;

// Read-only observer of verified vein rule return values. No RNG draws or writes.
public final class VeinTraceAgent {
 public static void premain(String args,Instrumentation inst) throws Exception {
  PrintWriter log=new PrintWriter(new FileWriter(System.getenv("VEIN_TRACE_PATH"),true),true);
  long pid=ProcessHandle.current().pid();
  log.println("VEIN_AGENT "+pid);
  inst.appendToBootstrapClassLoaderSearch(new java.util.jar.JarFile(System.getenv("VEIN_TRACE_HELPER")));
  Class.forName("VeinTraceObserver",false,null);
  boolean legacy="1.21.11".equals(System.getenv("VERSION"));
  String target=legacy?"eva":"net/minecraft/world/level/levelgen/material/rule/OreVeinRule";
  inst.addTransformer(new ClassFileTransformer(){
   @Override public byte[] transform(ClassLoader loader,String name,Class<?> c,ProtectionDomain pd,byte[] bytes){
    if(!target.equals(name))return null;
    try{
     ClassReader cr=new ClassReader(bytes);ClassWriter cw=new ClassWriter(cr,0);
     int[] count={0};
     cr.accept(new ClassVisitor(Opcodes.ASM9,cw){
      @Override public MethodVisitor visitMethod(int access,String n,String desc,String sig,String[] exc){
       MethodVisitor mv=super.visitMethod(access,n,desc,sig,exc);
       boolean match=legacy?n.equals("a")&&desc.equals("(Leuj;Leoh;Levd;Leuj;Leuj;Leuj$b;)Leoh;")&&(access&Opcodes.ACC_STATIC)!=0:
        n.startsWith("lambda$compile$")&&desc.endsWith("III)Lnet/minecraft/world/level/block/state/BlockState;")&&(access&Opcodes.ACC_STATIC)==0;
       if(!match)return mv;
       count[0]++;log.println("VEIN_METHOD "+pid+" "+n+" "+desc);
       Type[] a=Type.getArgumentTypes(desc);int last=(access&Opcodes.ACC_STATIC)!=0?0:1;
       for(int i=0;i<a.length-(legacy?1:3);i++)last+=a[i].getSize();
       final int local=last;
       return new MethodVisitor(Opcodes.ASM9,mv){
        @Override public void visitCode(){
         super.visitCode();
         if(legacy){
          super.visitVarInsn(Opcodes.ALOAD,local);
          super.visitMethodInsn(Opcodes.INVOKESTATIC,"VeinTraceObserver","legacyEnter","(Ljava/lang/Object;)V",false);
         }
        }
        @Override public void visitInsn(int op){
         if(op==Opcodes.ARETURN){
          super.visitInsn(Opcodes.DUP);
          if(legacy){
           super.visitMethodInsn(Opcodes.INVOKESTATIC,"VeinTraceObserver","legacyReturn","(Ljava/lang/Object;)V",false);
          }else{
           super.visitVarInsn(Opcodes.ILOAD,local);
           super.visitVarInsn(Opcodes.ILOAD,local+1);
           super.visitVarInsn(Opcodes.ILOAD,local+2);
           super.visitMethodInsn(Opcodes.INVOKESTATIC,"VeinTraceObserver","modern","(Ljava/lang/Object;III)V",false);
          }
         }
         super.visitInsn(op);
        }
        @Override public void visitMaxs(int stack,int locals){super.visitMaxs(stack+4,locals);}
       };
      }
     },0);
     log.println("VEIN_HOOK "+pid+" "+count[0]);
     return count[0]==1?cw.toByteArray():null;
    }catch(Throwable t){log.println("VEIN_HOOK_ERROR "+pid+" "+t);return null;}
   }
  });
 }
}
