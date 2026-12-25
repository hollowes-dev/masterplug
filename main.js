const {clipboard,app,BrowserWindow,Tray,Menu,ipcMain,globalShortcut,systemPreferences,screen,shell,nativeImage}=require('electron');
const {spawn,execFile}=require('child_process'),fs=require('fs'),path=require('path'),J=require('./logic'),C=require('./catalog');
const ID='br.masterlive.plug',MAC=process.platform==='darwin',DEF={shortcut:'Control+Alt+P',variant:'auto',favs:[],uses:{},chains:[],way:'',paths:{},menu:[],synced:0};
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
// motor nativo: cópia executável fora do pacote, porque a atualização não preserva a permissão de execução
let engine='';const ENG=()=>{const f=process.env.MP_ENGINE;if(f!==undefined)return f;if(!MAC)return'';const arm=process.arch==='arm64'||app.runningUnderARM64Translation;const src=path.join(__dirname,'bin/engine-'+(arm?'arm64':'x64')),b=fs.readFileSync(src),out=path.join(app.getPath('userData'),'engine-'+require('crypto').createHash('sha256').update(b).digest('hex').slice(0,12));
  if(!fs.existsSync(out)){for(const x of fs.readdirSync(app.getPath('userData')))if(/^engine-/.test(x))fs.rmSync(path.join(app.getPath('userData'),x),{force:true});fs.writeFileSync(out+'.tmp',b,{mode:0o755});fs.chmodSync(out+'.tmp',0o755);fs.renameSync(out+'.tmp',out)}return out};
const native=(args,input,ms)=>new Promise(ok=>{const p=spawn(engine,args,{stdio:['pipe','pipe','ignore']});let o='';const t=setTimeout(()=>p.kill('SIGKILL'),ms);p.stdout.on('data',d=>o+=d);p.stdin.on('error',()=>{});p.on('error',e=>{clearTimeout(t);log('motor '+e.message);ok({r:[],press:-1})});p.on('close',()=>{clearTimeout(t);const l=o.split('\n');ok({r:l.filter(x=>x[0]==='{').map(x=>{try{return JSON.parse(x)}catch(e){return{st:'?'}}}),press:Math.max(-1,...l.filter(x=>/^PRESS/.test(x)).map(x=>+x.slice(6)))})});p.stdin.end(input||'')});
// aquece o motor na abertura: a primeira execução de um programa novo é mais lenta
async function warm(){try{engine=ENG();if(!engine)return;const {r}=await native(['ping'],'',8000);if(!r[0]||r[0].st!=='pong'){engine='';log('motor nativo indisponível')}}catch(e){engine='';log('motor '+e.message)}}
let axOK=!MAC;
// no macOS 27.3 a permissão pode valer só para o Logic: nesse caso só uma consulta de verdade ao Logic responde
async function access(){if(!process.env.MP_DENY&&trusted())return axOK=true;if(engine){const s=((await native(['probe'],'',4000)).r[0]||{}).st;if(s==='ok')return axOK=true;if(s==='nologic'){axOK=false;return null}}return axOK=false}
// ordem de tentativas para escolher o item do menu; o jeito que já funcionou neste Mac vem primeiro
const ways=()=>{const d=(parseInt(osv,10)||99)<14?'2341':'1234';return c.way?c.way+d.replace(c.way,''):d};
const PERM='Falta a permissão para controlar o Logic. Siga os passos na tela.';
let osv='';const osver=async()=>{if(!osv)try{osv=process.env.MP_OS||(MAC?(await C.run('/usr/bin/sw_vers',['-productVersion'],4000)).trim():'')}catch(e){}return osv};
const osa=async(s,a,ms)=>{try{return JSON.parse((await C.run(process.env.MP_OSA||'/usr/bin/osascript',['-l','JavaScript','-e',s,JSON.stringify(a||{})],ms)).trim())}
  catch(e){const m=e.se||e.message;log('ERRO '+m.trim());
    if(/-1743|not authori[sz]ed|autorizad/i.test(m))throw new U('O macOS bloqueou a automação. Em Ajustes do Sistema, Privacidade e Segurança, Automação, ative "System Events" no Master Plug.');
    if(/-1719|-25211|assistive|assistiv/i.test(m))throw new U('O macOS não deixou controlar o Logic. Confira a permissão nos ajustes do Master Plug.');
    if(e.killed)throw new U('O Logic demorou demais para responder. Feche qualquer menu ou aviso aberto nele e tente de novo.');
    throw new U('O Logic não respondeu como esperado. Gere o diagnóstico pela engrenagem para eu ajustar.')}};
const LOG=[],log=x=>{LOG.push(new Date().toLocaleTimeString('pt-BR')+' '+x);if(LOG.length>120)LOG.shift()};
const NAME={audio:'efeito',inst:'instrumento',midi:'efeito MIDI'};
const say=(r,x)=>({nologic:'O Logic não está aberto. Abra um projeto e tente de novo.',nofront:'Não consegui trazer o Logic para a frente.',
  noinspector:'Não encontrei o Inspector do Logic. Clique na janela principal e aperte a tecla I para mostrá-lo.',
  nostrip:`A faixa selecionada não mostra um slot livre de ${NAME[x.kind]}. Selecione a faixa certa e deixe o canal visível no Inspector.`,
  full:x.kind==='audio'?'Não há slot livre visível nesta faixa. Aumente a altura do canal no Inspector ou remova um plugin.':`Esta faixa não tem slot livre de ${NAME[x.kind]}.`,nomenu:'O menu de plugins do Logic não abriu.',semleitura:'O menu abriu, mas o Logic não deixou ler a lista. A inserção ainda pode funcionar.',naoescolheu:'O menu abriu, mas o Logic não deixou escolher o plugin.',naoentrou:`Abri o menu do Logic, mas "${x.name}" não entrou na faixa. Gere o diagnóstico nos ajustes e me envie.`,
  notfound:`"${x.name}" não aparece no menu do Logic. Ele pode estar desativado no Gerenciador de Plug-ins ou não servir para esta faixa.`}[r.st]||'Algo deu errado: '+r.st);
const state=()=>({cfg:{shortcut:c.shortcut,variant:c.variant,favs:c.favs,uses:c.uses,chains:c.chains,synced:c.synced},list:cat.list.map(({path,...x})=>x),found:cat.found,scanning,trusted:axOK,os:osv,place:MAC&&!app.isInApplicationsFolder(),login:MAC&&app.getLoginItemSettings().openAtLogin,mac:MAC,version:global.MP.upd.version,seen:c.seen});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const job=f=>async(...a)=>{if(busy)throw new U('Já estou inserindo um plugin.');busy=true;try{return await f(...a)}finally{busy=false}};
const REPORT=(t,lv)=>`Master Plug ${upd.version} (instalador ${app.getVersion()})\nmacOS ${osv} ${process.arch}\nPermissão ${trusted()} / ${axOK}\nMotor ${engine?path.basename(engine):'indisponível'}\nLocal ${app.getAppPath()}\nPlugins ${cat.found} ${String(cat.err||'').slice(0,200)}\nJeito ${c.way||'-'} de ${ways()}\n\nLogic ${lv}\n\n== Últimas ações\n${LOG.join('\n')}\n\n== Tela do Logic\n${t}\n`;
const H={
  state,
  async rescan(){await scan();return state()},
  insert:job(async ids=>{
    const can=axOK&&(process.env.MP_DENY?false:trusted())||await access();if(can===null)throw new U(say({st:'nologic'},{}));if(!can){send('perm');throw new U(PERM)}
    const l=ids.map(i=>cat.list.find(x=>x.id===i)),n=l.findIndex(x=>!x);if(n>=0)throw new U(`O plugin ${n+1} da cadeia não está mais instalado neste Mac.`);
    win.hide();let done=0,unsure=[];
    const mark=(x,r)=>{log(x.name+' '+JSON.stringify(r));if(r.ok){if(r.path&&r.path.length)c.paths[x.id]=r.path}else unsure.push(x.name);c.uses[x.id]=(c.uses[x.id]||0)+1;done++};
    try{
      if(engine){const cl=t=>String(t||'').replace(/[\t\r\n]/g,' '),t=Date.now();
        const {r,press}=await native([ways()],l.map(x=>[x.kind,c.variant,cl(x.name),cl(x.maker),(c.paths[x.id]||x.path||[]).map(cl).join('\x1f')].join('\t')).join('\n')+'\n',45000*l.length);log('motor nativo '+(Date.now()-t)+' ms');
        for(const z of r){const x=l[done];if(z.st==='ok'){if(z.ok&&z.way&&String(z.way)!==c.way){c.way=String(z.way)}mark(x,z);continue}log(x.name+' '+JSON.stringify(z));
          if(z.st==='denied'){axOK=false;send('perm');throw new U(PERM)}
          throw new U(say(z,x))}
        // interrompido depois de escolher o plugin: não repete, para não inserir duas vezes
        if(press>=done){mark(l[done],{ok:false,interrompido:true})}
        if(unsure.length)throw new U(`O Logic não mostrou ${unsure.join(', ')} no canal. Clique em Copiar diagnóstico e cole na conversa.`)}
      if(engine&&done<l.length)throw new U('O motor parou antes de terminar. Clique em Copiar diagnóstico e cole na conversa.');
      for(const x of l.slice(done)){
      const r=await osa(J.INSERT,{kind:x.kind,name:x.name,maker:x.maker,variant:c.variant,path:c.paths[x.id]||x.path},75000);log(x.name+' '+JSON.stringify(r));
      if(r.st!=='ok')throw new U(say(r,x));
      if(r.ok){if(r.path)c.paths[x.id]=r.path}else unsure.push(r.nw?`${x.name} (entrou ${r.nw})`:x.name);c.uses[x.id]=(c.uses[x.id]||0)+1;done++;if(l.length>done)await wait(900)}}
    catch(e){save();show();throw l.length>1?new U(`Inseri ${done} de ${l.length}. ${e.message}`):e}
    save();return{done,unsure}}),
  sync:job(async()=>{if(!(await access())){send('perm');throw new U(PERM)}win.hide();await wait(150);
    try{let r;if(engine){const o=await new Promise(k=>execFile(engine,['list'],{timeout:60000,maxBuffer:1<<24},(e,o)=>k(o||''))),L=o.split('\n').filter(Boolean).map(x=>{try{return JSON.parse(x)}catch(e){return null}}).filter(Boolean);r=L.find(x=>x.st)||{st:'O motor não respondeu.'};r.items=L.filter(Array.isArray)}else r=await osa(J.SYNC,{kind:'audio'},130000);
      log('sync '+r.st+' '+(r.items||[]).length);if(r.st!=='ok')throw new U(say(r,{kind:'audio'}));if(!r.items.length)throw new U('O menu do Logic veio vazio. Gere o diagnóstico.');
      c.menu=r.items;c.synced=r.items.length;c.paths={};save();if(job1)await job1;if(!fromCache())await scan();return{...state(),partial:r.parcial}}finally{show()}}),
  fav(i){c.favs=c.favs.includes(i)?c.favs.filter(x=>x!==i):[...c.favs,i];save();return c.favs},
  chain(n,ids){n=String(n).trim().slice(0,60);if(!n)throw new U('Dê um nome à cadeia.');if(!ids.length)throw new U('A cadeia está vazia.');c.chains=c.chains.filter(x=>x.name!==n).concat({name:n,ids});save();return c.chains},
  unchain(n){c.chains=c.chains.filter(x=>x.name!==n);save();return c.chains},
  variant(v){if(['auto','mono','stereo','dual'].includes(v)){c.variant=v;save()}},
  shortcut(s){const old=c.shortcut;globalShortcut.unregister(old);let ok=false;try{ok=globalShortcut.register(s,toggle)}catch(e){}
    if(!ok){globalShortcut.register(old,toggle);throw new U('Este atalho já está em uso. Escolha outro.')}c.shortcut=s;save();menu();return s},
  login(v){app.setLoginItemSettings({openAtLogin:!!v});return app.getLoginItemSettings().openAtLogin},
  async perm(){if(!MAC)return;const v=parseInt(await osver(),10)||0;
    // até o macOS 26, uma permissão presa à versão anterior do app aparece ligada mas não vale: limpa uma única vez por instalador
    if(v<27&&!trusted()&&c.axReset!==app.getVersion()){try{await C.run('/usr/bin/tccutil',['reset','Accessibility',ID],8000)}catch(e){}c.axReset=app.getVersion();save();await wait(700)}
    trusted(true); // faz o pedido: é o que põe o app na lista (ou em "Pedidos recentes")
    win.setAlwaysOnTop(true,'floating');const d=screen.getDisplayMatching(win.getBounds()).workArea,[w]=win.getSize();win.setPosition(d.x+d.width-w-16,d.y+16);
    await wait(900);shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility')},
  async access(){return{trusted:(await access())===true,os:await osver()}},
  permDone(){win.setAlwaysOnTop(true,'pop-up-menu')},
  reveal(){shell.showItemInFolder(app.getPath('exe').replace(/\.app\/.*$/,'.app'))},
  move(){if(MAC&&!app.isInApplicationsFolder())return app.moveToApplicationsFolder()},
  async copyDiag(){clipboard.writeText(await this.report());return true},
  async report(){let t='';try{if(engine){const o=await new Promise(k=>execFile(engine,['dump'],{timeout:20000,maxBuffer:1<<24},(e,o)=>k(o||(e?'ERRO '+e.message:''))));t=o}else{const r=await osa(J.TREE,{},60000);t=r.text||r.st}}catch(e){t='ERRO '+e.message}
    let lv='';try{const p=(await C.run('/bin/ps',['-axo','comm='],5000)).split('\n').find(x=>/\/Logic Pro[^/]*\.app\/Contents\/MacOS\/Logic Pro/.test(x));if(p)lv=(await C.run('/usr/bin/defaults',['read',p.trim().replace(/\/MacOS\/.*$/,'/Info'),'CFBundleShortVersionString'],5000)).trim()}catch(e){}
    return REPORT(t,lv)},
  async diag(){const txt=await this.report();
    const f=path.join(app.getPath('desktop'),'Master Plug diagnostico.txt');fs.writeFileSync(f,txt);shell.showItemInFolder(f);return f},
  updState(){return upd.state},updCheck(){return upd.check()},updGet(){return upd.download()},ready(){upd.ready()},seen(){c.seen=upd.version;save()},
  updApply(){if(busy)throw new U('Espere a inserção terminar para atualizar.');app.relaunch();app.exit(0)},
  updSite(){shell.openExternal('https://github.com/hollowes-dev/masterplug')},
  hide(){win.hide()},quit(){app.quit()}};
function show(){const d=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea,[w,h]=win.getSize();win.setPosition(Math.round(d.x+(d.width-w)/2),Math.round(d.y+(d.height-h)*.3));win.show();win.focus();send('show',{trusted:axOK})}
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
  win.on('blur',()=>{if(MAC&&axOK&&!busy)win.hide()});
  if(MAC){tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'assets/trayTemplate.png')));menu();
    Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Master Plug',submenu:[{role:'quit',label:'Encerrar'}]},{label:'Editar',submenu:[{role:'undo'},{role:'redo'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]}]))}
  let reg=false;try{reg=globalShortcut.register(c.shortcut,toggle)}catch(e){}if(!reg)log('atalho em uso '+c.shortcut);
  fromCache();await osver();await warm();await access();upd.on(x=>send('upd',x));await win.loadFile(path.join(__dirname,'ui/index.html'));show();if(!process.env.MP_NOUPD)upd.start();
  scan().catch(e=>log(e.stack)).then(()=>send('list',state()));
});
