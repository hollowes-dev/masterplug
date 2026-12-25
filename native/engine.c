// Motor rápido do Master Plug: insere plugins no canal selecionado do Logic.
// stdin: uma linha por plugin -> tipo \t formato \t nome \t fabricante \t caminho (separado por \x1f)
// stdout: "PRESS i" logo antes de escolher o plugin, depois uma linha JSON por plugin
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <regex.h>
#include "ax.h"
#define MAXK 1500
typedef struct {El el;Box b;int empty;char name[160];El box;} Slot;
static regex_t RE[3],HELP[3],INSP,BYP,AU,SKIP;
static void rx(regex_t *r,const char *s){if(regcomp(r,s,REG_EXTENDED|REG_ICASE|REG_NOSUB)){fprintf(stderr,"regex\n");exit(3);}}
static int is(regex_t *r,const char *s){return regexec(r,s,0,0,0)==0;}
static void init(void){
  // rótulos lidos dos idiomas do Logic 12 e 13 (inclui português)
  rx(&RE[0],"^ *((a|á)udio[ -]?(plug-?in|fx|effe[ck]te?|effet)s?|(plug-?in|m(o|ó)dulo|module|efecto|effet|efeito) (de )?(a|á)udio) *$");
  rx(&RE[1],"^ *(instrument(o|en)?|software instrument|instrument plug-?in|plug-?in d.instrument|plug-?in de instrumento|input) *$");
  rx(&RE[2],"^ *(midi[ -]?(plug-?in|fx|effe[ck]te?|effet)s?|(plug-?in|m(o|ó)dulo|module|efecto|effet|efeito) (de )?midi) *$");
  rx(&HELP[0],"^ *(audio effect slot|audioeffekt-slot|ranura de efectos de audio|slot d.{1,3}effet audio|slot de efeitos? de (a|á)udio)");
  rx(&HELP[1],"^ *(instrument slot|instrument-slot|ranura de instrumento|slot d.{1,3}instrument|slot de instrumento)");
  rx(&HELP[2],"^ *(midi effect slot|midi-effekt-slot|ranura de efectos midi|slot d.{1,3}effet midi|slot de efeitos? midi)");
  rx(&INSP,"^ *(inspe[ck]?t(or|eur)|ispettore|informationen|infofenster|informaci(o|ó)n) *$");rx(&BYP,"bypass|omitir|ignor|umgeh|inactif|desactivar|desativar");
  rx(&AU,"^ *(audio[ -]units?|au )");rx(&SKIP,"^ *(recent|zuletzt|r(é)cent|no plug|sin plug|search)");}
static int has(const char *s,const char *l){return strstr(s,l)!=0;}
static int boxy(const char *r){return has(r,"Group")||has(r,"Split")||has(r,"Layout")||has(r,"Scroll")||has(r,"List")||has(r,"Unknown")||has(r,"Row")||has(r,"Cell");}
static int slotty(const char *r){return has(r,"Button")||has(r,"Group")||has(r,"PopUp");}
// só letras e números, sem acento, minúsculas
static void norm(const char *s,char *o,int n){static const char L1[]="aaaaaaaceeeeiiiidnooooo/ouuuuypsaaaaaaaceeeeiiiidnooooo/ouuuuypy";int k=0;const unsigned char *p=(const unsigned char*)s;
  while(*p&&k<n-1){unsigned c=*p++;if(c<128){if(c>='A'&&c<='Z')c+=32;if((c>='a'&&c<='z')||(c>='0'&&c<='9'))o[k++]=c;}else if(c==0xC3&&*p){int i=*p++-0x80;if(i>=0&&i<64&&L1[i]!='/')o[k++]=L1[i];}else while((*p&0xC0)==0x80)p++;}
  o[k]=0;}
static void esc(const char *s){putchar('"');for(;*s;s++){unsigned char c=*s;if(c=='"'||c=='\\')printf("\\%c",c);else if(c<32)printf("\\u%04x",c);else putchar(c);}putchar('"');}

static int openInsp(void){static El q[200],k[MAXK];static int d[200];int h=0,t=ax_windows(q,40),n=0;for(int i=0;i<t;i++)d[i]=0;char r[64],s[160];
  while(h<t&&n++<60){El e=q[h];int dd=d[h++],c=ax_kids(e,k,MAXK);for(int i=0;i<c;i++){ax_str(k[i],"AXRole",r,64);
      if(has(r,"CheckBox")&&((ax_str(k[i],"AXDescription",s,160)&&is(&INSP,s))||(ax_str(k[i],"AXTitle",s,160)&&is(&INSP,s)))){if(ax_num(k[i],"AXValue")!=0)return 0;ax_press(k[i]);return 1;}
      if(dd<3&&t<200&&(has(r,"Group")||has(r,"Toolbar")||has(r,"Split"))){q[t]=k[i];d[t++]=dd+1;}}}
  return 0;}
static int inspector(El *out){static El q[800],k[MAXK];static int d[800];int h=0,t=ax_windows(q,40),n=0;for(int i=0;i<t;i++)d[i]=0;
  while(h<t&&n++<160){El e=q[h];int dd=d[h++],c=ax_kids(e,k,MAXK);char r[64],s[160];
    for(int i=0;i<c;i++){ax_str(k[i],"AXRole",r,64);if(!boxy(r))continue;if(ax_str(k[i],"AXDescription",s,160)&&is(&INSP,s)){*out=k[i];return 1;}
      if(dd<4&&t<800){q[t]=k[i];d[t++]=dd+1;}}}
  return 0;}
// plugin ocupado: grupo com uma caixa (bypass) e dois botões (abrir e lista). "automation" e os envios têm só um botão
static int bypass(El g){El k[60];int c=ax_kids(g,k,60),box=0,bt=0;char s[64];for(int i=0;i<c;i++){ax_str(k[i],"AXRole",s,64);box+=!strcmp(s,"AXCheckBox");bt+=!strcmp(s,"AXButton");}return box&&bt>1;}
// O Logic desenha um botão de 1 px acima de cada plugin com o mesmo rótulo de um slot vazio, e às vezes um botão baixo (9 a 11 px) no fim.
// O de 1 px nunca serve; o baixo só serve quando não há slot de altura normal.
static int grab(El e,int kind,Slot *o,int n,El *k,int c){int m=0;char r[64],s[200];
  for(int i=0;i<c&&m<n;i++){ax_str(k[i],"AXRole",r,64);if(!slotty(r))continue;int d=ax_str(k[i],"AXDescription",s,200),em=d&&is(&RE[kind],s);
    int group=has(r,"Group");if(group&&bypass(k[i]))em=0;else if(!em){char h[200];if(group||!ax_str(k[i],"AXHelp",h,200)||!is(&HELP[kind],h))continue;em=1;}
    Slot *z=&o[m];if(!ax_box(k[i],&z->b)||z->b.h<6)continue;z->el=k[i];z->empty=em?(z->b.h<12?2:1):0;z->box=e;snprintf(z->name,160,"%s",s);m++;}
  return m;}
static int cmp(const void*a,const void*b){double x=((Slot*)a)->b.y-((Slot*)b)->b.y;return x<0?-1:x>0;}
// só o canal mais à esquerda (a faixa selecionada), de cima para baixo
static int left(Slot *o,int n){if(!n)return 0;double x=1e9;for(int i=0;i<n;i++)if(o[i].b.x<x)x=o[i].b.x;int m=0;for(int i=0;i<n;i++)if(o[i].b.x-x<30)o[m++]=o[i];qsort(o,m,sizeof(Slot),cmp);return m;}
static int slots(El root,int kind,Slot *o,int max){static El q[900],k[MAXK];static int d[900];int h=0,t=1,n=0,m=0;q[0]=root;d[0]=0;char r[64];
  while(h<t&&n++<220){El e=q[h];int dd=d[h++],c=ax_kids(e,k,MAXK);int g=grab(e,kind,o+m,max-m,k,c);if(g){m+=g;continue;}
    if(dd<8)for(int i=0;i<c&&t<900;i++){ax_str(k[i],"AXRole",r,64);if(boxy(r)){q[t]=k[i];d[t++]=dd+1;}}}
  return left(o,m);}
// primeiro slot livre depois do último plugin; o botão baixo do fim só entra quando não sobra outro
static int pick(Slot *l,int n){for(int lo=1;lo<=2;lo++){int i=n-1;while(i>=0&&l[i].empty!=lo)i--;if(i<0)continue;if(lo==1)while(i>0&&l[i-1].empty==1)i--;return i;}return -1;}

static int isMenu(El e){char r[64];return e&&ax_str(e,"AXRole",r,64)&&!strcmp(r,"AXMenu");}
static El subOf(El e){El k[200];int c=ax_kids(e,k,200);for(int i=0;i<c;i++)if(isMenu(k[i]))return k[i];return 0;}
static int filled(El m){El k[2];return m&&ax_kids(m,k,2)>0;}
// é o menu de plugins? (um canal tem dezenas de outros menus)
static void title(El e,char *s,int n){if(!ax_str(e,"AXTitle",s,n))s[0]=0;}
static int kindNow;
static int root(El m){static El k[MAXK];if(!isMenu(m))return 0;int c=ax_kids(m,k,MAXK),subs=0;char t[200];for(int i=0;i<c;i++){title(k[i],t,200);if(is(&AU,t))return 1;}
  if(kindNow==0||c<3)return 0;for(int i=0;i<c;i++)subs+=subOf(k[i])!=0;return subs>2;}
static El under(El e){static El k[MAXK];int c=ax_kids(e,k,MAXK);for(int i=0;i<c;i++)if(root(k[i]))return k[i];return 0;}
// o menu fica pendurado no slot ou em um dos seus ancestrais
static El findMenu(Slot *s){El m;El e=s->el;for(int i=0;i<8&&e;i++){if((m=under(e)))return m;e=ax_parent(e);}
  if((m=under(ax_app())))return m;El o=ax_opened();for(int i=0;i<12&&o;i++){if(root(o))return o;o=ax_parent(o);}
  o=ax_focus();for(int i=0;i<12&&o;i++){if(root(o))return o;o=ax_parent(o);}
  o=ax_at(s->b.x+s->b.w/2,s->b.y+s->b.h/2);for(int i=0;i<12&&o;i++){if(root(o))return o;o=ax_parent(o);}return 0;}
static El waitMenu(Slot *s,int ms){double t=ax_ms();do{El m=findMenu(s);if(m)return m;ax_wait(8);}while(ax_ms()-t<ms);return 0;}
static int items(El m,El *k,int max){return ax_kids(m,k,max);}
static El sub(El it){El m=subOf(it);if(!m)return 0;if(filled(m))return m;Box b;if(ax_box(it,&b))ax_hover(b.x+12,b.y+b.h/2);for(int i=0;i<60;i++){ax_wait(10);if(filled(m)||filled(m=subOf(it)))return m;if(!m)return 0;}return 0;}
static char want[160],maker[160];
static int score(const char *t){char n[200],a[400];norm(t,n,200);if(!*n)return 0;if(!strcmp(n,want))return 9;
  if(*maker){snprintf(a,400,"%s%s",maker,want);if(!strcmp(n,a))return 8;snprintf(a,400,"%s%s",want,maker);if(!strcmp(n,a))return 8;snprintf(a,400,"%s%s",maker,n);if(!strcmp(a,want))return 8;}
  int w=strlen(want),l=strlen(n);return w>3&&l>w&&l-w<=4&&!strcmp(n+l-w,want)?5:0;}
static char P[4][200];static int PN;static El CH[6];static int CN; // itens do menu até o formato escolhido
static El match(El m){El k[MAXK],b=0;int c=items(m,k,MAXK),s=0;char t[200];for(int i=0;i<c;i++){title(k[i],t,200);int v=score(t);if(v>s){s=v;b=k[i];snprintf(P[PN],200,"%s",t);}}if(b){PN++;CH[CN++]=b;}return b;}
static El byPath(El m,char *path){char tmp[700];snprintf(tmp,700,"%s",path);char *sv=0,*p=strtok_r(tmp,"\x1f",&sv);PN=0;CN=0;El it=0;
  while(p&&PN<4){if(it){m=sub(it);if(!m)return 0;}El k[MAXK];int c=items(m,k,MAXK);it=0;char t[200];for(int i=0;i<c;i++){title(k[i],t,200);if(!strcmp(t,p)){it=k[i];break;}}if(!it)return 0;CH[CN++]=it;snprintf(P[PN++],200,"%s",p);p=strtok_r(0,"\x1f",&sv);}
  return it;}
static El search(El menu){El k[400];int c=items(menu,k,400);char t[200];PN=CN=0;El hit;
  if(!*maker&&kindNow&&(hit=match(menu)))return hit;
  for(int pass=0;pass<2;pass++)for(int i=0;i<c;i++){title(k[i],t,200);if(!*t||is(&SKIP,t))continue;int au=is(&AU,t);if((au!=0)!=((*maker!=0)==(pass==0)))continue;if(au&&!*maker)continue;
    El m=sub(k[i]);if(!m)continue;PN=0;snprintf(P[PN++],200,"%s",t);CH[0]=k[i];CN=1;
    if(!au){if((hit=match(m)))return hit;continue;}
    static El q[MAXK];int n=items(m,q,MAXK);char u[200],z[200];
    for(int near=2;near>=0;near--)for(int j=0;j<n;j++){title(q[j],u,200);norm(u,z,200);if(!*z)continue;int v=!strcmp(z,maker)?2:(strstr(z,maker)||strstr(maker,z))?1:0;if(v!=near)continue;
      El mm=sub(q[j]);if(!mm)continue;PN=1;snprintf(P[PN++],200,"%s",u);CH[1]=q[j];CN=2;if((hit=match(mm)))return hit;}
    PN=1;CN=1;if((hit=match(m)))return hit;}
  if(!*maker&&!kindNow){PN=CN=0;return match(menu);}return 0;}
static El variant(El it,const char *v){El m=sub(it);if(!m)return it;El k[60],first=0;int c=items(m,k,60);char t[100],n[100];
  for(int i=0;i<c;i++){title(k[i],t,100);norm(t,n,100);if(!*n)continue;if(!first)first=k[i];
    if((!strcmp(v,"mono")&&!strcmp(n,"mono"))||(!strcmp(v,"stereo")&&(!strcmp(n,"stereo")||!strcmp(n,"estereo")))||(!strcmp(v,"dual")&&(!strncmp(n,"dual",4)||!strncmp(n,"dop",3)||!strncmp(n,"dob",3))))return k[i];}
  return first?first:it;}
// --- escolher o item. Conforme o macOS e o Logic, um jeito funciona e outro é ignorado; o app guarda o que deu certo
static int mid(El e,double *x,double *y){Box b;if(!ax_box(e,&b)||b.w<3||b.h<3)return 0;*x=b.x+b.w/2;*y=b.y+b.h/2;return 1;}
static int onScreen(El e){double x,y;return mid(e,&x,&y)&&ax_same(ax_at(x,y),e);}
static int selected(El e){return ax_num(e,"AXSelected")==1;}
static int until(int(*f)(El),El e,int ms){double t=ax_ms();do{if(f(e))return 1;ax_wait(6);}while(ax_ms()-t<ms);return 0;}
static void fire(int i){printf("PRESS %d\n",i);fflush(stdout);}
// 1: aciona direto  2: abre cada submenu e aciona  3: mouse, como a pessoa faria  4: setas do teclado
static int choose(int how,int i){int n=CN;double x,y,mx=0,my=0;El leaf=CH[n-1];
  if(how==1){fire(i);ax_press(leaf);return 1;}
  if(how==2){for(int j=0;j<n-1;j++)if(!onScreen(CH[j+1])){ax_press(CH[j]);until(onScreen,CH[j+1],300);}fire(i);ax_press(leaf);return 1;}
  if(how==3){ax_cursor(&mx,&my);int ok=0;for(int j=0;j<n;j++){if((!until(onScreen,CH[j],j?500:150)&&(!j||!selected(CH[j-1])))||!mid(CH[j],&x,&y))break;ax_hover(x-3,y);ax_wait(8);ax_hover(x,y);if(j==n-1)ok=1;}
    if(ok){ax_wait(25);if(ax_same(ax_at(x,y),leaf)||selected(leaf)){fire(i);ax_click(x,y);ax_hover(mx,my);return 1;}}ax_hover(mx,my);return 0;}
  // só confirma com Enter depois de ver o item certo marcado em cada nível
  for(int j=0;j<n;j++){if(j)ax_key(124);int hit=until(selected,CH[j],j?250:20);for(int z=0;z<140&&!hit;z++){ax_key(125);hit=until(selected,CH[j],z?14:60);}if(!hit)return 0;}
  fire(i);ax_key(36);return 1;}
static void closeMenu(El m){if(m)ax_cancel(m);ax_wait(20);ax_escape();}
static double T;static void head(int i,const char *st){printf("{\"i\":%d,\"st\":\"%s\",\"ms\":%d",i,st,(int)(ax_ms()-T));}
static int stop(int i,const char *st){head(i,st);printf("}\n");fflush(stdout);return 1;}
static int used(Slot *l,int n){int u=0;for(int i=0;i<n;i++)u+=!l[i].empty;return u;}

static const char *order="1234";
static int insert(int i,char **f,El *insp){static Slot l[200],z2[200];static El k[MAXK];int kind=!strcmp(f[0],"inst")?1:!strcmp(f[0],"midi")?2:0;T=ax_ms();
  norm(f[2],want,160);norm(f[3],maker,160);
  kindNow=kind;
  if(!*insp&&!inspector(insp)){if(openInsp())for(int w=0;w<60&&!inspector(insp);w++)ax_wait(25);if(!*insp)return stop(i,"noinspector");}
  int n=slots(*insp,kind,l,200);if(!n){if(!inspector(insp))return stop(i,"noinspector");n=slots(*insp,kind,l,200);}
  if(!n)return stop(i,"nostrip");
  Box ib;if(ax_box(*insp,&ib)&&ib.w>100&&l[0].b.x>ib.x+ib.w/2)return stop(i,"full");
  int s=pick(l,n);if(s<0)return stop(i,"full");
  for(int w=0;w<600&&ax_held();w++)ax_wait(5);
  double tm=ax_ms();ax_clear();ax_press(l[s].el);El m=waitMenu(&l[s],1500);
  if(!m){Box wb=l[s].b;El at=ax_at(wb.x+wb.w/2,wb.y+wb.h/2);if(!at||ax_same(at,l[s].el)||ax_same(ax_parent(at),l[s].el)){ax_front();ax_wait(30);ax_click(wb.x+wb.w/2,wb.y+wb.h/2);m=waitMenu(&l[s],1500);}}
  if(!m){ax_escape();return stop(i,"nomenu");}
  double t2=ax_ms();El it=*f[4]?byPath(m,f[4]):0;if(!it)it=search(m);if(!it){closeMenu(m);return stop(i,"notfound");}
  El lf=variant(it,f[1]);if(lf!=it)CH[CN++]=lf;double t3=ax_ms();int u=used(l,n);El w[60];int wins=ax_windows(w,60);
  int ok=0,way=0,fired=0;char nw[160]="",tried[8]="";double t4=ax_ms();
  for(const char *o=order;*o&&!ok;o++){
    if(!m){ // o menu fechou sem inserir: abre de novo e refaz o caminho
      ax_clear();ax_press(l[s].el);m=waitMenu(&l[s],1500);if(!m)break;char pt[820]="";for(int j=0;j<PN;j++){strcat(pt,j?"\x1f":"");strcat(pt,P[j]);}
      it=byPath(m,pt);if(!it)break;lf=variant(it,f[1]);if(lf!=it)CH[CN++]=lf;}
    way=*o-'0';strncat(tried,o,1);double a=ax_ms();int done=choose(way,i);fired|=done;
    if(!done){if(!findMenu(&l[s]))m=0;continue;}
    double idle=ax_ms();int open=1;
    while(ax_ms()-a<20000){ax_wait(6);double q=ax_ms();int c=ax_kids(l[s].box,k,MAXK),g=c>0?left(z2,grab(l[s].box,kind,z2,200,k,c)):0;
      if(!g){El z;if(inspector(&z)){*insp=z;g=slots(z,kind,z2,200);if(!g&&kind){ok=1;break;}}}
      if(used(z2,g)>u){ok=1;if(s<g)snprintf(nw,160,"%s",z2[s].name);break;}
      if(!g||ax_ms()-q>400){idle=ax_ms();continue;} // Logic ocupado: está carregando o plugin
      if(open&&ax_ms()-a>120)open=findMenu(&l[s])!=0;
      if(open&&ax_ms()-a>450)break;                 // o menu continua aberto: este jeito foi ignorado
      if(!open&&ax_windows(w,60)>wins)continue;     // abriu uma janela (autorização, por exemplo): só espera
      if(!open&&ax_ms()-idle>1300)break;}
    m=open?m:0;
    if(done&&!m&&!ok&&l[s].empty==2)break;}         // canal cheio: o novo pode estar fora da vista, repetir duplicaria
  if(!ok&&m)closeMenu(m);
  if(!fired)return stop(i,"naoescolheu");
  head(i,"ok");printf(",\"ok\":%s,\"menu\":%d,\"busca\":%d,\"carga\":%d,\"nw\":",ok?"true":"false",(int)(t2-tm),(int)(t3-t2),(int)(ax_ms()-t4));esc(nw);printf(",\"way\":%d,\"tried\":\"%s\",\"path\":[",way,tried);
  for(int j=0;j<PN;j++){if(j)putchar(',');esc(P[j]);}printf("]}\n");fflush(stdout);return !ok;}

// retrato do canal e do menu, sem inserir nada
static void dump(void){El in=0;static El q[900],k[MAXK];static int d[900];char r[64],s[160],t[160],h[160];int H=0,T2=1,n=0;
  if(!inspector(&in)){printf("sem inspector\n");int c=ax_windows(k,40);for(int i=0;i<c;i++){title(k[i],t,160);printf("janela %s\n",t);El g[200];int m=ax_kids(k[i],g,200);for(int j=0;j<m;j++){ax_str(g[j],"AXRole",r,64);ax_str(g[j],"AXDescription",s,160);printf("  %s | %s\n",r,s);}}return;}
  q[0]=in;d[0]=0;while(H<T2&&n<400){El e=q[H];int dd=d[H++],c=ax_kids(e,k,MAXK);printf("nivel %d, %d itens\n",dd,c);
    for(int i=0;i<c&&n<400;i++,n++){Box b={0,0,0,0};ax_str(k[i],"AXRole",r,64);ax_str(k[i],"AXDescription",s,160);title(k[i],t,160);ax_str(k[i],"AXHelp",h,40);ax_box(k[i],&b);printf("  %s | %s | %s | %s | %.0f,%.0f %.0fx%.0f\n",r,s,t,h,b.x,b.y,b.w,b.h);if(dd<8&&T2<900&&boxy(r)){q[T2]=k[i];d[T2++]=dd+1;}}}
  static Slot l[200];n=slots(in,0,l,200);int p=pick(l,n);printf("slots %d, escolhido %d\n",n,p);if(p<0)return;
  ax_front();double a=ax_ms();ax_clear();ax_press(l[p].el);El m=waitMenu(&l[p],2500);printf("menu %s em %d ms\n",m?"lido":"NAO lido",(int)(ax_ms()-a));
  El e=l[p].el;for(int i=0;i<8&&e;i++){int c=ax_kids(e,k,MAXK),w=0;for(int j=0;j<c;j++)w+=isMenu(k[j]);ax_str(e,"AXRole",r,64);printf("  acima %d: %s, %d filhos, %d menus\n",i,r,c,w);e=ax_parent(e);}
  if(m){int c=ax_kids(m,k,MAXK);for(int i=0;i<c;i++){title(k[i],t,160);printf("  item %s%s\n",t,subOf(k[i])?" >":"");}}closeMenu(m);}

static void item(const char *a,const char *b,const char *c){printf("[");esc(a);printf(",");esc(b);if(c){printf(",");esc(c);}printf("]\n");}
static void list(void){El in=0;static Slot l[200];static El k[MAXK],q[MAXK],z[MAXK];char a[200],b[200],c[200],t[200];kindNow=0;if(!inspector(&in)){puts("{\"st\":\"noinspector\"}");return;}int n=slots(in,0,l,200),s=pick(l,n);if(!n||s<0){puts(n?"{\"st\":\"full\"}":"{\"st\":\"nostrip\"}");return;}
  ax_front();ax_clear();ax_press(l[s].el);El m=waitMenu(&l[s],2500);if(!m){ax_escape();puts("{\"st\":\"nomenu\"}");return;}
  int rec=0;n=ax_kids(m,k,MAXK);for(int i=0;i<n;i++){title(k[i],a,200);if(!*a){rec=0;continue;}if(is(&SKIP,a)){rec=1;continue;}if(rec)continue;El sm=subOf(k[i]);if(!sm)continue;int x=ax_kids(sm,q,MAXK);
    for(int j=0;j<x;j++){title(q[j],b,200);if(!*b)continue;if(!is(&AU,a)){item(a,b,0);continue;}El mm=subOf(q[j]);int y=mm?ax_kids(mm,z,MAXK):0;for(int h=0;h<y;h++){title(z[h],c,200);if(*c)item(a,b,c);}}}
  closeMenu(m);snprintf(t,200,"{\"st\":\"ok\"}");puts(t);}
int main(int argc,char **argv){init();
  if(argc>1&&!strcmp(argv[1],"ping")){puts("{\"st\":\"pong\"}");return 0;}
  int r=ax_open();
  if(argc>1&&!strcmp(argv[1],"probe")){printf("{\"st\":\"%s\"}\n",r==APP_OK?"ok":r==APP_NONE?"nologic":"denied");return 0;}
  if(argc>1&&!strcmp(argv[1],"dump")){if(r!=APP_OK)printf("%s\n",r==APP_NONE?"logic fechado":"sem permissao");else dump();return 0;}
  if(argc>1&&!strcmp(argv[1],"list")){if(r!=APP_OK)printf("{\"st\":\"%s\"}\n",r==APP_NONE?"nologic":"denied");else list();return 0;}
  if(argc>1&&strspn(argv[1],"1234")==strlen(argv[1])&&*argv[1])order=argv[1];
  T=ax_ms();if(r!=APP_OK){stop(0,r==APP_NONE?"nologic":"denied");return 0;}
  ax_front();char line[2048];El insp=0;int i=0;
  while(fgets(line,sizeof line,stdin)){line[strcspn(line,"\r\n")]=0;char *f[5];char *p=line;for(int j=0;j<5;j++){f[j]=p?p:(char*)"";if(p){char *t=strchr(p,'\t');if(t)*t++=0;p=t;}}
    if(!*f[2])continue;if(insert(i++,f,&insp))break;}
  return 0;}
