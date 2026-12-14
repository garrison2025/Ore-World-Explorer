/* Research candidate: original implementation of the audited legacy octave
 * arithmetic. Preserve expression grouping and IEEE double precision. */
typedef unsigned char u8;
static const signed char gx[16]={1,-1,1,-1,1,-1,1,-1,0,0,0,0,1,0,-1,0};
static const signed char gy[16]={1,1,-1,-1,0,0,0,0,1,-1,1,-1,1,-1,1,-1};
static const signed char gz[16]={0,0,0,0,1,1,-1,-1,1,1,-1,-1,0,1,0,-1};
static inline double gradient(int h,double x,double y,double z) {
 h &= 15; return ((double)gx[h]*x+(double)gy[h]*y)+(double)gz[h]*z;
}
static inline double smooth(double x){return ((x*x)*x)*(x*(x*6.0-15.0)+10.0);}
static inline double lerp(double a,double p,double q){return p+a*(q-p);}
double octave_sample(const u8 *p,int x,int y,int z,double xr,double yr,double zr,double yr0){
 int x0=p[x&255],x1=p[(x+1)&255];
 int a=p[(x0+y)&255],b=p[(x0+y+1)&255],c=p[(x1+y)&255],d=p[(x1+y+1)&255];
 double xm=xr-1.0,ym=yr-1.0,zm=zr-1.0;
 double d000=gradient(p[(a+z)&255],xr,yr,zr);
 double d100=gradient(p[(c+z)&255],xm,yr,zr);
 double d010=gradient(p[(b+z)&255],xr,ym,zr);
 double d110=gradient(p[(d+z)&255],xm,ym,zr);
 double d001=gradient(p[(a+z+1)&255],xr,yr,zm);
 double d101=gradient(p[(c+z+1)&255],xm,yr,zm);
 double d011=gradient(p[(b+z+1)&255],xr,ym,zm);
 double d111=gradient(p[(d+z+1)&255],xm,ym,zm);
 double ax=smooth(xr),ay=smooth(yr0),az=smooth(zr);
 return lerp(az,lerp(ay,lerp(ax,d000,d100),lerp(ax,d010,d110)),
                lerp(ay,lerp(ax,d001,d101),lerp(ax,d011,d111)));
}
