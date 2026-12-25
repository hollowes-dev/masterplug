// Acessibilidade do macOS. As declarações são escritas aqui para compilar sem o SDK da Apple.
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <time.h>
#include <stdint.h>
#include "ax.h"
typedef const void *CF;typedef long Idx;typedef struct{double x,y;}Pt;typedef unsigned char B;
extern CF CFStringCreateWithCString(CF,const char*,uint32_t);extern B CFStringGetCString(CF,char*,Idx,uint32_t);
extern unsigned long CFGetTypeID(CF),CFStringGetTypeID(void),CFArrayGetTypeID(void);extern CF CFRetain(CF);extern void CFRelease(CF);extern B CFEqual(CF,CF);
extern Idx CFArrayGetCount(CF);extern CF CFArrayGetValueAtIndex(CF,Idx);
extern unsigned long CFNumberGetTypeID(void),CFBooleanGetTypeID(void);extern B CFBooleanGetValue(CF),CFNumberGetValue(CF,Idx,void*);extern CF CFRunLoopGetCurrent(void);extern void CFRunLoopAddSource(CF,CF,CF);extern int32_t CFRunLoopRunInMode(CF,double,B);
extern const CF kCFRunLoopDefaultMode,kCFBooleanTrue;
extern CF AXUIElementCreateApplication(int),AXUIElementCreateSystemWide(void);extern int32_t AXUIElementCopyAttributeValue(CF,CF,CF*);
extern int32_t AXUIElementSetAttributeValue(CF,CF,CF),AXUIElementPerformAction(CF,CF),AXUIElementSetMessagingTimeout(CF,float),AXUIElementCopyElementAtPosition(CF,float,float,CF*);
extern B AXValueGetValue(CF,uint32_t,void*);typedef void(*Cb)(CF,CF,CF,void*);extern int32_t AXObserverCreate(int,Cb,CF*),AXObserverAddNotification(CF,CF,CF,void*);extern CF AXObserverGetRunLoopSource(CF);
extern CF CGEventCreateMouseEvent(CF,uint32_t,Pt,uint32_t),CGEventCreateKeyboardEvent(CF,uint16_t,B);extern void CGEventSetFlags(CF,uint64_t),CGEventSetIntegerValueField(CF,uint32_t,int64_t),CGEventPost(uint32_t,CF),CGEventPostToPid(int,CF);extern uint64_t CGEventSourceFlagsState(int32_t);
extern CF CGEventCreate(CF);extern Pt CGEventGetLocation(CF);extern int proc_listallpids(void*,int),proc_pidpath(int,void*,uint32_t);
#define U8 0x08000100
static CF app,opened;static int pid;
static CF S(const char *s){static struct{const char*k;CF v;}c[24];static int n;for(int i=0;i<n;i++)if(!strcmp(c[i].k,s))return c[i].v;CF v=CFStringCreateWithCString(0,s,U8);if(n<24){c[n].k=s;c[n++].v=v;}return v;}
static CF get(CF e,const char *a){CF v=0;if(!e||AXUIElementCopyAttributeValue(e,S(a),&v))return 0;return v;}
static void onMenu(CF o,CF e,CF n,void*x){(void)o;(void)n;(void)x;opened=CFRetain(e);}
int ax_open(void){int p[8192],n=proc_listallpids(p,sizeof p);char b[4096];
  for(int i=0;i<n&&i<8192;i++){if(proc_pidpath(p[i],b,sizeof b)<=0)continue;char *a=strstr(b,"/Logic Pro");if(a&&(a=strstr(a,".app/Contents/MacOS/"))&&!strchr(a+20,'/')&&!strncmp(a+20,"Logic Pro",9)){pid=p[i];break;}}
  if(!pid)return APP_NONE;app=AXUIElementCreateApplication(pid);AXUIElementSetMessagingTimeout(AXUIElementCreateSystemWide(),3.0f);
  CF v=0;int32_t e=AXUIElementCopyAttributeValue(app,S("AXRole"),&v);if(e==-25211)return APP_DENIED; // sem permissão
  CF o=0;if(!AXObserverCreate(pid,onMenu,&o)&&o){AXObserverAddNotification(o,app,S("AXMenuOpened"),0);CFRunLoopAddSource(CFRunLoopGetCurrent(),AXObserverGetRunLoopSource(o),kCFRunLoopDefaultMode);}
  return APP_OK;}
static int arr(CF v,El *o,int m){if(!v)return 0;if(CFGetTypeID(v)!=CFArrayGetTypeID()){CFRelease(v);return 0;}Idx n=CFArrayGetCount(v);if(n>m)n=m;for(Idx i=0;i<n;i++)o[i]=CFArrayGetValueAtIndex(v,i);return (int)n;} // o processo dura pouco: a lista fica retida
int ax_kids(El e,El *o,int m){return arr(get(e,"AXChildren"),o,m);}
int ax_windows(El *o,int m){return arr(get(app,"AXWindows"),o,m);}
int ax_str(El e,const char *a,char *b,int n){b[0]=0;CF v=get(e,a);if(!v)return 0;int ok=CFGetTypeID(v)==CFStringGetTypeID()&&CFStringGetCString(v,b,n,U8);if(!ok)b[0]=0;CFRelease(v);return ok&&b[0];}
int ax_num(El e,const char *a){CF v=get(e,a);int r=-1;if(!v)return -1;if(CFGetTypeID(v)==CFBooleanGetTypeID())r=CFBooleanGetValue(v);else if(CFGetTypeID(v)==CFNumberGetTypeID())CFNumberGetValue(v,9,&r);CFRelease(v);return r;}
int ax_box(El e,Box *b){Pt p,s;CF a=get(e,"AXPosition"),c=get(e,"AXSize");int ok=a&&c&&AXValueGetValue(a,1,&p)&&AXValueGetValue(c,2,&s);if(a)CFRelease(a);if(c)CFRelease(c);if(ok){b->x=p.x;b->y=p.y;b->w=s.x;b->h=s.y;}return ok;}
int ax_press(El e){AXUIElementSetMessagingTimeout(e,0.05f);int r=AXUIElementPerformAction(e,S("AXPress"));AXUIElementSetMessagingTimeout(e,0);return r;}
El ax_app(void){return app;}El ax_focus(void){return get(app,"AXFocusedUIElement");}El ax_parent(El e){return get(e,"AXParent");}
El ax_at(double x,double y){CF e=0;return AXUIElementCopyElementAtPosition(app,(float)x,(float)y,&e)?0:e;}
El ax_opened(void){return opened;}void ax_clear(void){opened=0;}
int ax_same(El a,El b){return a&&b&&CFEqual(a,b);}
void ax_front(void){AXUIElementSetAttributeValue(app,S("AXFrontmost"),kCFBooleanTrue);}
void ax_cancel(El m){AXUIElementPerformAction(m,S("AXCancel"));}
void ax_key(int c){for(int d=1;d>=0;d--){CF e=CGEventCreateKeyboardEvent(0,(uint16_t)c,(B)d);CGEventSetFlags(e,0);CGEventPostToPid(pid,e);CFRelease(e);}}
void ax_escape(void){ax_key(53);}
void ax_cursor(double *x,double *y){CF e=CGEventCreate(0);Pt p=CGEventGetLocation(e);CFRelease(e);*x=p.x;*y=p.y;}
int ax_held(void){return (CGEventSourceFlagsState(1)&0x1E0000)!=0;}
static void mouse(uint32_t t,double x,double y){Pt p={x,y};CF e=CGEventCreateMouseEvent(0,t,p,0);CGEventSetFlags(e,0);if(t!=5)CGEventSetIntegerValueField(e,1,1);CGEventPost(0,e);CFRelease(e);}
void ax_click(double x,double y){mouse(5,x,y);ax_wait(15);mouse(1,x,y);ax_wait(25);mouse(2,x,y);}
void ax_hover(double x,double y){mouse(5,x,y);}
void ax_wait(int ms){double t=ax_ms();CFRunLoopRunInMode(kCFRunLoopDefaultMode,ms/1000.0,0);double l=ms-(ax_ms()-t);if(l>0.2)usleep((unsigned)(l*1000));}
double ax_ms(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return t.tv_sec*1e3+t.tv_nsec/1e6;}
