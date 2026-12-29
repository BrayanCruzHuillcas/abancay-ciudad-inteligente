// Development simulator only. Never bind to a public interface or use as production authentication.
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir,readdir,readFile,writeFile,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url));process.chdir(root);
const local=resolve('.local'),objects=join(local,'objects');
await mkdir(objects,{recursive:true});
const sqlite=new DatabaseSync(join(local,'development.sqlite'));
sqlite.exec('PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS _local_migrations(name TEXT PRIMARY KEY)');
for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort()){
 if(sqlite.prepare('SELECT name FROM _local_migrations WHERE name=?').get(file))continue;
 sqlite.exec('BEGIN');try{sqlite.exec(await readFile(join('drizzle',file),'utf8'));sqlite.prepare('INSERT INTO _local_migrations VALUES (?)').run(file);sqlite.exec('COMMIT')}catch(err){sqlite.exec('ROLLBACK');throw err}
}
function objectPath(key){if(!/^[a-zA-Z0-9/_-]+$/.test(key)||key.includes('..'))throw new Error('Invalid object key');return join(objects,key)}
const env={
 OWNER_EMAIL:process.env.OWNER_EMAIL||'owner@example.test',
 DB:{
  prepare(sql){return {bind(...params){const stmt=sqlite.prepare(sql);return {async first(){return stmt.get(...params)},async all(){return {results:stmt.all(...params)}},async run(){return {meta:{changes:stmt.run(...params).changes}}}}}}},
  async batch(statements){sqlite.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());sqlite.exec('COMMIT');return result}catch(err){sqlite.exec('ROLLBACK');throw err}}
 },
 BUCKET:{
  async put(key,value,metadata){const p=objectPath(key);await mkdir(dirname(p),{recursive:true});await writeFile(p,Buffer.from(value));await writeFile(p+'.json',JSON.stringify(metadata.httpMetadata||{}))},
  async get(key){try{const p=objectPath(key);return {body:await readFile(p),httpMetadata:JSON.parse(await readFile(p+'.json','utf8'))}}catch{return null}},
  async delete(key){const p=objectPath(key);await rm(p,{force:true});await rm(p+'.json',{force:true})}
 }
};
const worker=(await import(pathToFileURL(resolve('dist/server/index.js')).href)).default;
const port=Number(process.env.DEV_PORT||8080);if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('DEV_PORT inválido');
const origin='http://127.0.0.1:'+port, sessions=new Set();
const mockEmail=process.env.DEV_USER_EMAIL||'owner@example.test';
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url||'/',origin),cookie=String(req.headers.cookie||'').match(/(?:^|; )local_session=([a-f0-9-]{36})/)?.[1];
  if(url.pathname==='/signin-with-chatgpt'){const token=randomUUID();sessions.add(token);res.writeHead(302,{'Set-Cookie':'local_session='+token+'; Path=/; HttpOnly; SameSite=Strict','Location':'/'});return res.end()}
  if(url.pathname==='/signout-with-chatgpt'){sessions.delete(cookie);res.writeHead(302,{'Set-Cookie':'local_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict','Location':'/'});return res.end()}
  const headers=new Headers();for(const [k,v] of Object.entries(req.headers)){if(v&&!k.startsWith('oai-authenticated-')&&!['host','connection','content-length'].includes(k))headers.set(k,Array.isArray(v)?v.join(', '):v)}
  if(cookie&&sessions.has(cookie)){headers.set('oai-authenticated-user-id','local:'+mockEmail);headers.set('oai-authenticated-user-email',mockEmail);headers.set('oai-authenticated-user-full-name','Cuenta local de prueba')}
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>5*1024*1024){res.writeHead(413);return res.end('Archivo demasiado grande')}chunks.push(chunk)}
  const body=['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks);
  const result=await worker.fetch(new Request(url,{method:req.method,headers,body}),env);
  res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
 }catch(err){console.error(err.message);if(!res.headersSent)res.writeHead(500);res.end('Error en servidor local')}
});
server.listen(port,'127.0.0.1',()=>console.log('DESARROLLO LOCAL (sin autenticación real): '+origin+' — usa Iniciar sesión para simular '+mockEmail+'; no expongas este puerto a internet.'));
