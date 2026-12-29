const CATEGORIES = {'Limpieza pública':'Gestión ambiental','Vías y veredas':'Infraestructura','Alumbrado público':'Servicios públicos','Agua y saneamiento':'Saneamiento','Áreas verdes':'Gestión ambiental','Seguridad ciudadana':'Seguridad ciudadana','Otros':'Atención ciudadana'};
const STATES = ['Recibido','En revisión','En atención','Resuelto','Rechazado'];
const PRIORITIES = ['Normal','Alta','Urgente'];
const DISTRICTS = ['Abancay','Tamburco','Otros sectores'];
const ROLES = ['ciudadano','operador'];
const headers = {'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'SAMEORIGIN','Permissions-Policy':'geolocation=(self)','Cache-Control':'no-store'};
const response = (value,status=200) => new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const fail = (message,status=400) => response({error:message},status);
const staticResponse = (value,type) => new Response(value,{headers:{...headers,'Content-Type':type,'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src https://www.openstreetmap.org; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com"}});
const clean = (v,max) => typeof v==='string'?v.trim().slice(0,max):'';
const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const staff = u => !!u && (u.role==='administrador' || u.role==='operador');
const ownerEmail = env => clean(env.OWNER_EMAIL,254).toLowerCase();
const isOwner = (env,email) => !!ownerEmail(env) && clean(email,254).toLowerCase()===ownerEmail(env);
const db = (env,sql,...args) => env.DB.prepare(sql).bind(...args);
const select = 'id,code,title,category,district,reference,lat,lng,status,priority,department,created_at,updated_at,public_approved';
async function userFor(request,env) {
 const id=request.headers.get('oai-authenticated-user-id');
 if(!id) return null;
 let email=clean(request.headers.get('oai-authenticated-user-email'),254)||'';
 let name=request.headers.get('oai-authenticated-user-full-name')||email.split('@')[0]||'Ciudadano';
 if(request.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8') try{name=decodeURIComponent(name)}catch{}
 // Only the verified owner email (configured server-side) can administer the Site.
 // Pre-publication roles are deliberately ignored; operator grants must be assigned again.
 await db(env,"INSERT INTO users(id,name,email,role) VALUES(?,?,?,'ciudadano') ON CONFLICT(id) DO UPDATE SET name=excluded.name,email=excluded.email",id,clean(name,100),email).run();
 const grant=await db(env,'SELECT role FROM role_grants WHERE user_id=?',id).first();
 return {id,name:clean(name,100),email,role:isOwner(env,email)?'administrador':grant?.role||'ciudadano'};
}
function csvCell(value) { let s=String(value??''); if(/^[=+\-@\t\r]/.test(s))s="'"+s; return '"'+s.replace(/"/g,'""')+'"'; }
function imageType(bytes) {
 if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'image/jpeg';
 if(bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47)return 'image/png';
 if(String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
 return '';
}
async function api(request,env,url){
 const method=request.method,path=url.pathname;
 const origin=request.headers.get('origin');
 if(!['GET','HEAD'].includes(method)&&origin&&origin!==url.origin)return fail('Origen no autorizado.',403);
 const user=await userFor(request,env);
 const admin=user?.role==='administrador', isStaff=staff(user);
 if(path==='/api/me'&&method==='GET') return response(user?{name:user.name,role:user.role,id:user.id,authenticated:true}:{name:'Visitante',role:'visitante',id:null,authenticated:false});
 const publicRead=method==='GET'&&(path==='/api/summary'||(path==='/api/reports'&&(!url.searchParams.get('view')||url.searchParams.get('view')==='public'))||/^\/api\/reports\/[a-zA-Z0-9-]+$/.test(path));
 if(!user&&!publicRead)return fail('Inicia sesión para continuar.',401);
 if(path==='/api/reports'&&method==='GET'){
  const view=url.searchParams.get('view')||'public';
  if(!['public','mine','staff'].includes(view))return fail('Vista inválida.');
  if(view==='staff'&&!isStaff)return fail('No tienes permiso.',403);
  if(view==='mine'&&!user)return fail('Inicia sesión.',401);
  const where=view==='mine'?'WHERE author_id=?':view==='public'?'WHERE public_approved=1':'';
  const args=view==='mine'?[user.id]:[];
  // Public transparency view intentionally omits name, exact reference and coordinates.
  const fields=(view==='mine'||(view==='staff'&&isStaff))?select:'id,code,title,category,district,status,priority,department,created_at,updated_at';
  const result=await db(env,`SELECT ${fields} FROM reports ${where} ORDER BY created_at DESC LIMIT 500`,...args).all();
  return response({reports:result.results});
 }
 if(path==='/api/summary'&&method==='GET'){
  const visibility=isStaff?'':' WHERE public_approved=1';
  const counts=(await db(env,'SELECT status,COUNT(*) count FROM reports'+visibility+' GROUP BY status').all()).results;
  const categories=(await db(env,'SELECT category,COUNT(*) count FROM reports'+visibility+' GROUP BY category ORDER BY count DESC').all()).results;
  const mine=user?(await db(env,'SELECT COUNT(*) count FROM reports WHERE author_id=?',user.id).first()).count:0;
  return response({counts,categories,mine});
 }
 if(path==='/api/reports'&&method==='POST'){
  if(Number(request.headers.get('content-length')||0)>4*1024*1024)return fail('El archivo supera el límite permitido.',413);
  const n=await db(env,"SELECT COUNT(*) count FROM reports WHERE author_id=? AND created_at>=?",user.id,new Date(Date.now()-86400000).toISOString()).first();
  if(n.count>=10)return fail('Has alcanzado el límite diario de 10 reportes.',429);
  const form=await request.formData();
  const title=clean(form.get('title'),100),category=clean(form.get('category'),60),description=clean(form.get('description'),1500),district=clean(form.get('district'),60),reference=clean(form.get('reference'),200);
  if(title.length<8||description.length<20||reference.length<5||!Object.hasOwn(CATEGORIES,category)||!DISTRICTS.includes(district))return fail('Completa los campos con información válida.');
  let lat=null,lng=null;
  const latText=clean(form.get('lat'),30),lngText=clean(form.get('lng'),30);
  if(latText||lngText){lat=Number(latText);lng=Number(lngText);if(!latText||!lngText||!Number.isFinite(lat)||!Number.isFinite(lng)||lat< -14.2||lat> -13.1||lng< -73.5||lng> -72.3)return fail('Las coordenadas no corresponden al área de servicio aproximada.');}
  const id=uuid(),code='ACI-'+id.slice(0,8).toUpperCase(),created=now();
  const photo=form.get('photo');let photoKey=null;
  if(photo&&typeof photo!=='string'&&photo.size){
   if(photo.size>3*1024*1024)return fail('La imagen no debe superar 3 MB.',413);
   const bytes=new Uint8Array(await photo.arrayBuffer());const type=imageType(bytes);
   if(!type)return fail('Solo se aceptan imágenes JPEG, PNG o WebP.');
   photoKey='reports/'+id;await env.BUCKET.put(photoKey,bytes,{httpMetadata:{contentType:type}});
  }
  try{
   await env.DB.batch([
    db(env,'INSERT INTO reports(id,code,author_id,title,category,description,district,reference,lat,lng,photo_key,department,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,code,user.id,title,category,description,district,reference,lat,lng,photoKey,CATEGORIES[category],created,created),
    db(env,'INSERT INTO events(id,report_id,actor_id,status,message,created_at) VALUES(?,?,?,?,?,?)',uuid(),id,user.id,'Recibido','Reporte registrado correctamente.',created)
   ]);
  } catch(e){if(photoKey)await env.BUCKET.delete(photoKey);throw e;}
  return response({id,code},201);
 }
 const match=path.match(/^\/api\/reports\/([a-zA-Z0-9-]+)(\/photo)?$/);
 if(match){
  const report=await db(env,'SELECT * FROM reports WHERE id=? OR code=?',match[1],match[1].toUpperCase()).first();
  if(!report)return fail('Reporte no encontrado.',404);
  const canRead=isStaff||!!user&&report.author_id===user.id;
  if(!canRead&&!report.public_approved)return fail('Reporte no encontrado.',404);
  if(match[2]&&method==='GET'){
   if(!canRead||!report.photo_key)return fail('Imagen no disponible.',404);
   const obj=await env.BUCKET.get(report.photo_key);if(!obj)return fail('Imagen no disponible.',404);
   return new Response(obj.body,{headers:{...headers,'Content-Type':obj.httpMetadata?.contentType||'application/octet-stream','Content-Disposition':'inline'}});
  }
  if(method==='GET'&&!match[2]){
   const events=canRead?(await db(env,'SELECT status,message,created_at FROM events WHERE report_id=? ORDER BY created_at ASC,id ASC',report.id).all()).results:[];
   const {author_id,photo_key,...safe}=report;
   if(!canRead){delete safe.description;delete safe.reference;delete safe.lat;delete safe.lng;}
   return response({report:{...safe,hasPhoto:canRead&&!!photo_key,mine:author_id===user?.id},events,restricted:!canRead});
  }
  if(method==='PATCH'&&!match[2]){
   if(!isStaff)return fail('No tienes permisos de gestión.',403);
   const data=await request.json(),status=clean(data.status,30),priority=clean(data.priority,15),department=clean(data.department,60),note=clean(data.note,500);
   if(!STATES.includes(status)||!PRIORITIES.includes(priority)||!Object.values(CATEGORIES).includes(department)||note.length<5)return fail('Completa el estado, prioridad, área y una nota de seguimiento.');
   const updated=now();
   const approved=data.public_approved===true?1:data.public_approved===false?0:report.public_approved;
   const changes='Estado: '+status+' · Prioridad: '+priority+' · Área: '+department+'. '+note;
   await env.DB.batch([
    db(env,'UPDATE reports SET status=?,priority=?,department=?,updated_at=?,public_approved=? WHERE id=?',status,priority,department,updated,approved,report.id),
    db(env,'INSERT INTO events(id,report_id,actor_id,status,message,created_at) VALUES(?,?,?,?,?,?)',uuid(),report.id,user.id,status,changes,updated)
   ]);
   return response({ok:true});
  }
 }
 if(path==='/api/users'&&method==='GET'){
  if(!admin)return fail('Solo administradores.',403);
  const rows=(await db(env,'SELECT u.id,u.name,u.email,u.created_at,g.role FROM users u LEFT JOIN role_grants g ON g.user_id=u.id ORDER BY u.created_at DESC LIMIT 500').all()).results;
  return response({users:rows.map(r=>({...r,role:isOwner(env,r.email)?'administrador':r.role||'ciudadano'}))});
 }
 if(path==='/api/users'&&method==='PATCH'){
  if(!admin)return fail('Solo administradores.',403);
  const data=await request.json(),role=clean(data.role,30),id=clean(data.id,200);
  if(!ROLES.includes(role)||!id||id===user.id)return fail('No puedes modificar tu propio rol.');
  const target=await db(env,'SELECT id,email FROM users WHERE id=?',id).first();
  if(!target||isOwner(env,target.email))return fail('Usuario no disponible.',404);
  await db(env,'INSERT INTO role_grants(user_id,role) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET role=excluded.role',id,role).run();return response({ok:true});
 }
 if(path==='/api/export'&&method==='GET'){
  if(!isStaff)return fail('No tienes permiso.',403);
  const rows=(await db(env,'SELECT code,title,category,district,status,priority,department,created_at,updated_at FROM reports ORDER BY created_at DESC LIMIT 10000').all()).results;
  const fields=['code','title','category','district','status','priority','department','created_at','updated_at'];
  const csv='\ufeff'+['Código,Título,Categoría,Sector,Estado,Prioridad,Área,Registro,Actualización',...rows.map(r=>fields.map(k=>csvCell(r[k])).join(','))].join('\r\n');
  return new Response(csv,{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="incidencias-abancay.csv"'}});
 }
 return fail('Ruta no encontrada.',404);
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  try{
   if(url.pathname==='/')return staticResponse(HTML,'text/html; charset=utf-8');
   if(url.pathname==='/styles.css')return staticResponse(CSS,'text/css; charset=utf-8');
   if(url.pathname==='/app.js')return staticResponse(JS,'text/javascript; charset=utf-8');
   if(url.pathname==='/api/health')return response({service:'Abancay Ciudad Inteligente',ok:!!env.DB});
   if(url.pathname.startsWith('/api/'))return await api(request,env,url);
   return new Response('No encontrado',{status:404,headers});
  }catch(err){console.error('API error:',err?.message);return fail('No se pudo completar la operación. Intenta nuevamente.',500);}
 }
};
