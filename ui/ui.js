const $=i=>document.getElementById(i),el=(t,p,...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const TABS=[['all','Todos'],['audio','Efeitos'],['inst','Instrumentos'],['midi','MIDI'],['fav','Favoritos'],['chain','Cadeias']];
let S={list:[],cfg:{favs:[],uses:{},chains:[]}},tab='all',sel=0,view=[],queue=[],rec=false,working=false;
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),tight=s=>fold(s).replace(/[^a-z0-9]/g,'');
const pretty=s=>s.replace('Control','⌃').replace('Alt','⌥').replace('Shift','⇧').replace('Command','⌘').replace(/\+/g,'');
const say=(t,k)=>{$('msg').textContent=t||'';$('msg').className=k||'';$('keys').hidden=!!t;if(k!=='bad')$('cd').hidden=true};
async function call(k,...a){const r=await mp.call(k,...a);if(r.err){say(r.err,'bad');throw new Error(r.err)}return r.ok}
const subseq=(q,s)=>{let i=0;for(const c of s)if(c===q[i])i++;return i===q.length};
function score(x,ts,all){let t=0;const n=fold(x.name),tn=tight(x.name),rest=fold((x.maker||(x.native?'logic apple':''))+' '+(x.type||''));
  if(all&&tn===all)return 200;if(all&&tn.startsWith(all))t+=60;
  for(const q of ts){const tq=tight(q);if(!tq)continue;if(n.startsWith(q))t+=40;else if(n.split(/[^a-z0-9]+/).some(w=>w.startsWith(q)))t+=30;else if(tn.includes(tq))t+=20;else if(rest.split(/[^a-z0-9]+/).some(w=>w.startsWith(q)))t+=15;else if(rest.includes(q))t+=8;else if(tq.length>2&&subseq(tq,tn))t+=2;else return 0}
  return t}
function find(){const raw=$('q').value.trim(),ts=fold(raw).split(/\s+/).filter(Boolean),all=tight(raw),f=S.cfg.favs,u=S.cfg.uses;
  const ch=S.cfg.chains.map(c=>({chain:true,id:'chain:'+c.name,name:c.name,ids:c.ids,type:'Cadeia',maker:c.ids.length+(c.ids.length===1?' plugin':' plugins')}));
  let l=tab==='chain'?ch:tab==='fav'?S.list.filter(x=>f.includes(x.id)):tab==='all'?ch.concat(S.list):S.list.filter(x=>x.kind===tab);
  const w=x=>(f.includes(x.id)?6:0)+Math.min(8,(u[x.id]||0)*1.5);
  if(ts.length)l=l.map(x=>[score(x,ts,all),x]).filter(x=>x[0]).map(([s,x])=>[s+w(x),x]).sort((a,b)=>b[0]-a[0]).map(x=>x[1]);
  else l=l.map(x=>[w(x),x]).sort((a,b)=>b[0]-a[0]).map(x=>x[1]);
  view=l.slice(0,250);sel=Math.min(sel,Math.max(0,view.length-1));draw()}
const EMPTY={fav:'Nenhum favorito ainda. Selecione um plugin e aperte ⌘D.',chain:'Nenhuma cadeia salva. Aperte ⇧↵ em cada plugin, dê um nome e salve.'};
function draw(){$('list').replaceChildren(...view.map((x,i)=>{const on=S.cfg.favs.includes(x.id),st=el('button',{className:'st'+(on?' on':''),textContent:x.chain?'×':on?'★':'☆',tabIndex:-1});st.setAttribute('aria-label',x.chain?'Apagar cadeia '+x.name:(on?'Tirar dos favoritos ':'Favoritar ')+x.name);
    st.onclick=e=>{e.stopPropagation();x.chain?del(x):fav(x)};
    const r=el('div',{className:'it',id:'o'+i},el('b',{textContent:x.name,title:x.name}),el('span',{textContent:x.maker||(x.native?'Logic':'')}),el('span',{textContent:x.type}),st);r.setAttribute('role','option');r.setAttribute('aria-selected',i===sel);
    r.onclick=e=>{sel=i;mark();e.shiftKey?push(x):insert(x)};return r}));
  if(!view.length)$('list').append(el('p',{className:'empty',textContent:$('q').value.trim()?'Nada encontrado. Tente parte do nome, o fabricante ou o tipo, como "reverb".':EMPTY[tab]||'Nenhum plugin encontrado neste Mac.'}));mark()}
function mark(){[...$('list').children].forEach((e,i)=>e.setAttribute('aria-selected',i===sel));const e=$('o'+sel);if(e){e.scrollIntoView({block:'nearest'});$('q').setAttribute('aria-activedescendant',e.id)}}
function tabs(){$('tabs').replaceChildren(...TABS.map(([k,n])=>{const b=el('button',{textContent:n,tabIndex:-1,onclick:()=>{tab=k;sel=0;tabs();find();$('q').focus()}});b.setAttribute('aria-pressed',k===tab);return b}))}
function tray(){$('tray').hidden=!queue.length||!$('set').hidden;$('chips').replaceChildren(...queue.map((x,i)=>el('button',{className:'chip',type:'button',textContent:`${i+1}. ${x.name}`,title:'Tirar da cadeia',onclick:()=>{queue.splice(i,1);tray();$('q').focus()}})))}
const push=x=>{const l=x.chain?x.ids.map(i=>S.list.find(y=>y.id===i)).filter(Boolean):[x];queue.push(...l);tray();$('q').select()};
const fav=async x=>{if(x.chain)return;S.cfg.favs=await call('fav',x.id);find()},del=async x=>{S.cfg.chains=await call('unchain',x.name);find()};
$('cd').onclick=async()=>{$('cd').disabled=true;try{await call('copyDiag');say('Copiado. Cole na conversa com o Claude.','ok')}catch(e){}$('cd').disabled=false};
async function go(ids,after){if(working||!ids.length)return;working=true;say('');try{const r=await call('insert',ids);for(const i of ids)S.cfg.uses[i]=(S.cfg.uses[i]||0)+1;if(after)after();$('q').value='';sel=0;find();
    if(r.unsure.length)say('Não consegui confirmar no Logic: '+r.unsure.join(', ')+'. Confira o canal.')}catch(e){$('cd').hidden=!$('perm2').hidden||/não está aberto/.test(e.message)}finally{working=false}}
const insert=x=>go(x.chain?x.ids:[x.id]),insertQ=()=>go(queue.map(x=>x.id),()=>{queue=[];tray()});
function settings(on){$('set').hidden=!on;$('find').hidden=on;$('gear').setAttribute('aria-pressed',on);$('keys').style.visibility=on?'hidden':'';tray();if(on)fill();else $('q').focus()}
function fill(){$('axs').textContent=S.trusted?'Liberada':'Necessária para inserir os plugins';$('perm').hidden=S.trusted;$('key').textContent=pretty(S.cfg.shortcut);$('var').value=S.cfg.variant;
  $('syn').textContent=S.cfg.synced?`${S.cfg.synced} plugins lidos do menu do Logic`:'Lê o menu do Logic para a lista ficar idêntica. Selecione uma faixa antes';$('cnt').textContent=`${S.found} Audio Units encontrados`;$('login').setAttribute('aria-checked',!!S.login)}
const load=s=>{const cur=view[sel]&&view[sel].id,moved=sel>0||$('q').value;S=s;fill();find();const i=moved?view.findIndex(x=>x.id===cur):-1;if(i>=0){sel=i;mark()}
  if(s.scanning&&!s.found)say('Procurando seus plugins. Na primeira vez pode demorar um pouco.');else if(/^Procurando seus/.test($('msg').textContent))say('')};
$('q').oninput=()=>{say('');sel=0;if(!$('perm2').hidden)perm(false);settings(false);find()};$('gear').onclick=()=>{const o=$('set').hidden;if(!$('perm2').hidden)perm(false);settings(o)};
$('cf').onsubmit=async e=>{e.preventDefault();try{S.cfg.chains=await call('chain',$('cn').value,queue.map(x=>x.id));say(`Cadeia "${$('cn').value.trim()}" salva.`,'ok');$('cn').value='';queue=[];tray();find();$('q').focus()}catch(x){}};$('ins').onclick=insertQ;
let poll=0;
function steps(){const [a,b]=(S.os||'0').split('.').map(Number),n=a>27||(a===27&&b>=3);
  const L=n?['Clique em "Abrir ajustes do macOS". Em Privacidade e Segurança, entre em "Ignorar a Proteção do Sistema e dos Apps" (System & App Protection Override).','Clique no botão + e escolha o Master Plug, nos pedidos recentes ou na pasta Aplicativos.','Clique em "Escolher Apps" (Choose Apps), adicione só o Logic Pro e marque para permitir sempre.','Confirme com sua senha ou Touch ID e volte aqui com o Logic aberto.']
    :['Clique em "Abrir ajustes do macOS". Em Privacidade e Segurança, entre em "'+(a===27?'Controle de Dispositivo e Acesso a Dados':'Acessibilidade')+'".','Ative o Master Plug na lista. Se ele não aparecer, clique no botão + e escolha o app na pasta Aplicativos.','Confirme com sua senha ou Touch ID e volte aqui.'];
  $('steps').replaceChildren(...L.map(t=>el('li',{textContent:t})));$('place').hidden=!S.place}
function perm(on){clearInterval(poll);$('perm2').hidden=!on;if(on){$('set').hidden=$('find').hidden=true;$('keys').style.visibility='hidden';$('tray').hidden=true;steps();
    poll=setInterval(async()=>{const r=await mp.call('access');if(r.ok&&r.ok.trusted&&!$('perm2').hidden){S.trusted=true;call('permDone');perm(false);say('Permissão liberada. Pode inserir os plugins.','ok')}},2500)}
  else{$('gear').setAttribute('aria-pressed',false);settings(false)}}
$('perm').onclick=()=>{say('');perm(true)};$('opn').onclick=()=>call('perm').catch(()=>{});$('rev').onclick=()=>call('reveal');$('mv').onclick=()=>call('move').catch(()=>{});$('pback').onclick=()=>{call('permDone');perm(false)};$('var').onchange=()=>call('variant',$('var').value);
const long=(b,k,m)=>b.onclick=async()=>{b.disabled=true;say(m);try{const r=await call(k);if(r.list)load(r);say(k==='sync'?`${r.cfg.synced} plugins lidos do Logic${r.partial?' (leitura parcial)':''}.`:k==='diag'?'Diagnóstico salvo na Mesa.':'Lista atualizada.','ok')}catch(e){}finally{b.disabled=false}};
long($('sync'),'sync','Lendo o menu do Logic…');long($('scan'),'rescan','Procurando plugins…');long($('diag'),'diag','Lendo a tela do Logic…');
$('login').onclick=async()=>{S.login=await call('login',!S.login);fill()};
$('key').onclick=()=>{rec=true;$('key').textContent='Aperte as teclas…'};$('key').onblur=()=>{rec=false;fill()};
addEventListener('keydown',async e=>{
  if(!$('news').hidden){if(e.key==='Escape'){e.preventDefault();$('newsOk').click()}return}
  if(rec){e.preventDefault();e.stopPropagation();if(e.key==='Escape'){rec=false;return fill()}if(/^(Control|Alt|Shift|Meta)$/.test(e.key))return;
    const m=[e.ctrlKey&&'Control',e.altKey&&'Alt',e.shiftKey&&'Shift',e.metaKey&&'Command'].filter(Boolean),k=/^Key(.)$/.exec(e.code)||/^Digit(.)$/.exec(e.code)||/^(F\d+|Space)$/.exec(e.code);
    if(!k||(!m.length&&!/^F/.test(k[1])))return say('Use uma letra, número ou Espaço junto com ⌃, ⌥ ou ⌘.','bad');rec=false;try{S.cfg.shortcut=await call('shortcut',[...m,k[1]].join('+'));say('Atalho trocado.','ok')}catch(x){}return fill()}
  const cmd=e.metaKey||e.ctrlKey,inQ=e.target===$('q');
  if(e.key==='Escape'){e.preventDefault();if(!$('perm2').hidden)$('pback').click();else if(!$('set').hidden)settings(false);else if($('q').value){$('q').value='';sel=0;find()}else call('hide');return}
  if(cmd&&e.key===','){e.preventDefault();return settings($('set').hidden)}
  if(!$('set').hidden||!$('perm2').hidden)return;
  if(cmd&&e.key==='Enter'){e.preventDefault();return insertQ()}
  if(!inQ)return;const x=view[sel];
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sel=Math.max(0,Math.min(view.length-1,sel+(e.key==='ArrowDown'?1:-1)));mark()}
  else if(e.key==='Enter'&&x){e.preventDefault();e.shiftKey?push(x):insert(x)}
  else if(cmd&&e.key.toLowerCase()==='d'&&x){e.preventDefault();fav(x)}
  else if(e.key==='Tab'){e.preventDefault();const i=TABS.findIndex(t=>t[0]===tab);tab=TABS[(i+(e.shiftKey?TABS.length-1:1))%TABS.length][0];sel=0;tabs();find()}
},true);
mp.on((k,v)=>{if(k==='show'){S.trusted=v.trusted;if($('set').hidden){$('q').focus();$('q').select()}fill();if(v.trusted&&!$('perm2').hidden)perm(false)}if(k==='perm')perm(true);if(k==='settings')settings(true)});
const NEWS='Corrigida a inserção no Logic 10.7: o app agora abre os submenus antes de escolher o plugin.\nSe um jeito não funcionar, ele tenta outros três e guarda o que deu certo no seu Mac.\nA lista de plugins e a sincronização ficaram muito mais rápidas.';
let U={state:'idle'},later='';
function updDraw(u){U=u;const show=['available','downloading','ready','needinstall'].includes(u.state)||u.retry;
  $('ver').textContent=`Versão ${S.version||''}`+({uptodate:', em dia',error:', não consegui procurar agora'}[u.state]||(show&&u.version?`, nova ${u.version} disponível`:''));
  $('upd').hidden=!show||later===u.version+u.state;if(!show)return;
  $('updT').textContent={available:`Nova versão ${u.version}`,downloading:`Baixando a versão ${u.version}…`,ready:`Versão ${u.version} pronta`,needinstall:`A versão ${u.version} precisa do instalador novo`,error:`Não consegui baixar: ${u.msg}`}[u.state];
  $('updGo').textContent={ready:'Reiniciar agora',needinstall:'Abrir o site',error:'Tentar de novo',downloading:'Baixando…'}[u.state]||'Baixar e instalar';$('updGo').disabled=u.state==='downloading';$('updN').hidden=!u.notes}
$('updGo').onclick=async()=>{try{if(U.state==='needinstall')return await call('updSite');if(U.state==='ready')return await call('updApply');const r=await call('updGet');if(r.state==='ready')await call('updApply')}catch(e){}};
$('updX').onclick=()=>{later=U.version+U.state;$('upd').hidden=true;$('q').focus()};
const news=(v,n)=>{$('newsT').textContent='Novidades da versão '+v;$('newsL').replaceChildren(...n.split('\n').filter(Boolean).map(x=>el('li',{textContent:x})));$('news').hidden=false;$('newsOk').focus()};
$('updN').onclick=()=>news(U.version,U.notes);$('newsOk').onclick=()=>{$('news').hidden=true;$('q').focus()};
$('chk').onclick=async()=>{$('chk').disabled=true;later='';try{updDraw(await call('updCheck'))}catch(e){}$('chk').disabled=false};
mp.on((k,v)=>{if(k==='upd')updDraw(v);if(k==='list'){load(v);updDraw(U)}});
tabs();$('q').focus();call('state').then(async s=>{load(s);await call('ready');updDraw(await call('updState'));if(!s.trusted)perm(true);if(s.seen!==s.version){news(s.version,NEWS);call('seen')}});
