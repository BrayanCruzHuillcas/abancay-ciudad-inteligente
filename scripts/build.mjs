import {readFileSync,writeFileSync,existsSync,rmSync,mkdirSync,cpSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url));process.chdir(root);
rmSync('dist',{recursive:true,force:true});mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
if(existsSync('.openai/hosting.json'))cpSync('.openai/hosting.json','dist/.openai/hosting.json');
else writeFileSync('dist/.openai/hosting.json',JSON.stringify({d1:'DB',r2:'BUCKET'}));
cpSync('drizzle','dist/drizzle',{recursive:true});
const files=[['HTML','frontend/index.html'],['CSS','frontend/styles.css'],['JS','frontend/app.js']];
let contents=files.map(([name,p])=>'const '+name+' = '+JSON.stringify(readFileSync(p,'utf8'))+';').join('\n');
if(existsSync('backend/catalog.json')){
 contents+='\nconst BASE = '+readFileSync('backend/catalog.json','utf8')+';\n';
 const images={};for(const name of ['hero','atlas'])for(const ext of ['webp','jpg','png']){const p='assets/'+name+'.'+ext;if(existsSync(p)){images[name]={mime:ext==='jpg'?'image/jpeg':'image/'+ext,body:readFileSync(p).toString('base64')};break}}
 contents+='const IMAGES = '+JSON.stringify(images)+';\n';
}
writeFileSync('dist/server/index.js',contents+'\n'+readFileSync('backend/worker.js','utf8'));
console.log('Build listo en dist/');
