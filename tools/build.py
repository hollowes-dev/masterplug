# Monta o .app no Linux, assina (ad hoc) e gera o .dmg. Uso: python3 tools/build.py
import subprocess as sp,struct,os,shutil,json,re
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));B='/tmp/mp';os.chdir(R);V=json.load(open('package.json'))['version']
shutil.rmtree(B,ignore_errors=True);os.makedirs(B+'/src')
for f in ['boot.js','updater.js','main.js','preload.js','logic.js','catalog.js','ui','assets','bin']:sp.check_call(['cp','-r',f,B+'/src/'])
p=json.load(open('package.json'));p.pop('devDependencies',None);json.dump(p,open(B+'/src/package.json','w'))
d=b''
for t,s in [(b'ic07',128),(b'ic08',256),(b'ic09',512),(b'ic10',1024),(b'ic11',32),(b'ic12',64)]:
    x=sp.check_output(['rsvg-convert','-w',str(s),'assets/icon.svg']);d+=t+struct.pack('>I',len(x)+8)+x
open(B+'/icon.icns','wb').write(b'icns'+struct.pack('>I',len(d)+8)+d)
E=json.load(open('node_modules/electron/package.json'))['version']
js=f"""require('@electron/packager').packager({{dir:'{B}/src',out:'{B}/out',name:'Master Plug',platform:'darwin',arch:'x64',electronVersion:'{E}',appBundleId:'br.masterlive.plug',appVersion:'{V}',buildVersion:'{V}',icon:'{B}/icon.icns',asar:false,overwrite:true,prune:false,appCategoryType:'public.app-category.music',extendInfo:{{LSUIElement:true,NSAppleEventsUsageDescription:'O Master Plug lê a janela do Logic Pro para inserir o plugin escolhido.'}}}}).then(console.log,e=>{{console.error(e);process.exit(1)}})"""
sp.check_call(['node','-e',js]);A=B+'/out/Master Plug-darwin-x64/Master Plug.app'
sp.check_call([os.environ['RCODESIGN'],'sign',A],stderr=sp.DEVNULL)
g=open(os.environ['DMGPY']).read()
g=re.sub(r"^src=.*$",f"src='{A}';root='{B}/root';iso='{B}/mp.iso';out='{R}/Master-Plug.dmg'",g,count=1,flags=re.M).replace("'Master Bounce'","'Master Plug'")
open(B+'/dmg.py','w').write(g);sp.check_call(['python3',B+'/dmg.py'])
