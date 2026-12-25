// Camada mínima entre a lógica (engine.c) e a tela. mac.c usa a Acessibilidade do macOS; mock.c simula o Logic nos testes.
#ifndef AX_H
#define AX_H
typedef const void *El;
typedef struct {double x,y,w,h;} Box;
enum {APP_OK,APP_NONE,APP_DENIED};
int  ax_open(void);                              // acha o Logic
int  ax_kids(El e,El *out,int max);
int  ax_windows(El *out,int max);
int  ax_str(El e,const char *attr,char *buf,int n); // 1 se havia texto
int  ax_box(El e,Box *b);
int  ax_press(El e);                             // não espera a resposta do Logic
El   ax_app(void); El ax_focus(void); El ax_parent(El e); El ax_at(double x,double y);
int  ax_num(El e,const char *attr);              // número ou booleano; -1 se não houver
El   ax_opened(void);                            // último menu que o Logic avisou ter aberto
void ax_clear(void);
int  ax_same(El a,El b);
void ax_key(int code);                              // tecla só para o Logic
void ax_cursor(double *x,double *y);
void ax_front(void); void ax_cancel(El menu); void ax_escape(void);
int  ax_held(void); void ax_click(double x,double y); void ax_hover(double x,double y);
void ax_wait(int ms); double ax_ms(void);
#endif
