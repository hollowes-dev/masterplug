// Logic simulado para testar engine.c. MODE = opções separadas por espaço; INS = plugins já no canal
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "ax.h"
typedef struct N{const char*role,*desc,*title;Box b;struct N*k[60];int n;struct N*up;int act,arg;const char*nm;}N;
static N *shown[6],*sel;static int nsh;static N *win,*app,*menu,*strip,*hov;static char ins[20][80];static int isOpen,slotI,nv=4,held;static double now;
static int M(const char*s){const char*m=getenv("MODE");return m&&strstr(m,s);}
static N*mk(N*p,const char*r,const char*d,const char*t){N*e=calloc(1,sizeof*e);e->role=r;e->desc=d;e->title=t;e->up=p;e->b.w=80;e->b.h=16;if(p)p->k[p->n++]=e;return e;}
static N*it(N*m,const char*t){N*e=mk(m,"AXMenuItem",0,t);e->b.x=500;return mk(e,"AXMenu",0,0);}
static void leaf(N*m,const char*t){N*s=it(m,t);const char*V[]={"Mono","Stereo","Dual Mono"};for(int i=0;i<3;i++){N*v=mk(s,"AXMenuItem",0,V[i]);v->act=2;v->nm=t;}}
static const char*lab(void){return M("es")?"Módulo de audio":M("pt")?"plug-in de áudio":"audio plug-in";}
static void thin(N*b,double x,double y,double h,int a,int arg){N*e=mk(b,"AXButton",lab(),0);e->b.x=x;e->b.y=y;e->b.h=h;e->act=a;e->arg=arg;}
static void fill(N*b,double x,int trk){b->n=0;mk(b,"AXButton","EQ",0);{N*au=mk(b,"AXGroup","automation",0);au->b.x=x;au->b.y=430;mk(au,"AXCheckBox","bypass",0);mk(au,"AXButton","list",0);}int last=-1;for(int i=0;i<nv;i++)if(*(trk?ins[i]:(i?"":"L")))last=i;for(int i=0;i<=last+1&&i<nv;i++)thin(b,x,199+i*20,1,8,i);if(M("toco"))thin(b,x,200+nv*20,9,trk?1:9,nv);for(int q=0;q<nv;q++){int i=M("bottomUp")?nv-1-q:q;N*e;const char*nm=trk?ins[i]:(i?"":"Limiter");
    if(*nm){e=mk(b,"AXGroup",nm,0);mk(e,"AXCheckBox",M("pt")?"x":"bypass",0);mk(e,"AXButton","open",0);mk(e,"AXButton","list",0);}else{e=mk(b,"AXButton",lab(),0);e->act=trk?1:9;e->arg=i;}e->b.x=x;e->b.y=200+i*20;}}
static void lay(N*m,int d);
int ax_open(void){if(M("fechado"))return APP_NONE;if(M("negado"))return APP_DENIED;char*s=getenv("INS");if(s){char b[500];snprintf(b,500,"%s",s);int i=0;for(char*p=b;p&&i<20;i++){char*q=strchr(p,',');if(q)*q++=0;strcpy(ins[i],p);p=q;}}held=M("cmd")?20:0;
  app=mk(0,"AXApplication",0,0);win=mk(0,"AXWindow",0,"Musica");mk(win,"AXGroup","Control Bar",0);if(M("semInsp"))mk(win->k[0],"AXCheckBox","Inspector",0);else{N*g=mk(win,"AXGroup",M("pt")?"Inspetor":"Inspector",0);g->b.w=220;N*l=mk(g,"AXList",0,0);N*o=mk(mk(l,"AXGroup","out",0),"AXLayoutItem",0,0);fill(o,120,0);if(!M("soSaida")){strip=mk(mk(l,"AXGroup","trk",0),"AXLayoutItem",0,0);fill(strip,20,1);}}
  menu=mk(0,"AXMenu",0,0);mk(menu,"AXMenuItem",0,"No Plug-in");N*r=it(menu,"Recent");leaf(r,"Compressor");mk(menu,"AXMenuItem",0,0);N*a=it(menu,"Audio Units"),*x=it(a,"FabFilter");leaf(x,"FF Pro-C 2");leaf(x,"FF Pro-Q 2");leaf(x,"FF Pro-Q 3");x=it(a,"Slate Digital");leaf(x,"Compressor");N*d=it(menu,"Dynamics");leaf(d,"Compressor");leaf(d,"Limiter");
  lay(menu,0);return APP_OK;}
int ax_kids(El e,El*o,int m){N*n=(N*)e;if(!n)return 0;if(M("lazy")&&!strcmp(n->role,"AXMenu")&&n->up&&n->up->up==menu&&hov!=n->up)return 0;int c=0;for(;c<n->n&&c<m;c++)o[c]=n->k[c];if(isOpen&&c<m&&(M("anc")?n==strip->up:(n->act==1&&n->arg==slotI&&n->b.h>2)))o[c++]=menu;return c;}
int ax_windows(El*o,int m){(void)m;o[0]=win;return 1;}
int ax_str(El e,const char*a,char*b,int n){N*x=(N*)e;const char*s=!strcmp(a,"AXRole")?x->role:!strcmp(a,"AXTitle")?x->title:x->desc;snprintf(b,n,"%s",s?s:"");return *b!=0;}
int ax_num(El e,const char*a){return !strcmp(a,"AXSelected")&&!M("semSel")&&(N*)e==sel&&isOpen;}
int ax_box(El e,Box*b){*b=((N*)e)->b;return 1;}
static void op(N*x){if(held)fprintf(stderr,"CMD ");isOpen=1;slotI=x->arg;shown[0]=menu;nsh=1;sel=0;}
static int depth(N*m){for(int i=0;i<nsh;i++)if(shown[i]==m)return i;return -1;}
static void lay(N*m,int d){for(int i=0;i<m->n;i++){m->k[i]->b.x=500+d*200;m->k[i]->b.y=1000+i*20;m->k[i]->b.w=180;if(m->k[i]->n)lay(m->k[i]->k[0],d+1);}}
static void openSub(N*x){int d=depth(x->up);if(d<0)return;sel=x;nsh=d+1;if(x->n){shown[nsh++]=x->k[0];}}
static void pickIt(N*x){fprintf(stderr,"[%d:%s/%s] ",slotI,x->nm,x->title);strcpy(ins[slotI],x->nm);isOpen=0;now+=M("lento")?6000:40;fill(strip,20,1);}
int ax_press(El e){N*x=(N*)e;if(x->act==8)fprintf(stderr,"FIO ");if(x->act==9)fprintf(stderr,"SAIDA ");if(x->act==1&&!M("semMenu")&&!M("semPress"))op(x);if(isOpen&&x->up&&!strcmp(x->role,"AXMenuItem")){if(M("ignora"))return 0;if(M("some")){isOpen=0;return 0;}if(x->n){openSub(x);return 0;}if(M("carbon")&&depth(x->up)<0)return 0;if(x->act==2)pickIt(x);}return 0;}
El ax_app(void){return app;}El ax_focus(void){return 0;}El ax_parent(El e){return((N*)e)->up;}El ax_at(double x,double y){if(!isOpen||M("semAt")||x<500)return 0;int d=(x-500)/200,i=(y-1000)/20;return d<nsh&&i>=0&&i<shown[d]->n?shown[d]->k[i]:0;}
void ax_key(int c){if(!isOpen)return;if(c==125){N*m=shown[nsh-1];int i=-1;for(int j=0;j<m->n;j++)if(m->k[j]==sel)i=j;if(i<0&&sel&&sel->up!=m)for(int j=0;j<nsh;j++)if(sel->up==shown[j]){m=shown[j];nsh=j+1;for(int q=0;q<m->n;q++)if(m->k[q]==sel)i=q;}sel=m->k[(i+1)%m->n];}if(c==124&&sel&&sel->n){openSub(sel);sel=sel->k[0]->k[0];}if(c==36&&sel&&sel->act==2)pickIt(sel);if(c==53)isOpen=0;}
void ax_cursor(double*x,double*y){*x=*y=1;}El ax_opened(void){return 0;}void ax_clear(void){}
int ax_same(El a,El b){return a==b;}void ax_front(void){}void ax_cancel(El m){(void)m;isOpen=0;fprintf(stderr,"cancel ");}void ax_escape(void){isOpen=0;}int ax_held(void){return held;}
void ax_click(double x,double y){if(isOpen){N*e=(N*)ax_at(x,y);if(e&&e->act==2)pickIt(e);return;}if(M("semMenu")||x>110)return;for(int i=0;i<strip->n;i++)if(strip->k[i]->act==1&&y>=strip->k[i]->b.y&&y<strip->k[i]->b.y+20){fprintf(stderr,"clique ");op(strip->k[i]);}}
void ax_hover(double x,double y){(void)x;for(int i=0;i<menu->n;i++)if(y>=menu->k[i]->b.y&&y<menu->k[i]->b.y+20)hov=menu->k[i];N*e=(N*)ax_at(x,y);if(e)openSub(e);}
void ax_wait(int ms){now+=ms;if(held)held--;}double ax_ms(void){return now;}
