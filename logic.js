// Passos dentro do Logic, em JavaScript para Automação (osascript). Lê a tela por Acessibilidade e escolhe o plugin no menu do próprio Logic.
const COMMON=String.raw`
ObjC.import('CoreGraphics');const SE=Application('System Events'),S=x=>x===null||x===undefined?'':String(x),T0=Date.now();
const out=o=>JSON.stringify(o),tryv=(f,d)=>{try{return f()}catch(e){return d}};
const norm=s=>S(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const getProc=()=>{const l=SE.processes.whose({name:{_beginsWith:'Logic Pro'}})();return l.length?l[0]:null};
const front=p=>{for(let i=0;i<20;i++){if(tryv(()=>p.frontmost(),false))return true;tryv(()=>{p.frontmost=true});delay(.15)}return false};
const bulk=(el,k)=>tryv(()=>el.uiElements[k]().map(S),[]),kids=el=>tryv(()=>el.uiElements(),[]);
const EMPTY={
  audio:/^\s*(audio[ -]?(plug-?in|fx|effe[ck]te?)s?|(plug-?in|m[oó]dulo|efecto|effet) (de )?audio)\s*$/i,
  inst:/^\s*(instrument(o|en)?|software instrument|instrument plug-?in|plug-?in d.instrument|input)\s*$/i,
  midi:/^\s*(midi[ -]?(plug-?in|fx|effe[ck]te?)s?|(plug-?in|m[oó]dulo|efecto|effet) (de )?midi)\s*$/i};
const INSP=/^\s*(inspe[ck]t(or|eur)|informationen|informa[cç][aãoõ]+|informaci[oó]n)\s*$/i;
const box=el=>{const a=tryv(()=>el.position(),null),b=tryv(()=>el.size(),null);return a&&b?{x:a[0],y:a[1],w:b[0],h:b[1]}:null};
// acha o Inspector em qualquer janela
const inspector=p=>{const q=[];for(const w of tryv(()=>p.windows(),[]))q.push([w,0,w]);let n=0;
  while(q.length&&n++<160){const [el,d,w]=q.shift(),r=bulk(el,'role'),ds=bulk(el,'description'),k=kids(el);
    for(let i=0;i<k.length;i++)if(INSP.test(S(ds[i]))&&!/Button|CheckBox|Static/.test(S(r[i])))return{el:k[i],win:w};
    if(d<4)k.forEach((x,i)=>{if(/Group|Split|Layout|Scroll|Unknown/.test(S(r[i])))q.push([x,d+1,w])})}
  return null};
const openInspector=p=>{for(const w of tryv(()=>p.windows(),[])){const q=[[w,0]];let n=0;while(q.length&&n++<60){const [el,d]=q.shift(),r=bulk(el,'role'),ds=bulk(el,'description'),t=bulk(el,'title'),k=kids(el);
    for(let i=0;i<k.length;i++)if(/CheckBox/.test(S(r[i]))&&(INSP.test(S(ds[i]))||INSP.test(S(t[i])))){if(S(tryv(()=>k[i].value(),1))==='0'){k[i].click();delay(.6);return true}return false}
    if(d<3)k.forEach((x,i)=>{if(/Group|Toolbar|Split/.test(S(r[i])))q.push([x,d+1])})}}return false};
// canal mais à esquerda do Inspector = faixa selecionada. Devolve os slots de cima para baixo
const slots=(root,kind)=>{const q=[[root,0,[]]],found=[],seen=[];let n=0;
  while(q.length&&n++<220){const [el,d,anc]=q.shift(),r=bulk(el,'role'),ds=bulk(el,'description'),k=kids(el);
    // canal cheio também conta: senão o plugin iria para o canal vizinho (a saída)
    const l=[];k.forEach((x,i)=>{const role=S(r[i]),e=/Button|Group|PopUp/.test(role)&&EMPTY[kind].test(S(ds[i]));
      const used=!e&&/Group/.test(role)&&/bypass|omitir|ignor|umgeh/i.test(bulk(x,'description').concat(bulk(x,'title')).join('|'));
      if(!e&&!used)return;const b=box(x);if(b&&b.h>=6)l.push({el:x,b,empty:e,name:S(ds[i]),anc:[el,...anc]})});
    if(l.length){found.push(...l);continue}
    ds.forEach(x=>{if(x&&seen.length<40&&!seen.includes(x))seen.push(x)});
    if(d<8)k.forEach((x,i)=>{if(/Group|Split|Layout|Scroll|List|Unknown|Row|Cell/.test(S(r[i])))q.push([x,d+1,[el,...anc]])})}
  const x0=Math.min(...found.map(z=>z.b.x));
  return{l:found.filter(z=>z.b.x-x0<30).sort((a,b)=>a.b.y-b.b.y),seen}};
// primeiro slot livre depois do último plugin: mantém a ordem da cadeia
const pick=l=>{let i=l.length-1;while(i>=0&&!l[i].empty)i--;if(i<0)return null;while(i>0&&l[i-1].empty)i--;return l[i]};
const isMenu=m=>{try{return m&&m.menuItems.length>0}catch(e){return false}};
const findMenu=(p,win,s)=>{for(const el of [s.el,win,p,...s.anc]){for(const m of tryv(()=>el.menus(),[]))if(isMenu(m))return m}
  let f=focus(p);let top=null;
  for(let i=0;i<8&&f;i++){if(S(tryv(()=>f.role(),''))==='AXMenu')top=f;f=tryv(()=>f.attributes.byName('AXParent').value(),null)}
  return isMenu(top)?top:null};
const focus=p=>tryv(()=>p.attributes.byName('AXFocusedUIElement').value(),null);
// há um menu do Logic desenhado na tela? true, false ou null (não deu para saber)
const popup=p=>{try{const id=p.unixId(),l=ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(1,0)));return l.some(w=>w.kCGWindowOwnerPID===id&&w.kCGWindowLayer===101)}catch(e){return null}};
// ⌘, ⌥, ⌃ ou ⇧ ainda apertados mudam o clique: no Logic, ⌘+clique remove o plugin em vez de abrir o menu
const held=()=>tryv(()=>Number($.CGEventSourceFlagsState(1))&0x1E0000,0);
const release=()=>{for(let i=0;i<50&&held();i++)delay(.1);return !held()};
const mouse=(x,y,click,hold)=>{const ev=t=>{const e=$.CGEventCreateMouseEvent(null,t,{x,y},$.kCGMouseButtonLeft);tryv(()=>$.CGEventSetFlags(e,0));if(t!==$.kCGEventMouseMoved)tryv(()=>$.CGEventSetIntegerValueField(e,1,1));$.CGEventPost($.kCGHIDEventTap,e)};
  ev($.kCGEventMouseMoved);if(click){delay(.12);ev($.kCGEventLeftMouseDown);delay(hold||.05);ev($.kCGEventLeftMouseUp)}};
const inside=(b,x,y)=>b&&x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h;
// janelas do Logic por cima do ponto (a do plugin recém-inserido costuma ficar ali)
const over=(p,win,x,y)=>{const me=S(tryv(()=>win.name(),'')),o=[];for(const w of tryv(()=>p.windows(),[])){if(S(tryv(()=>w.name(),''))===me)break;if(inside(box(w),x,y))o.push(w)}return o};
const waitMenu=(p,win,s,n)=>{let up=false;for(let i=0;i<n;i++){const m=findMenu(p,win,s);if(m)return{m,up:true};if(popup(p)===true)up=true;delay(.15)}return{m:null,up:up&&popup(p)===true}};
const openMenu=(p,win,s,ib)=>{const x=Math.round(s.b.x+s.b.w/2),y=Math.round(s.b.y+s.b.h/2),tent=[];
  if(!release())tent.push('tecla presa');
  tryv(()=>win.actions.byName('AXRaise').perform());
  for(const w of over(p,win,x,y))tryv(()=>{w.position=[Math.round((ib?ib.x+ib.w:x)+60),Math.round(s.b.y)];tent.push('janela afastada')});
  if(tent.length)delay(.3);
  const free=!over(p,win,x,y).length&&inside(box(win),x,y),ways=(free?[['clique',()=>mouse(x,y,true)]]:[]).concat([['acessibilidade',()=>s.el.click()]],free?[['clique longo',()=>mouse(x,y,true,.35)]]:[]);
  for(const [n,f] of ways){if(n==='acessibilidade'&&A0.search)break;tent.push(n);
    // o clique por Acessibilidade pode só responder quando o menu fecha: o erro de espera é normal
    try{f()}catch(e){tent.push(S(e.message).slice(0,60))}
    const r=waitMenu(p,win,s,22);if(r.m||r.up)return{...r,tent}}
  return{m:null,up:false,tent}};
// comando "Search and Add Plug-in" do Logic 11.1 ou mais novo
const searchItem=p=>tryv(()=>{const b=p.menuBars[0].menuBarItems,n=b.name().map(S);for(let i=2;i<n.length;i++){if(!/^(mix|mezcl|misch|mixage)/i.test(n[i]))continue;const m=b[i].menus[0].menuItems,l=m.name().map(S),k=l.findIndex(x=>/search and add|buscar y a[nñ]adir|suchen und|rechercher et/i.test(x));if(k>=0)return m[k]}return null},null);
const A0={search:null};
const isField=f=>f&&/TextField|SearchField|ComboBox|TextArea/.test(S(tryv(()=>f.role(),'')));
// só escreve depois de confirmar que o cursor está em um campo de busca: fora dele, cada letra seria um comando do Logic
const bySearch=(p,name)=>{if(!front(p)||!release())return 'busca: sem foco';const before=isField(focus(p));if(before){esc(p,1);delay(.3)}
  tryv(()=>A0.search.click());let f=null;for(let i=0;i<20;i++){f=focus(p);if(isField(f))break;f=null;delay(.15)}
  if(!f)return 'busca: não abriu';
  SE.keystroke(name);delay(1.1);if(norm(tryv(()=>focus(p).value(),''))!==norm(name)){esc(p,2);return 'busca: texto não entrou'}
  SE.keyCode(36);return ''};
// menu visível que a Acessibilidade não lê: navega por teclado, como a pessoa faria
const byKeys=(p,path)=>{path.forEach((n,i)=>{if(i){SE.keyCode(124);delay(.35)}SE.keystroke(n);delay(1.1)});SE.keyCode(124);delay(.35);SE.keyCode(36)};
const esc=(p,n)=>{for(let i=0;i<n;i++){if(!tryv(()=>p.frontmost(),false))return;SE.keyCode(53);delay(.12)}};
const names=m=>tryv(()=>m.menuItems.name().map(S),[]);
// submenu de um item; se vier vazio, passa o mouse por cima para o Logic preencher
const sub=(m,i)=>{const it=m.menuItems[i],l=tryv(()=>it.menus(),[]);if(!l.length)return null;if(isMenu(l[0]))return l[0];
  const b=box(it);if(b)tryv(()=>mouse(b.x+12,b.y+b.h/2,false));for(let k=0;k<8;k++){delay(.12);if(isMenu(l[0]))return l[0]}return null};
const AU=/^\s*(audio[ -]units?|au\b)/i,SKIP=/^\s*(recent|recién|zuletzt|récent|no plug|sin plug|search)/i;
const VAR=/^\s*((dual )?mono|e?st[eé]r[eé]o|quad|lcrs?|surround|multi|[567][.]1|atmos|mid)/i;
`;
const wrap=b=>COMMON+'function run(a){const p=getProc();if(!p)return out({st:"nologic"});const A=JSON.parse(a[0]);'+b+'}';
const LOCATE=String.raw`
  if(!front(p))return out({st:'nofront'});
  let g=inspector(p);if(!g&&openInspector(p))g=inspector(p);if(!g)return out({st:'noinspector'});
  let z=slots(g.el,A.kind);if(!z.l.length)return out({st:'nostrip',seen:z.seen});
  const ib=box(g.el);if(ib&&ib.w>100&&Math.min(...z.l.map(t=>t.b.x))>ib.x+ib.w/2)return out({st:'full',saida:true});
  const s=pick(z.l);if(!s)return out({st:'full'});
`;
const INSERT=wrap(LOCATE+String.raw`
  const before=z.l.filter(x=>!x.empty).map(x=>x.name),used=before.length;
  // confere no canal: o slot novo tem mesmo o plugin pedido?
  const check=()=>{for(let i=0;i<16;i++){delay(.35);const g2=inspector(p);if(!g2)continue;const n=slots(g2.el,A.kind).l,f=n.filter(x=>!x.empty);
      if(f.length>used){const b=before.slice(),nw=f.map(x=>x.name).filter(x=>{const i=b.indexOf(x);if(i<0)return true;b.splice(i,1);return false})[0]||'';return{ok:true,nw}}
      if(A.kind!=='audio'&&!n.length)return{ok:true,nw:''}}return{ok:false,nw:''}};
  const same=x=>{const a=norm(x),b=norm(A.name);return !a||a.includes(b)||b.includes(a)||a.slice(0,4)===b.slice(0,4)};
  A0.search=A.kind==='audio'?searchItem(p):null;
  const o=openMenu(p,g.win,s,ib);
  if(!o.m){const tent=o.tent;let sent=false;
    if(o.up){const pt=A.path&&A.path.length?A.path:A.maker&&A.kind==='audio'?['Audio Units',A.maker,A.name]:null;if(pt&&popup(p)===true){tent.push('teclado');byKeys(p,pt);sent=true}else esc(p,3)}
    let c=sent?check():{ok:false};if(sent&&!c.ok)esc(p,4);
    if(!c.ok&&A0.search){tent.push('busca do Logic');const e=bySearch(p,A.name);if(e)tent.push(e);else{c=check();sent=true;if(!c.ok)esc(p,2)}}
    if(c.ok)return out({st:'ok',ok:same(c.nw),nw:c.nw,tent});
    if(!sent)esc(p,2);return out({st:sent?'naoentrou':'nomenu',tent})}
  const want=norm(A.name),maker=norm(A.maker);
  const match=l=>{let best=-1,sc=0;l.forEach((x,i)=>{const n=norm(x);if(!n)return;let v=0;if(n===want)v=9;else if(maker&&(n===maker+want||maker+n===want||n===want+maker))v=8;else if(want.length>3&&n.endsWith(want)&&n.length-want.length<=4)v=5;if(v>sc){sc=v;best=i}});return best};
  let hit=null,path=[];
  const step=(m,pt)=>{const i=match(names(m));if(i<0)return false;hit={m,i};path=pt.concat(names(m)[i]);return true};
  // 1) caminho que já funcionou antes ou veio da sincronização
  if(A.path&&A.path.length){let m=o.m,ok=true;for(let k=0;k<A.path.length-1&&ok;k++){const i=names(m).findIndex(x=>x===A.path[k]);const n=i<0?null:sub(m,i);if(n)m=n;else ok=false}
    if(ok){const i=names(m).indexOf(A.path[A.path.length-1]);if(i>=0){hit={m,i};path=A.path}}}
  const top=names(o.m);
  if(!hit&&!A.maker)step(o.m,[]);
  if(!hit){const order=top.map((x,i)=>i).filter(i=>top[i]&&!SKIP.test(top[i]));order.sort((x,y)=>(AU.test(top[y])-AU.test(top[x]))*(A.maker?1:-1));
    for(const i of order){if(hit||Date.now()-T0>30000)break;const m=sub(o.m,i);if(!m)continue;const l=names(m);
      if(AU.test(top[i])){if(!A.maker)continue;
        const near=x=>{const n=norm(x);return n&&(n===maker?3:n.includes(maker)||maker.includes(n)?2:0)},ord=l.map((x,k)=>k).filter(k=>l[k]).sort((x,y)=>near(l[y])-near(l[x]));
        for(const k of ord){if(hit||Date.now()-T0>30000)break;const mm=sub(m,k);if(mm)step(mm,[top[i],l[k]])}
        if(!hit)step(m,[top[i]]);
      }else step(m,[top[i]])}}
  if(!hit){esc(p,4);return out({st:'notfound'})}
  let it=hit.m.menuItems[hit.i];const v=sub(hit.m,hit.i);
  if(v){const l=names(v),RX={mono:/^\s*mono\s*$/i,stereo:/^\s*e?st[eé]r[eé]o\s*$/i,dual:/^\s*(dual|duo|doppel|doble)/i}[A.variant];let i=RX?l.findIndex(x=>RX.test(x)):-1;if(i<0)i=l.findIndex(Boolean);it=v.menuItems[i]}
  tryv(()=>it.click());const c=check();
  return out({st:'ok',ok:c.ok,path,tent:o.tent})`);
// lê o menu inteiro do slot, para a busca ter exatamente o que o Logic mostra
const SYNC=wrap(LOCATE+String.raw`
  const o=openMenu(p,g.win,s,ib);if(!o.m){esc(p,o.up?4:2);return out({st:o.up?'semleitura':'nomenu',tent:o.tent})}
  const L=[],top=names(o.m),late=()=>Date.now()-T0>100000;
  top.forEach((t,i)=>{if(!t||SKIP.test(t)||late())return;const m=sub(o.m,i);if(!m)return;const l=names(m);
    l.forEach((x,k)=>{if(!x||late())return;const mm=sub(m,k);const n=mm?names(mm).filter(Boolean):[];
      if(!mm||n.every(y=>VAR.test(y)))L.push([t,x]);else n.forEach(y=>L.push([t,x,y]))})});
  esc(p,4);return out({st:'ok',items:L,parcial:late()})`);
// retrato da tela para diagnóstico
const TREE=wrap(String.raw`
  const L=[];let n=0;const go=(el,d)=>{if(d>10||n>1500||Date.now()-T0>45000)return;const r=bulk(el,'role'),ds=bulk(el,'description'),t=bulk(el,'title'),k=kids(el);
    k.forEach((x,i)=>{n++;L.push(' '.repeat(d)+S(r[i])+' | '+S(ds[i]).slice(0,80)+' | '+S(t[i]).slice(0,80));if(/Group|Split|Layout|Scroll|List|Unknown|Row|Cell/.test(S(r[i])))go(x,d+1)})};
  const g=inspector(p);for(const w of tryv(()=>p.windows(),[]))L.push('JANELA '+S(tryv(()=>w.name(),''))+' '+out(box(w)));
  L.push('Busca do Logic: '+!!searchItem(p)+' | menu na tela: '+popup(p)+' | teclas: '+held());
  for(const kd of ['audio','inst','midi'])if(g)L.push('Slots '+kd+': '+out(slots(g.el,kd).l.map(x=>[x.empty?'livre':x.name,x.b.x,x.b.y,x.b.w,x.b.h])));
  L.push(g?'INSPECTOR':'SEM INSPECTOR');go(g?g.el:p.windows[0],1);return out({st:'ok',text:L.join('\n')})`);
module.exports={INSERT,SYNC,TREE};
