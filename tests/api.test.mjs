import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_initial.sql','utf8'));
db.exec(readFileSync('drizzle/0001_public_access.sql','utf8'));
const objects=new Map();
const env={OWNER_EMAIL:"owner@example.test",
 DB:{
  prepare(sql){return {bind(...params){const stmt=db.prepare(sql);return {async first(){return stmt.get(...params)},async all(){return {results:stmt.all(...params)}},async run(){return {meta:{changes:stmt.run(...params).changes}}}}}}},
  async batch(statements){db.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}
 },
 BUCKET:{async put(k,v,metadata){objects.set(k,{body:v,httpMetadata:metadata.httpMetadata})},async get(k){return objects.get(k)},async delete(k){objects.delete(k)}}
};
const source=readFileSync('dist/server/index.js','utf8');
const worker=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
async function req(path,user='owner',method='GET',body){
 const headers={};if(user){headers['oai-authenticated-user-id']=user;headers['oai-authenticated-user-email']=user+'@example.test';headers['oai-authenticated-user-full-name']=user}
 if(body&&!(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
 return worker.fetch(new Request('https://test.local'+path,{headers,method,body}),env)
}
async function check(path,user,method,body,status=200){const response=await req(path,user,method,body);assert.equal(response.status,status,await response.clone().text());return response.json()}
assert.equal((await check('/api/me','owner')).role,'administrador');
assert.equal((await check('/api/me','citizen')).role,'ciudadano');
assert.equal((await check('/api/me',null)).authenticated,false);
assert.equal((await req('/api/reports?view=mine',null)).status,401);
assert.equal((await req('/api/reports?view=public',null)).status,200);
assert.equal((await req('/api/reports',null,'POST',new FormData())).status,401);
db.exec("UPDATE users SET role='administrador' WHERE id='citizen'");assert.equal((await check('/api/me','citizen')).role,'ciudadano');
const form=new FormData();
for(const [k,v] of Object.entries({title:'Bache en Avenida',category:'Vías y veredas',description:'Un bache profundo impide el tránsito',district:'Abancay',reference:'Cerca de un parque',lat:'-13.636',lng:'-72.879'}))form.set(k,v);
form.set('photo',new Blob([new Uint8Array([255,216,255,1,2,3])],{type:'image/jpeg'}),'test.jpg');
const made=await check('/api/reports','citizen','POST',form,201);
assert.match(made.code,/^ACI-/);
const mine=await check('/api/reports?view=mine','citizen');
assert.equal(mine.reports.length,1);
assert.equal((await check('/api/reports?view=public','other')).reports.length,0);
assert.equal((await req('/api/reports/'+made.id,'other')).status,404);
assert.equal((await req('/api/reports/'+made.id+'/photo','other')).status,404);
assert.equal((await req('/api/reports/'+made.id+'/photo','owner')).status,200);
const payload={status:'En atención',priority:'Alta',department:'Infraestructura',note:'Se derivó a evaluación.',public_approved:true};
assert.equal((await req('/api/reports/'+made.id,'citizen','PATCH',payload)).status,403);
await check('/api/reports/'+made.id,'owner','PATCH',payload);
const publicData=await check('/api/reports?view=public',null);assert.equal(publicData.reports.length,1);assert.equal(publicData.reports[0].lat,undefined);assert.equal(publicData.reports[0].reference,undefined);
const hidden=await check('/api/reports/'+made.id,null);assert.equal(hidden.restricted,true);assert.equal(hidden.report.description,undefined);
const detail=await check('/api/reports/'+made.id,'citizen');
assert.equal(detail.report.status,'En atención');assert.equal(detail.events.length,2);assert.equal(detail.report.hasPhoto,true);
assert.equal((await req('/api/users','citizen')).status,403);
await check('/api/users','owner','PATCH',{id:'other',role:'operador'});
assert.equal((await check('/api/me','other')).role,'operador');
assert.equal((await req('/api/export','citizen')).status,403);
assert.match(await (await req('/api/export','other')).text(),/ACI-/);
assert.equal((await check('/api/summary','citizen')).mine,1);
assert.equal((await req('/')).status,200);
console.log('PASS: autenticación, roles, reporte, evidencia, privacidad, permisos, seguimiento, exportación, estadísticas y HTML.');
