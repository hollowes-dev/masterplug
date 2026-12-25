const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('assert');
(async()=>{fs.rmSync('/tmp/mpud',{recursive:true,force:true});const M={'Audio Units':{FabFilter:['FF Pro-C 2','FF Pro-Q 3'],Soundtoys:['Decapitator','EchoBoy']},Dynamics:['Compressor']};
 fs.writeFileSync('/tmp/mp-sim.json',JSON.stringify({insp:true,ins:[],log:[],menu:M}));fs.writeFileSync('/tmp/auval','#!/bin/sh\ncat '+__dirname+'/auval.txt\n',{mode:0o755});fs.chmodSync(__dirname+'/sim.js',0o755);
 const a=await _electron.launch({args:['--no-sandbox','--user-data-dir=/tmp/mpud',path.join(__dirname,'..')],env:{...process.env,SIM:'/tmp/mp-sim.json',MP_OSA:__dirname+'/sim.js',MP_AUVAL:'/tmp/auval',MP_NOUPD:'1'},executablePath:require('electron')}),w=await a.firstWindow(),err=[];w.on('pageerror',e=>err.push(e.message));w.on('console',m=>m.type()==='error'&&err.push(m.text()));
 await w.waitForSelector('.it');await w.waitForSelector('#news',{state:'visible'});await w.screenshot({path:'/tmp/u0.png'});await w.click('#newsOk');const top=()=>w.textContent('#o0 b'),sim=()=>JSON.parse(fs.readFileSync('/tmp/mp-sim.json')),until=async f=>{for(let i=0;i<150;i++){if(await w.evaluate(f))return;await new Promise(r=>setTimeout(r,100))}throw new Error('tempo '+f)},idle=()=>until('!working');
 const vis=()=>a.evaluate(({BrowserWindow:B})=>B.getAllWindows()[0].show());await w.screenshot({path:'/tmp/s1.png'});
 for(const [q,x] of [['proq','Pro-Q 3'],['fab comp','Pro-C 2'],['kontakt','Kontakt 7'],['channel eq','Channel EQ'],['reverb valhalla','ValhallaVintageVerb'],['l2','L2 Ultramaximizer Stereo'],['dist','Distortion']]){await w.fill('#q',q);const g=await top();console.log(q,'=>',g);if(q!=='dist')assert.equal(g,x)}
 await w.fill('#q','reverb');await w.screenshot({path:'/tmp/s2.png'});
 await w.fill('#q','proq');await w.press('#q','Control+d');await w.press('#q','Enter');await idle();assert.equal(sim().ins[0],'FF Pro-Q 3');
 await vis();for(const q of['pro-c','echoboy','decap']){await w.fill('#q',q);await w.press('#q','Shift+Enter')}await w.fill('#cn','Voz principal');await w.fill('#q','');await w.screenshot({path:'/tmp/s3.png'});
 await w.click('#cf [type=submit]');await w.waitForSelector('#tray',{state:'hidden'});await w.fill('#q','voz');assert.equal(await top(),'Voz principal');await w.press('#q','Enter');await idle();assert.deepEqual(sim().ins,['FF Pro-Q 3','FF Pro-C 2','EchoBoy','Decapitator']);
 await w.fill('#q','serum');await w.press('#q','Enter');await idle();console.log(await w.textContent('#msg'));await w.screenshot({path:'/tmp/s5.png'});
 const s=sim();s.ins=[];fs.writeFileSync('/tmp/mp-sim.json',JSON.stringify(s));
 await w.click('#gear');await w.click('#sync');await w.waitForFunction(()=>/lidos do Logic/.test(document.getElementById('msg').textContent));await w.screenshot({path:'/tmp/s4.png'});
 assert.deepEqual(err,[]);console.log('ui ok');await a.close()})().catch(e=>{console.error(e);process.exit(1)});
