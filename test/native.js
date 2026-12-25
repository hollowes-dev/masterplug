// app + motor simulado: permissão negada no macOS 27.3, liberação e inserção
const {_electron}=require('playwright-core'),fs=require('fs'),path=require('path'),assert=require('assert');const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{fs.rmSync('/tmp/mpn',{recursive:true,force:true});fs.writeFileSync('/tmp/auval','#!/bin/sh\ncat '+__dirname+'/auval.txt\n',{mode:0o755});fs.writeFileSync('/tmp/mode','negado');fs.rmSync('/tmp/englog',{force:true});
 fs.writeFileSync('/tmp/eng','#!/bin/sh\nexport ASAN_OPTIONS=detect_leaks=0 MODE="$(cat /tmp/mode)"\nexec '+__dirname+'/engine-mock "$@" 2>>/tmp/englog\n',{mode:0o755});
 const a=await _electron.launch({args:['--no-sandbox','--user-data-dir=/tmp/mpn',path.join(__dirname,'..')],env:{...process.env,MP_ENGINE:'/tmp/eng',MP_DENY:'1',MP_OS:'27.3',MP_OSA:'/bin/false',MP_AUVAL:'/tmp/auval',MP_NOUPD:'1'},executablePath:require('electron')}),w=await a.firstWindow(),err=[];w.on('pageerror',e=>err.push(e.message));
 await w.waitForSelector('#news',{state:'visible'});await w.click('#newsOk');assert(await w.isVisible('#perm2'));assert.match(await w.textContent('#steps'),/Ignorar a Proteção/);await w.screenshot({path:'/tmp/p1.png'});
 await w.click('#pback');for(let i=0;i<60&&!(await w.evaluate("S.list.some(x=>x.name==='Pro-Q 3')"));i++)await wait(100);
 await w.fill('#q','proq');await w.press('#q','Enter');await wait(800);await a.evaluate(({BrowserWindow:B})=>B.getAllWindows()[0].show());assert(await w.isVisible('#perm2'),'negado abre os passos');assert(!/\[0/.test(fs.readFileSync('/tmp/englog','utf8')));
 fs.writeFileSync('/tmp/mode','');for(let i=0;i<60&&await w.isVisible('#perm2');i++)await wait(100);assert(!(await w.isVisible('#perm2')),'libera sozinho');assert.match(await w.textContent('#msg'),/liberada/);
 for(const q of['proq','proc'])  {await w.fill('#q',q);await w.press('#q','Shift+Enter')}
 const t=await w.evaluate("(async()=>{const t=performance.now();await go(queue.map(x=>x.id),()=>{queue=[];tray()});return performance.now()-t})()");console.log('app + motor, 2 plugins:',Math.round(t),'ms (com programa de teste mais lento)');
 assert.match(fs.readFileSync('/tmp/englog','utf8'),/\[0:FF Pro-Q 3\/Mono\] \[1:FF Pro-C 2\/Mono\]/);const c=JSON.parse(fs.readFileSync('/tmp/mpn/config.json'));assert.equal(Object.keys(c.paths).length,2);
 fs.writeFileSync('/tmp/mode','fechado');await w.fill('#q','proq');await w.press('#q','Enter');await wait(700);assert.match(await w.textContent('#msg'),/não está aberto/);
 fs.writeFileSync('/tmp/mode','semMenu');await w.fill('#q','proq');await w.press('#q','Enter');for(let i=0;i<50&&!(await w.isVisible('#cd'));i++)await wait(100);await w.screenshot({path:'/tmp/p2.png'});await w.click('#cd');await wait(600);const clip=await a.evaluate(({clipboard})=>clipboard.readText());assert.match(clip,/menu NAO lido/);assert.match(clip,/nomenu/);
 assert.deepEqual(err,[]);console.log('nativo ok');await a.close()})().catch(e=>{console.error(e);process.exit(1)});
