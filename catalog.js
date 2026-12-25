// Lista de plugins: Audio Units instalados (auval) + plugins do próprio Logic + menu sincronizado
const fs=require('fs'),path=require('path'),os=require('os'),{execFile}=require('child_process');
const run=(c,a,ms)=>new Promise((ok,no)=>execFile(c,a,{timeout:ms||20000,maxBuffer:1<<25},(e,o,se)=>e?no(Object.assign(e,{se:se||''})):ok(o)));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const KIND={aufx:'audio',aumf:'audio',aumu:'inst',augn:'inst',aumi:'midi'};
const NATIVE={audio:{
 'Amplificador':'Amp Designer|Bass Amp Designer|Pedalboard','Delay':'Delay Designer|Echo|Sample Delay|Stereo Delay|Tape Delay',
 'Distorção':'Bitcrusher|ChromaGlow|Clip Distortion|Distortion|Distortion II|Overdrive|Phase Distortion',
 'Dinâmica':'Adaptive Limiter|Compressor|DeEsser 2|Enveloper|Expander|Limiter|Multipressor|Noise Gate',
 'EQ':'Channel EQ|Linear Phase EQ|Match EQ|Single Band EQ|Vintage Console EQ|Vintage Graphic EQ|Vintage Tube EQ',
 'Filtro':'AutoFilter|EVOC 20 Filterbank|EVOC 20 TrackOscillator|Fuzz-Wah|Spectral Gate','Estéreo':'Direction Mixer|Stereo Spread',
 'Medidor':'BPM Counter|Correlation Meter|Level Meter|Loudness Meter|MultiMeter|Tuner',
 'Modulação':'Chorus|Ensemble|Flanger|Microphaser|Modulation Delay|Phaser|Ringshifter|Rotor Cabinet|Scanner Vibrato|Spreader|Tremolo',
 'Multiefeito':'Beat Breaker|Phat FX|Remix FX|Step FX','Afinação':'Pitch Correction|Pitch Shifter|Vocal Transformer',
 'Reverb':'ChromaVerb|EnVerb|Quantec Room Simulator|SilverVerb|Space Designer','Especial':'Exciter|SubBass','Utilitário':'Gain|I/O|Test Oscillator'},
inst:{'Instrumento':'Alchemy|Drum Kit Designer|Drum Machine Designer|Drum Synth|EFM1|ES E|ES M|ES P|ES1|ES2|EVOC 20 PolySynth|External Instrument|Klopfgeist|Quick Sampler|Retro Synth|Sample Alchemy|Sampler|Sculpture|Studio Bass|Studio Horns|Studio Piano|Studio Strings|Ultrabeat|Vintage B3|Vintage Clav|Vintage Electric Piano|Vintage Mellotron'},
midi:{'MIDI':'Arpeggiator|Chord Trigger|Modifier|Modulator|Note Repeater|Randomizer|Scripter|Transposer|Velocity Processor'}};
// tipo provável pelo nome, para achar "reverb" ou "compressor" mesmo quando o plugin tem nome de fantasia
const TYPES=[['De-esser',/de-?ess|sibil|pro-ds/i],['Afinação',/tune|melodyne|pitch|waves ?harmony/i],['Medidor',/meter|analy[sz]|\bspan\b|insight|youlean|levels/i],['Reverb',/verb|\bplate|\bhall\b|valhalla|pro-r\b|\brooms?\b|lexicon|emt ?140/i],['Delay',/delay|echo|\btimeless/i],['Gate',/\bgate|expander|pro-g\b/i],['Limiter',/limit|pro-l\b|maximi|\bL[123]\b/i],['Compressor',/comp(ressor)?\b|compress|1176|la-?[23]a|pro-c\b|pro-mb|\bc[16]\b|opto|bus ?glue|cla-?\d/i],['EQ',/\bq\d*\b|eq\b|eq[ -]|equal|pro-q|pultec|\bequi/i],['Amplificador',/\bamp|guitar|bias (fx|amp)|archetype|amplitube/i],['Saturação',/satur|distort|drive|decapitat|\btape\b|\btube|exciter|clip/i],['Modulação',/chorus|flang|phaser|tremol|vibrato|rotary/i],['Estéreo',/imager|stereo|width|\bpan\b/i],['Canal',/channel|strip|console|\bssl\b|\bapi\b|neve/i]];
const typeOf=(n,k)=>k==='inst'?'Instrumento':k==='midi'?'MIDI':(TYPES.find(t=>t[1].test(n))||['Efeito'])[0];
function parse(txt){const o=[];
  for(const l of String(txt).split('\n')){const m=/^\s*(au\w\w) (.{4}) (.{4})\s+-\s+(.*?)\s*(?:\(file:.*\))?\s*$/.exec(l);if(!m||!KIND[m[1]]||m[3]==='appl')continue;
    const i=m[4].indexOf(': '),maker=i>0?m[4].slice(0,i).trim():'',name=(i>0?m[4].slice(i+2):m[4]).trim();if(name)o.push({kind:KIND[m[1]],name,maker})}
  return o}
// lê o Info.plist de cada .component: rápido e sem carregar nenhum plugin
async function folders(){const L=[],o=[];
  for(const d of (process.env.MP_AUDIR?[process.env.MP_AUDIR]:['/Library/Audio/Plug-Ins/Components',path.join(os.homedir(),'Library/Audio/Plug-Ins/Components')])){let l=[];try{l=fs.readdirSync(d)}catch(e){}for(const f of l)if(/\.component$/.test(f))L.push(path.join(d,f))}
  const one=async f=>{try{const j=JSON.parse(await run('/usr/bin/plutil',['-extract','AudioComponents','json','-o','-',path.join(f,'Contents/Info.plist')],5000));
      for(const c of j){if(!KIND[c.type]||c.manufacturer==='appl')continue;const n=String(c.name||''),i=n.indexOf(': '),name=(i>0?n.slice(i+2):n||path.basename(f,'.component')).trim();if(name)o.push({kind:KIND[c.type],maker:i>0?n.slice(0,i).trim():'',name})}}catch(e){}};
  let k=0;await Promise.all([...Array(6)].map(async()=>{while(k<L.length)await one(L[k++])}));return o}
const id=x=>`${x.kind}/${norm(x.maker)}/${norm(x.name)}`;
function build(aus,menu){const m=new Map(),by=new Map();
  const add=x=>{x.id=id(x);if(m.has(x.id))return;m.set(x.id,x);const k=x.kind+norm(x.name);by.has(k)?by.get(k).push(x):by.set(k,[x])};
  for(const a of aus)add({...a,type:typeOf(a.name,a.kind)});
  for(const k in NATIVE)for(const t in NATIVE[k])for(const n of NATIVE[k][t].split('|'))add({kind:k,name:n,maker:'',native:true,type:t});
  for(const p of menu||[]){const name=p[p.length-1],au=/^\s*(audio[ -]units?|au\b)/i.test(p[0]),maker=au&&p.length>2?p[1]:'';
    const l=(by.get('audio'+norm(name))||[]).filter(x=>au!==!!x.native),hit=l.find(x=>norm(x.maker)===norm(maker))||(l.length===1?l[0]:null);
    if(hit){if(!hit.path)hit.path=p}else add({kind:'audio',name,maker,native:!au,type:typeOf(name,'audio'),path:p})}
  return[...m.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt',{sensitivity:'base'}))}
const auval=()=>new Promise(ok=>execFile(process.env.MP_AUVAL||'/usr/bin/auval',['-a'],{timeout:60000,maxBuffer:1<<26},(e,o)=>ok([parse(o||''),e?'auval: '+(e.killed?'demorou demais':'código '+e.code):''])));
async function scan(menu){let a=[],err='';if(!process.env.MP_AUVAL)a=await folders();if(!a.length)[a,err]=await auval();
  return{list:build(a.map(x=>({...x})),menu),found:a.length,err,aus:a}}
module.exports={scan,parse,build,norm,run,typeOf};
