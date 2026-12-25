// Logic simulado para testar engine.c. MODE = opções separadas por espaço; INS = plugins já no canal
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "ax.h"
typedef struct N{const char*role,*desc,*title;Box b;struct N*k[60];int n;struct N*up;int act,arg;const char*nm;}N;
static N *win,*app,*menu,*strip,*hov;static char ins[20][80];static int isOpen,slotI,nv=4,held;static double now;
static int M(const char*s){const char*m=getenv("MODE");return m&&strstr(m,s);}
static N*mk(N*p,const char*r,const char*d,const char*t){N*e=calloc(1,sizeof*e);e->role=r;e->desc=d;e->title=t;e->up=p;e->b.w=80;e->b.h=16;if(p)p->k[p->n++]=e;return e;}
static N*it(N*m,const char*t){N*e=mk(m,"AXMenuItem",0,t);e->b.x=500;return mk(e,"AXMenu",0,0);}
static void leaf(N*m,const char*t){N*s=it(m,t);const char*V[]={"Mono","Stereo","Dual Mono"};for(int i=0;i<3;i++){N*v=mk(s,"AXMenuItem",0,V[i]);v->act=2;v->nm=t;}}
static void fill(N*b,double x,int trk){b->n=0;mk(b,"AXButton","EQ",0);for(int q=0;q<nv;q++){int i=M("bottomUp")?nv-1-q:q;N*e;const char*nm=trk?ins[i]:(i?"":"Limiter");
    if(*nm){e=mk(b,"AXGroup",nm,0);mk(e,"AXCheckBox","bypass",0);}else{e=mk(b,"AXButton",M("es")?"Módulo de audio":"audio plug-in",0);e->act=trk?1:9;e->arg=i;}e->b.x=x;e->b.y=200+i*20;}}
int ax_open(void){if(M("fechado"))return APP_NONE;if(M("negado"))return APP_DENIED;char*s=getenv("INS");if(s){char b[500];snprintf(b,500,"%s",s);int i=0;for(char*p=b;p&&i<20;i++){char*q=strchr(p,',');if(q)*q++=0;strcpy(ins[i],p);p=q;}}held=M("cmd")?20:0;
  app=mk(0,"AXApplication",0,0);win=mk(0,"AXWindow",0,"Musica");mk(win,"AXGroup","Control Bar",0);if(!M("semInsp")){N*g=mk(win,"AXGroup","Inspector",0);g->b.w=220;N*l=mk(g,"AXList",0,0);N*o=mk(mk(l,"AXGroup","out",0),"AXLayoutItem",0,0);fill(o,120,0);if(!M("soSaida")){strip=mk(mk(l,"AXGroup","trk",0),"AXLayoutItem",0,0);fill(strip,20,1);}}
  menu=mk(0,"AXMenu",0,0);mk(menu,"AXMenuItem",0,"No Plug-in");N*r=it(menu,"Recent");leaf(r,"Compressor");N*a=it(menu,"Audio Units"),*x=it(a,"FabFilter");leaf(x,"FF Pro-C 2");leaf(x,"FF Pro-Q 2");leaf(x,"FF Pro-Q 3");x=it(a,"Slate Digital");leaf(x,"Compressor");N*d=it(menu,"Dynamics");leaf(d,"Compressor");leaf(d,"Limiter");
  for(int i=0;i<menu->n;i++)menu->k[i]->b.y=1000+i*20;return APP_OK;}
int ax_kids(El e,El*o,int m){N*n=(N*)e;if(!n)return 0;if(M("lazy")&&!strcmp(n->role,"AXMenu")&&n->up&&n->up->up==menu&&hov!=n->up)return 0;int c=0;for(;c<n->n&&c<m;c++)o[c]=n->k[c];if(n==app&&isOpen&&c<m)o[c++]=menu;return c;}
int ax_windows(El*o,int m){(void)m;o[0]=win;return 1;}
int ax_str(El e,const char*a,char*b,int n){N*x=(N*)e;const char*s=!strcmp(a,"AXRole")?x->role:!strcmp(a,"AXTitle")?x->title:x->desc;snprintf(b,n,"%s",s?s:"");return *b!=0;}
int ax_box(El e,Box*b){*b=((N*)e)->b;return 1;}
static void op(N*x){if(held)fprintf(stderr,"CMD ");isOpen=1;slotI=x->arg;}
int ax_press(El e){N*x=(N*)e;if(x->act==9)fprintf(stderr,"SAIDA ");if(x->act==1&&!M("semMenu")&&!M("semPress"))op(x);if(x->act==2&&isOpen){fprintf(stderr,"[%d:%s/%s] ",slotI,x->nm,x->title);strcpy(ins[slotI],x->nm);isOpen=0;now+=M("lento")?6000:40;fill(strip,20,1);}return 0;}
El ax_app(void){return app;}El ax_focus(void){return 0;}El ax_parent(El e){return((N*)e)->up;}El ax_at(double x,double y){(void)x;(void)y;return 0;}El ax_opened(void){return 0;}void ax_clear(void){}
int ax_same(El a,El b){return a==b;}void ax_front(void){}void ax_cancel(El m){(void)m;isOpen=0;fprintf(stderr,"cancel ");}void ax_escape(void){isOpen=0;}int ax_held(void){return held;}
void ax_click(double x,double y){if(M("semMenu")||x>110)return;for(int i=0;i<strip->n;i++)if(strip->k[i]->act==1&&y>=strip->k[i]->b.y&&y<strip->k[i]->b.y+20){fprintf(stderr,"clique ");op(strip->k[i]);}}
void ax_hover(double x,double y){(void)x;for(int i=0;i<menu->n;i++)if(y>=menu->k[i]->b.y&&y<menu->k[i]->b.y+20)hov=menu->k[i];}
void ax_wait(int ms){now+=ms;if(held)held--;}double ax_ms(void){return now;}
