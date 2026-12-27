#include <cmath>
#include <algorithm>
extern "C" void rast(const float*V,const int*F,int nf,int W,int H,float*zb,int*id,float*bc,int cull){
 for(int i=0;i<W*H;i++){zb[i]=-1e30f;id[i]=-1;}
 for(int f=0;f<nf;f++){const float*a=V+3*F[f*3],*b=V+3*F[f*3+1],*c=V+3*F[f*3+2];
  float d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if(fabs(d)<1e-12)continue; if(cull&&d>0)continue;
  int x0=std::max(0,(int)floor(std::min({a[0],b[0],c[0]})-.5f)),x1=std::min(W-1,(int)ceil(std::max({a[0],b[0],c[0]})));
  int y0=std::max(0,(int)floor(std::min({a[1],b[1],c[1]})-.5f)),y1=std::min(H-1,(int)ceil(std::max({a[1],b[1],c[1]})));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f;
   float w1=((px-a[0])*(c[1]-a[1])-(py-a[1])*(c[0]-a[0]))/d,w2=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))/d,w0=1-w1-w2;
   if(w0<-1e-4||w1<-1e-4||w2<-1e-4)continue; float z=w0*a[2]+w1*b[2]+w2*c[2]; int i=y*W+x; if(z>zb[i]){zb[i]=z;id[i]=f;bc[i*3]=w0;bc[i*3+1]=w1;bc[i*3+2]=w2;}}}
}
// verste treffer langs elke straal binnen maxd (of -1)
extern "C" void rays(const float*V,const int*F,int nf,const float*O,const float*D,int nr,float maxd,float*out){
 #pragma omp parallel for
 for(int r=0;r<nr;r++){const float*o=O+3*r,*d=D+3*r;float best=-1;
  for(int f=0;f<nf;f++){const float*a=V+3*F[f*3],*b=V+3*F[f*3+1],*c=V+3*F[f*3+2];
   float e1[3]={b[0]-a[0],b[1]-a[1],b[2]-a[2]},e2[3]={c[0]-a[0],c[1]-a[1],c[2]-a[2]};
   float p[3]={d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]};
   float det=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2]; if(fabs(det)<1e-9)continue;
   float t[3]={o[0]-a[0],o[1]-a[1],o[2]-a[2]};float u=(t[0]*p[0]+t[1]*p[1]+t[2]*p[2])/det;if(u<0||u>1)continue;
   float q[3]={t[1]*e1[2]-t[2]*e1[1],t[2]*e1[0]-t[0]*e1[2],t[0]*e1[1]-t[1]*e1[0]};
   float v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/det;if(v<0||u+v>1)continue;
   float h=(e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])/det; if(h>0&&h<maxd&&h>best)best=h;}
  out[r]=best;}
}
