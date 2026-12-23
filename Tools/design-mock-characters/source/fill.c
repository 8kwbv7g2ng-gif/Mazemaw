// 隠れた所の描き足し：まわりの絵の切れはしを、外から順に写す（exemplar-based inpainting）
// gcc -O3 -march=native -shared -fPIC -o fill.so fill.c -lm
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define R 4
// im: h*w*3 (float), known: 1=絵がある, todo: 1=描き足す, src: 1=写してよい中心
void fill(float*im,unsigned char*known,unsigned char*todo,unsigned char*src,int h,int w,int reach){
  float*C=calloc(h*w,4);for(int i=0;i<h*w;i++)C[i]=known[i];
  int*S=malloc(h*w*sizeof(int)),ns=0;for(int i=0;i<h*w;i++)if(src[i])S[ns++]=i;
  if(!ns)return;
  for(;;){
    int best=-1;float bp=-1;
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){int i=y*w+x;if(!todo[i]||known[i])continue;
      int e=0;if(x&&known[i-1])e=1;if(x<w-1&&known[i+1])e=1;if(y&&known[i-w])e=1;if(y<h-1&&known[i+w])e=1;if(!e)continue;
      float c=0,gx=0,gy=0,nx=0,ny=0;int n=0;
      for(int v=-R;v<=R;v++)for(int u=-R;u<=R;u++){int X=x+u,Y=y+v;if(X<1||Y<1||X>=w-1||Y>=h-1)continue;int j=Y*w+X;n++;
        if(known[j]){c+=C[j];nx+=u;ny+=v;if(known[j-1]&&known[j+1]&&known[j-w]&&known[j+w]){float a=im[3*(j+1)+1]-im[3*(j-1)+1],b=im[3*(j+w)+1]-im[3*(j-w)+1];if(a*a+b*b>gx*gx+gy*gy){gx=a;gy=b;}}}}
      float L=sqrtf(nx*nx+ny*ny)+1e-6f;float d=fabsf(-gy*nx+gx*ny)/L/255.f;
      float p=(c/(n+1e-6f))*(d+.02f);if(p>bp){bp=p;best=i;}}
    if(best<0)break;
    int x=best%w,y=best/w;float bd=1e30f;int bj=-1;
    for(int lim=reach;bj<0&&lim<4*(h+w);lim*=2)for(int k=0;k<ns;k++){int sx=S[k]%w,sy=S[k]/w;int dx=sx-x,dy=sy-y;if(abs(dx)>lim||abs(dy)>lim)continue;
      float d=.12f*sqrtf(dx*dx+dy*dy);
      for(int v=-R;v<=R&&d<bd;v++)for(int u=-R;u<=R;u++){int X=x+u,Y=y+v;if(X<0||Y<0||X>=w||Y>=h)continue;int j=Y*w+X;if(!known[j])continue;int q=(sy+v)*w+sx+u;
        float a=im[3*j]-im[3*q],b=im[3*j+1]-im[3*q+1],c=im[3*j+2]-im[3*q+2];d+=a*a+b*b+c*c;}
      if(d<bd){bd=d;bj=S[k];}}
    if(bj<0)break;
    float c0=C[best]>0?C[best]:0;{float c=0;int n=0;for(int v=-R;v<=R;v++)for(int u=-R;u<=R;u++){int X=x+u,Y=y+v;if(X<0||Y<0||X>=w||Y>=h)continue;n++;if(known[Y*w+X])c+=C[Y*w+X];}c0=c/n;}
    int sx=bj%w,sy=bj/w;
    for(int v=-R;v<=R;v++)for(int u=-R;u<=R;u++){int X=x+u,Y=y+v;if(X<0||Y<0||X>=w||Y>=h)continue;int j=Y*w+X;if(todo[j]&&!known[j]){memcpy(im+3*j,im+3*((sy+v)*w+sx+u),12);known[j]=1;C[j]=c0;}}
  }
  free(C);free(S);
}
