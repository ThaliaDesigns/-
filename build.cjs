const fs=require('fs'),path=require('path');
const root=__dirname,sourceRoot=path.join(root,'src');
let esbuild;
if(process.platform==='win32'&&process.arch==='x64'){
 process.env.ESBUILD_BINARY_PATH=path.join(root,'tools','esbuild.exe');
 esbuild=require('./tools/esbuild/lib/main.js');
}else{
 try{esbuild=require('esbuild')}catch{console.error('Please run npm install first on this platform.');process.exit(1)}
}
(async()=>{
 const result=await esbuild.build({entryPoints:['game.js'],absWorkingDir:sourceRoot,bundle:true,minify:true,format:'iife',write:false,tsconfigRaw:{},plugins:[{name:'local-source-files',setup(builder){
  builder.onResolve({filter:/.*/},args=>({path:args.path==='three'?path.join(sourceRoot,'three/build/three.module.js'):path.resolve(args.importer?path.dirname(args.importer):sourceRoot,args.path),namespace:'local'}));
  builder.onLoad({filter:/.*/,namespace:'local'},args=>({contents:fs.readFileSync(args.path,'utf8'),loader:'js'}));
 }}]});
 let html=fs.readFileSync(path.join(sourceRoot,'template.html'),'utf8');
 html=html.replace('/* SOUND_BUNDLE */',()=>fs.readFileSync(path.join(sourceRoot,'sound.js'),'utf8')).replace('/* TICKET_BUNDLE */',()=>fs.readFileSync(path.join(sourceRoot,'ticket.js'),'utf8')).replace('/* GAME_BUNDLE */',()=>result.outputFiles[0].text);
 const output=path.join(root,'play','准点开溜.html');fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,html);console.log('Built: '+output+' ('+Buffer.byteLength(html)+' bytes)');
})().catch(error=>{console.error(error);process.exit(1)});
