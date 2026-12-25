const {app,BrowserWindow,Tray,Menu,ipcMain,globalShortcut,systemPreferences,screen,shell,nativeImage}=require('electron');
const fs=require('fs'),path=require('path'),J=require('./logic'),C=require('./catalog');
const ID='br.masterlive.plug',MAC=process.platform==='darwin',DEF={shortcut:'Control+Alt+P',variant:'auto',favs:[],uses:{},chains:[],paths:{},menu:[],synced:0};
let win,tray,busy=false,scanning=true,cat={list:[],found:0},c={...DEF};
const file=()=>path.join(app.getPath('userData'),'config.json');
const save=()=>{const f=file();fs.writeFileSync(f+'.tmp',JSON.stringify(c));fs.renameSync(f+'.tmp',f)};
// a lista da última leitura abre a tela na hora; o macOS pode levar vários segundos para listar tudo de novo
const cache=()=>path.join(app.getPath('userData'),'plugins.json');
const fromCache=()=>{let a=[];try{a=JSON.parse(fs.readFileSync(cache(),'utf8'))}catch(e){}cat={list:C.build(a,c.menu),found:a.length};return a.length};
let job1=null;const scan=()=>job1=job1||(async()=>{scanning=true;try{const n=await C.scan(c.menu);if(n.found||!cat.found){cat=n;if(n.found)fs.writeFileSync(cache(),JSON.stringify(n.aus))}else log('leitura vazia '+n.err)}finally{scanning=false;job1=null}})();
const trusted=ask=>!MAC||systemPreferences.isTrustedAccessibilityClient(!!ask);
const send=(k,v)=>win&&!win.isDestroyed()&&win.webContents.send('ev',k,v);
class U extends Error{}
const osa=async(s,a,ms)=>{try{return JSON.parse((await C.run(process.env.MP_OSA||'/usr/bin/osascript',['-l','JavaScript','-e',s,JSON.stringify(a||{})],ms)).trim())}
  catch(e){const m=e.se||e.message;log('ERRO '+m.trim());
    if(/-1743|not authori[sz]ed|autorizad/i.test(m))throw new U('O macOS bloqueou a automação. Em Ajustes do Sistema, Privacidade e Segurança, Automação, ative "System Events" no Master Plug.');
    if(/-1719|-25211|assistive|assistiv/i.test(m))throw new U('Falta liberar a Acessibilidade para o Master Plug. Abra os ajustes pela engrenagem.');
    if(e.killed)throw new U('O Logic demorou demais para responder. Feche qualquer menu ou aviso aberto nele e tente de novo.');
    throw new U('O Logic não respondeu como esperado. Gere o diagnóstico pela engrenagem para eu ajustar.')}};
const LOG=[],log=x=>{LOG.push(new Date().toLocaleTimeString('pt-BR')+' '+x);if(LOG.length>120)LOG.shift()};
const NAME={audio:'efeito',inst:'instrumento',midi:'efeito MIDI'};
const say=(r,x)=>({nologic:'O Logic não está aberto. Abra um projeto e tente de novo.',nofront:'Não consegui trazer o Logic para a frente.',
  noinspector:'Não encontrei o Inspector do Logic. Clique na janela principal e aperte a tecla I para mostrá-lo.',
  nostrip:`A faixa selecionada não mostra um slot livre de ${NAME[x.kind]}. Selecione a faixa certa e deixe o canal visível no Inspector.`,
  full:x.kind==='audio'?'Não há slot livre visível nesta faixa. Aumente a altura do canal no Inspector ou remova um plugin.':`Esta faixa não tem slot livre de ${NAME[x.kind]}.`,nomenu:'O menu de plugins do Logic não abriu por nenhum caminho. Gere o diagnóstico nos ajustes e me envie.',semleitura:'O menu abriu, mas o Logic não deixou ler a lista. A inserção ainda pode funcionar.',naoentrou:`Abri o menu do Logic, mas "${x.name}" não entrou na faixa. Gere o diagnóstico nos ajustes e me envie.`,
  notfound:`"${x.name}" não aparece no menu do Logic. Ele pode estar desativado no Gerenciador de Plug-ins ou não servir para esta faixa.`}[r.st]||'Algo deu errado: '+r.st);
const state=()=>({cfg:{shortcut:c.shortcut,variant:c.variant,favs:c.favs,uses:c.uses,chains:c.chains,synced:c.synced},list:cat.list.map(({path,...x})=>x),found:cat.found,scanning,trusted:trusted(),login:MAC&&app.getLoginItemSettings().openAtLogin,mac:MAC,version:global.MP.upd.version,seen:c.seen});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const job=f=>async(...a)=>{if(busy)throw new U('Já estou inserindo um plugin.');busy=true;try{return await f(...a)}finally{busy=false}};
const H={
  state,
  async rescan(){await scan();return state()},
  insert:job(async ids=>{
    if(!trusted(true))throw new U('Falta liberar a Acessibilidade para o Master Plug. Abra os ajustes pela engrenagem.');
    const l=ids.map(i=>cat.list.find(x=>x.id===i)),n=l.findIndex(x=>!x);if(n>=0)throw new U(`O plugin ${n+1} da cadeia não está mais instalado neste Mac.`);
    win.hide();await wait(120);let done=0,unsure=[];
    try{for(const x of l){
      const r=await osa(J.INSERT,{kind:x.kind,name:x.name,maker:x.maker,variant:c.variant,path:c.paths[x.id]||x.path},75000);log(x.name+' '+JSON.stringify(r));
      if(r.st!=='ok')throw new U(say(r,x));
      if(r.ok){if(r.path)c.paths[x.id]=r.path}else unsure.push(r.nw?`${x.name} (entrou ${r.nw})`:x.name);c.uses[x.id]=(c.uses[x.id]||0)+1;done++;if(l.length>done)await wait(900)}}
    catch(e){save();show();throw l.length>1?new U(`Inseri ${done} de ${l.length}. ${e.message}`):e}
    save();return{done,unsure}}),
  sync:job(async()=>{if(!trusted(true))throw new U('Libere primeiro a Acessibilidade.');win.hide();await wait(150);
    try{const r=await osa(J.SYNC,{kind:'audio'},130000);log('sync '+r.st+' '+(r.items||[]).length);if(r.st!=='ok')throw new U(say(r,{kind:'audio'}));if(!r.items.length)throw new U('O menu do Logic veio vazio. Gere o diagnóstico.');
      c.menu=r.items;c.synced=r.items.length;c.paths={};save();if(job1)await job1;if(!fromCache())await scan();return{...state(),partial:r.parcial}}finally{show()}}),
  fav(i){c.favs=c.favs.includes(i)?c.favs.filter(x=>x!==i):[...c.favs,i];save();return c.favs},
  chain(n,ids){n=String(n).trim().slice(0,60);if(!n)throw new U('Dê um nome à cadeia.');if(!ids.length)throw new U('A cadeia está vazia.');c.chains=c.chains.filter(x=>x.name!==n).concat({name:n,ids});save();return c.chains},
  unchain(n){c.chains=c.chains.filter(x=>x.name!==n);save();return c.chains},
  variant(v){if(['auto','mono','stereo','dual'].includes(v)){c.variant=v;save()}},
  shortcut(s){const old=c.shortcut;globalShortcut.unregister(old);let ok=false;try{ok=globalShortcut.register(s,toggle)}catch(e){}
    if(!ok){globalShortcut.register(old,toggle);throw new U('Este atalho já está em uso. Escolha outro.')}c.shortcut=s;save();menu();return s},
  login(v){app.setLoginItemSettings({openAtLogin:!!v});return app.getLoginItemSettings().openAtLogin},
  async perm(){if(!MAC)return;for(const s of ['Accessibility','AppleEvents'])if(!trusted())try{await C.run('/usr/bin/tccutil',['reset',s,ID],8000)}catch(e){}trusted(true);shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility')},
  async diag(){let t='';try{const r=await osa(J.TREE,{},60000);t=r.text||r.st}catch(e){t='ERRO '+e.message}
    const f=path.join(app.getPath('desktop'),'Master Plug diagnostico.txt');fs.writeFileSync(f,`Master Plug ${upd.version} (instalador ${app.getVersion()})\nmacOS ${MAC?process.getSystemVersion():'-'} ${process.arch}\nAcessibilidade ${trusted()}\nPlugins ${cat.found} ${cat.err||''}\n\n== Últimas ações\n${LOG.join('\n')}\n\n== Tela do Logic\n${t}\n`);shell.showItemInFolder(f);return f},
  updState(){return upd.state},updCheck(){return upd.check()},updGet(){return upd.download()},ready(){upd.ready()},seen(){c.seen=upd.version;save()},
  updApply(){if(busy)throw new U('Espere a inserção terminar para atualizar.');app.relaunch();app.exit(0)},
  updSite(){shell.openExternal('https://github.com/hollowes-dev/masterplug')},
  hide(){win.hide()},quit(){app.quit()}};
function show(){const d=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea,[w,h]=win.getSize();win.setPosition(Math.round(d.x+(d.width-w)/2),Math.round(d.y+(d.height-h)*.3));win.show();win.focus();send('show',{trusted:trusted()})}
const toggle=()=>{if(busy)return;win.isVisible()?win.hide():show()};
const pretty=s=>s.replace('Control','⌃').replace('Alt','⌥').replace('Shift','⇧').replace('Command','⌘').replace(/\+/g,'');
function menu(){if(!tray)return;tray.setToolTip('Master Plug '+pretty(c.shortcut));tray.setContextMenu(Menu.buildFromTemplate([{label:'Buscar plugin   '+pretty(c.shortcut),click:show},{label:'Ajustes',click:()=>{show();send('settings')}},{type:'separator'},{label:'Encerrar o Master Plug',click:()=>app.quit()}]))}
ipcMain.handle('call',async(_,k,...a)=>{if(!Object.hasOwn(H,k))return{err:'?'};try{return{ok:await H[k](...a)}}catch(e){if(!(e instanceof U)){console.error(e);log(e.stack)}return{err:e instanceof U?e.message:'Algo deu errado: '+e.message}}});
const upd=global.MP.upd;
app.on('second-instance',()=>win&&show());app.on('activate',()=>win&&show());app.on('window-all-closed',()=>{});app.on('will-quit',()=>globalShortcut.unregisterAll());
app.whenReady().then(async()=>{
  try{c={...DEF,...JSON.parse(fs.readFileSync(file(),'utf8'))}}catch(e){}
  if(MAC)app.dock.hide();
  win=new BrowserWindow({width:720,height:590,show:false,frame:false,resizable:false,fullscreenable:false,...(MAC?{type:'panel'}:{}),alwaysOnTop:true,backgroundColor:'#15161b',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true}});
  win.setAlwaysOnTop(true,'pop-up-menu');if(MAC)win.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
  win.on('blur',()=>{if(MAC&&trusted()&&!busy)win.hide()});
  if(MAC){tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'assets/trayTemplate.png')));menu();
    Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Master Plug',submenu:[{role:'quit',label:'Encerrar'}]},{label:'Editar',submenu:[{role:'undo'},{role:'redo'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]}]))}
  let reg=false;try{reg=globalShortcut.register(c.shortcut,toggle)}catch(e){}if(!reg)log('atalho em uso '+c.shortcut);
  fromCache();upd.on(x=>send('upd',x));await win.loadFile(path.join(__dirname,'ui/index.html'));show();if(!process.env.MP_NOUPD)upd.start();
  scan().catch(e=>log(e.stack)).then(()=>send('list',state()));
});
