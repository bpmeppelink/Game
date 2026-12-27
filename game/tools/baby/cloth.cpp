// Stof: punten met veertjes die op het lijf en het matras vallen.
#include <cmath>
#include <vector>
#include <algorithm>
struct Grid{const float*d;int n[3];float o[3],c;
 float at(const float*p)const{float q[3];int i[3];for(int k=0;k<3;k++){q[k]=std::min(std::max((p[k]-o[k])/c,0.f),n[k]-1.001f);i[k]=(int)q[k];q[k]-=i[k];}
  float s=0;for(int a=0;a<8;a++){int x=a&1,y=a>>1&1,z=a>>2;s+=(x?q[0]:1-q[0])*(y?q[1]:1-q[1])*(z?q[2]:1-q[2])*d[((i[0]+x)*n[1]+i[1]+y)*n[2]+i[2]+z];}return s;}
};
extern "C" void cloth(float*x,const float*im,int n,const int*e,const float*L,const float*K,int ne,const float*sdf,const int*gn,const float*go,float gc,float thick,float floorz,int steps,int iters,float g,float fric,float selfr){
 Grid G;G.d=sdf;G.c=gc;for(int k=0;k<3;k++){G.n[k]=gn[k];G.o[k]=go[k];}
 std::vector<float>v(3*n,0),p(3*n);
 for(int s=0;s<steps;s++){
  for(int i=0;i<n;i++)for(int k=0;k<3;k++){v[3*i+k]*=.985f;if(im[i]>0&&k==2)v[3*i+2]-=g;p[3*i+k]=x[3*i+k]+(im[i]>0?v[3*i+k]:0);}
  if(selfr>0&&s%2==0){ // stof ligt op zichzelf
   float h=selfr;int H=1<<16;std::vector<int>hd(H,-1),nx(n);auto key=[&](int a,int b,int c){return((a*73856093)^(b*19349663)^(c*83492791))&(H-1);};
   for(int i=0;i<n;i++){int k=key(floorf(p[3*i]/h),floorf(p[3*i+1]/h),floorf(p[3*i+2]/h));nx[i]=hd[k];hd[k]=i;}
   for(int i=0;i<n;i++){int a=floorf(p[3*i]/h),b=floorf(p[3*i+1]/h),c=floorf(p[3*i+2]/h);
    for(int A=-1;A<2;A++)for(int B=-1;B<2;B++)for(int C=-1;C<2;C++)for(int j=hd[key(a+A,b+B,c+C)];j>=0;j=nx[j]){if(j<=i)continue;float d[3],l=0;for(int k=0;k<3;k++){d[k]=p[3*i+k]-p[3*j+k];l+=d[k]*d[k];}
     if(l>=h*h||l<1e-10)continue;l=sqrtf(l);float w=(h-l)/l*.5f;for(int k=0;k<3;k++){p[3*i+k]+=d[k]*w*(im[i]>0);p[3*j+k]-=d[k]*w*(im[j]>0);}}}
  }
  for(int it=0;it<iters;it++){
   for(int c=0;c<ne;c++){int a=e[2*c],b=e[2*c+1];float w=im[a]+im[b];if(w<=0)continue;float d[3],l=0;for(int k=0;k<3;k++){d[k]=p[3*b+k]-p[3*a+k];l+=d[k]*d[k];}l=sqrtf(l)+1e-9f;float m=(l-L[c])/l*K[c]/w;for(int k=0;k<3;k++){p[3*a+k]+=d[k]*m*im[a];p[3*b+k]-=d[k]*m*im[b];}}
   for(int i=0;i<n;i++){if(im[i]<=0)continue;float*q=&p[3*i];float d=G.at(q)-thick;bool hit=false;
    if(d<0){float h=gc*.7f,gr[3],l=0;for(int k=0;k<3;k++){float a[3]={q[0],q[1],q[2]},b[3]={q[0],q[1],q[2]};a[k]+=h;b[k]-=h;gr[k]=G.at(a)-G.at(b);l+=gr[k]*gr[k];}l=sqrtf(l)+1e-9f;for(int k=0;k<3;k++)q[k]-=gr[k]/l*d;hit=true;}
    if(q[2]<floorz){q[2]=floorz;hit=true;}
    if(fabsf(q[0])>2.04f){q[0]=q[0]>0?2.04f:-2.04f;hit=true;}   // spijlen
    if(hit)for(int k=0;k<2;k++)q[k]-=(q[k]-x[3*i+k])*fric;}
  }
  for(int i=0;i<n;i++)for(int k=0;k<3;k++){if(im[i]>0){v[3*i+k]=std::min(.08f,std::max(-.08f,p[3*i+k]-x[3*i+k]));x[3*i+k]=p[3*i+k];}}
 }
}
