'use strict';
const categories=['Limpieza pública','Vías y veredas','Alumbrado público','Agua y saneamiento','Áreas verdes','Seguridad ciudadana','Otros'];
const departments=['Gestión ambiental','Infraestructura','Servicios públicos','Saneamiento','Seguridad ciudadana','Atención ciudadana'];
const states=['Recibido','En revisión','En atención','Resuelto','Rechazado'];
const priorities=['Normal','Alta','Urgente'];
const districts=['Abancay','Tamburco','Otros sectores'];
const roles=['ciudadano','operador'];
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={user:null,page:'inicio',reports:[],summary:null};
const isStaff=()=>state.user&&['administrador','operador'].includes(state.user.role);
const isAdmin=()=>state.user?.role==='administrador';
const date=s=>s?new Intl.DateTimeFormat('es-PE',{dateStyle:'short',timeStyle:'short',timeZone:'America/Lima'}).format(new Date(s.includes('T')?s:s.replace(' ','T')+'Z')):'—';
const opts=(items,current='',placeholder='')=>(placeholder?'<option value="">'+esc(placeholder)+'</option>':'')+items.map(x=>'<option'+(x===current?' selected':'')+' value="'+esc(x)+'">'+esc(x)+'</option>').join('');
const statusClass=s=>({'Recibido':'recibido','En revisión':'revision','En atención':'atencion','Resuelto':'resuelto','Rechazado':'rechazado'}[s]||'');
const badge=s=>'<span class="pill '+statusClass(s)+'">'+esc(s)+'</span>';
const priorityBadge=s=>'<span class="pill '+(s==='Urgente'?'urgente':s==='Alta'?'alta':'')+'">'+esc(s)+'</span>';
const head=(title,desc,action='')=>'<div class="section-title"><div><h1>'+esc(title)+'</h1><p class="subtitle">'+esc(desc)+'</p></div>'+action+'</div>';
const newButton='<button class="btn" data-page="nuevo">＋ Nuevo reporte</button>';
const empty=(title,desc,action='')=>'<div class="empty"><div class="empty-symbol">▤</div><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p>'+action+'</div>';
let toastTimer;
function toast(message){const t=$('#toast');t.textContent=message;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),4800)}
async function api(path,options={}){
 const res=await fetch(path,options);
 let data;try{data=await res.json()}catch{throw new Error('No se recibió una respuesta válida del servidor.')}
 if(!res.ok)throw new Error(data.error||'Error de conexión.');
 return data;
}
function errorHtml(err){return '<div class="error" role="alert">'+esc(err.message||err)+'</div>'}
function setContent(html){$('#content').innerHTML=html}
function mapMarkup(lat=-13.636,lng=-72.879,zoom=.025,marker=false){
 const a=Number(lat),b=Number(lng);if(!Number.isFinite(a)||!Number.isFinite(b))return '';
 const url='https://www.openstreetmap.org/export/embed.html?bbox='+[b-zoom,a-zoom,b+zoom,a+zoom].map(x=>x.toFixed(6)).join('%2C')+'&layer=mapnik'+(marker?'&marker='+a+'%2C'+b:'');
 const full='https://www.openstreetmap.org/?mlat='+a+'&mlon='+b+'#map=15/'+a+'/'+b;
 return '<iframe class="map-frame" loading="lazy" title="Mapa de ubicación en OpenStreetMap" src="'+esc(url)+'"></iframe><div class="map-caption"><span>© colaboradores de OpenStreetMap</span><a href="'+esc(full)+'" target="_blank" rel="noopener noreferrer">Abrir mapa</a></div>';
}
function table(rows,manage=false){
 if(!rows.length)return empty('No hay incidencias para mostrar','Los reportes que coincidan con esta búsqueda aparecerán aquí.');
 return '<div class="table-wrap"><table><thead><tr><th>Incidencia</th><th>Categoría</th><th>Estado</th>'+(manage?'<th>Prioridad</th>':'')+'<th>Sector</th><th>Actualización</th><th>Acción</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><strong>'+esc(r.title)+'</strong><small>'+esc(r.code)+'</small></td><td>'+esc(r.category)+'</td><td>'+badge(r.status)+'</td>'+(manage?'<td>'+priorityBadge(r.priority)+'</td>':'')+'<td>'+esc(r.district)+'</td><td>'+esc(date(r.updated_at))+'</td><td><button class="link-button" data-detail="'+esc(r.id)+'">'+(manage?'Gestionar':'Ver detalle')+'</button></td></tr>').join('')+'</tbody></table></div>';
}
function metric(icon,title,value,hint,kind=''){return '<div class="metric"><div class="metric-icon '+kind+'">'+icon+'</div><div><small>'+esc(title)+'</small><strong>'+value+'</strong><span class="hint">'+esc(hint)+'</span></div></div>'}
async function dashboard(){
 const [summary,listing]=await Promise.all([api('/api/summary'),api('/api/reports?view=public')]);if(state.page!=='inicio')return;
 const counts=Object.fromEntries(summary.counts.map(x=>[x.status,x.count])),total=summary.counts.reduce((a,b)=>a+b.count,0),inProgress=(counts['En revisión']||0)+(counts['En atención']||0);
 const stats=Object.fromEntries(summary.categories.map(x=>[x.category,x.count]));
 const name=state.user.authenticated?(state.user.name.split(' ')[0]||'ciudadano'):'visitante';
 setContent(head('Hola, '+name,'Conoce las incidencias de tu ciudad y participa en su mejora.',newButton)+
 '<section class="hero"><div><div class="tag">TU CIUDAD, TU VOZ</div><h2>Construyamos un mejor Abancay, juntos.</h2><p>Reporta problemas urbanos, consulta su avance y ayuda a identificar las necesidades de nuestros barrios.</p><button class="btn" data-page="nuevo">＋ Reportar incidencia</button></div><div class="city-art" aria-hidden="true"><div class="building"></div><div class="building"></div><div class="building"></div></div></section>'+
 '<div class="metrics">'+metric('▤','Reportes registrados',total,'Total visible')+metric('◷','Pendientes',counts['Recibido']||0,'Por revisar','yellow')+metric('↻','En seguimiento',inProgress,'En revisión o atención','blue')+metric('✓','Resueltos',counts['Resuelto']||0,'Incidencias cerradas')+'</div>'+
 '<div class="columns"><section class="card"><div class="card-header"><h2>Ubicación de la ciudad</h2><button class="link-button" data-page="comunidad">Ver comunidad</button></div>'+mapMarkup()+'</section><section class="card"><div class="card-header"><h2>Reportes por categoría</h2><span class="pill">'+total+' total</span></div>'+categories.map(c=>'<div class="bar-row"><div class="bar-label"><span>'+esc(c)+'</span><span>'+(stats[c]||0)+'</span></div><div class="bar"><i style="width:'+(total?(stats[c]||0)/total*100:0)+'%"></i></div></div>').join('')+'</section></div>'+
 '<section class="card bottom-card"><div class="card-header"><h2>Incidencias recientes</h2><button class="link-button" data-page="comunidad">Ver todos</button></div>'+(listing.reports.length?table(listing.reports.slice(0,5)):empty('Aún no hay reportes registrados','Sé la primera persona en reportar una incidencia en este piloto.',newButton))+'</section>');
}
function reportForm(){
 setContent(head('Nuevo reporte','Describe una incidencia urbana. El equipo de gestión podrá revisar su estado.')+
 '<section class="card form-card"><h2>Información de la incidencia</h2><p class="subtitle">Los campos marcados con * son obligatorios.</p><div class="notice warning">Este es un proyecto independiente y no sustituye a los canales de emergencia ni a una solicitud municipal oficial. Evita incluir nombres, rostros, documentos o domicilios privados.</div><form id="reportForm"><div class="form-grid">'+
 '<label class="full">Título del problema *<input required name="title" minlength="8" maxlength="100" placeholder="Ej. Baches en la vía principal"><span class="field-help">Utiliza un título claro. Se mostrará en la comunidad únicamente después de revisión.</span></label>'+
 '<label>Categoría *<select name="category" required>'+opts(categories,'','Selecciona categoría')+'</select></label><label>Sector *<select name="district" required>'+opts(districts,'','Selecciona sector')+'</select></label>'+
 '<label class="full">Referencia pública del lugar *<input name="reference" minlength="5" maxlength="200" required placeholder="Ej. Cerca del parque, frente a la avenida"><span class="field-help">Solo será visible para ti y el personal de gestión.</span></label>'+
 '<label class="full">Descripción *<textarea name="description" required minlength="20" maxlength="1500" placeholder="Explica qué ocurre, desde cuándo y cómo afecta al lugar."></textarea><span class="field-help">Entre 20 y 1500 caracteres.</span></label>'+
 '<div class="full"><h3>Ubicación geográfica (opcional)</h3><p class="field-help">Usa tu ubicación actual o ingresa las coordenadas del problema. Se mantienen privadas.</p><button type="button" class="btn secondary" id="geoBtn" style="margin-top:10px">◎ Usar mi ubicación</button><div id="geoMessage" class="field-help" role="status"></div></div>'+
 '<label>Latitud<input type="number" name="lat" min="-14.2" max="-13.1" step="any" placeholder="-13.636"></label><label>Longitud<input type="number" name="lng" min="-73.5" max="-72.3" step="any" placeholder="-72.879"></label><div class="full" id="geoMap"></div>'+
 '<label class="full">Fotografía (opcional)<input name="photo" type="file" accept="image/png,image/jpeg,image/webp"><span class="field-help">JPEG, PNG o WebP, hasta 3 MB. No subas imágenes con datos personales.</span><img hidden class="photo-preview" id="photoPreview" alt="Previsualización de evidencia"></label></div>'+
 '<label class="inline" style="margin-top:17px"><input style="width:18px;margin:0" type="checkbox" required> Confirmo que la información describe una incidencia real y no incluye datos personales innecesarios.</label><div id="formError"></div><div class="form-actions"><button type="button" class="btn secondary" data-page="inicio">Cancelar</button><button type="submit" class="btn" id="submitReport">Registrar reporte</button></div></form></section>');
 const f=$('#reportForm');let blob=null;
 const showMap=()=>{const la=f.elements.lat.value,lo=f.elements.lng.value;$('#geoMap').innerHTML=la&&lo&&f.elements.lat.validity.valid&&f.elements.lng.validity.valid?mapMarkup(+la,+lo,.004,true):''};
 f.elements.lat.addEventListener('change',showMap);f.elements.lng.addEventListener('change',showMap);
 $('#geoBtn').onclick=()=>{
  if(!navigator.geolocation){$('#geoMessage').textContent='Geolocalización no disponible. Ingresa coordenadas manualmente.';return}
  $('#geoMessage').textContent='Buscando ubicación…';
  navigator.geolocation.getCurrentPosition(p=>{f.elements.lat.value=p.coords.latitude.toFixed(6);f.elements.lng.value=p.coords.longitude.toFixed(6);$('#geoMessage').textContent='Ubicación obtenida. Comprueba que corresponde a la incidencia.';showMap()},()=>{$('#geoMessage').textContent='No se pudo obtener la ubicación. Puedes ingresarla manualmente.'},{timeout:12000,maximumAge:0});
 };
 f.elements.photo.onchange=()=>{if(blob)URL.revokeObjectURL(blob);const file=f.elements.photo.files[0];const preview=$('#photoPreview');if(!file){preview.hidden=true;return}if(file.size>3*1024*1024){f.elements.photo.value='';preview.hidden=true;toast('Selecciona una foto de hasta 3 MB.');return}blob=URL.createObjectURL(file);preview.src=blob;preview.hidden=false};
 f.onsubmit=async e=>{e.preventDefault();const b=$('#submitReport');b.disabled=true;b.textContent='Registrando…';$('#formError').innerHTML='';try{const result=await api('/api/reports',{method:'POST',body:new FormData(f)});if(blob)URL.revokeObjectURL(blob);toast('Reporte registrado: '+result.code);await navigate('mis');await openDetail(result.id)}catch(err){$('#formError').innerHTML=errorHtml(err);b.disabled=false;b.textContent='Registrar reporte'}};
}
async function reportListing(page){
 const mine=page==='mis',manage=page==='gestion',view=mine?'mine':manage?'staff':'public';
 const result=await api('/api/reports?view='+view);if(state.page!==page)return;
 state.reports=result.reports;
 const title=mine?'Mis reportes':manage?'Gestión de incidencias':'Comunidad';
 const desc=mine?'Consulta tu historial y los avances de cada reporte.':manage?'Revisa, prioriza, deriva y actualiza las incidencias registradas.':'Consulta la información pública de las incidencias de la ciudad.';
 setContent(head(title,desc,manage?'<a class="btn secondary" href="/api/export" download>Descargar CSV</a>':newButton)+
 (manage?'<div class="notice">Revisa que el título no contenga datos personales antes de habilitar su publicación. Los cambios de estado y las notas se guardan en el historial.</div>':'')+
 '<section class="card"><div class="filters"><label>Buscar por código o título<input id="search" placeholder="ACI-… o nombre del problema"></label><label>Estado<select id="filterStatus">'+opts(states,'','Todos')+'</select></label><label>Categoría<select id="filterCategory">'+opts(categories,'','Todas')+'</select></label>'+(manage?'<label>Prioridad<select id="filterPriority">'+opts(priorities,'','Todas')+'</select></label>':'')+'</div><div class="card-header"><h2>Incidencias</h2><span class="pill" id="resultCount"></span></div><div id="tableResult"></div></section>');
 function filter(){const q=$('#search').value.trim().toLowerCase(),s=$('#filterStatus').value,c=$('#filterCategory').value,p=$('#filterPriority')?.value||'';const filtered=state.reports.filter(r=>(!q||[r.code,r.title,r.district].some(x=>x.toLowerCase().includes(q)))&&(!s||r.status===s)&&(!c||r.category===c)&&(!p||r.priority===p));$('#resultCount').textContent=filtered.length+' reportes';$('#tableResult').innerHTML=filtered.length?table(filtered,manage):empty('Sin reportes para mostrar',mine?'Registra tu primera incidencia o modifica los filtros.':'Prueba otra búsqueda o registra una nueva incidencia.',mine?newButton:'')}
 $('#search').oninput=filter;$('#filterStatus').onchange=filter;$('#filterCategory').onchange=filter;if(manage)$('#filterPriority').onchange=filter;filter();
}
async function openDetail(id){
 const dialog=$('#dialog');$('#dialogContent').innerHTML='<div class="modal-title"><h2>Detalle del reporte</h2><button class="icon-button" data-close aria-label="Cerrar">×</button></div><div class="loading">Cargando…</div>';if(!dialog.open)dialog.showModal();
 try{
 const {report:r,events,restricted}=await api('/api/reports/'+encodeURIComponent(id));
 $('#dialogContent').innerHTML='<div class="modal-title"><div><p class="field-help">'+esc(r.code)+'</p><h2>'+esc(r.title)+'</h2></div><button class="icon-button" data-close aria-label="Cerrar">×</button></div><div class="inline">'+badge(r.status)+priorityBadge(r.priority)+'</div><div class="detail-grid">'+[['Categoría',r.category],['Sector',r.district],['Área responsable',r.department],['Fecha de registro',date(r.created_at)],['Última actualización',date(r.updated_at)],...(!restricted?[['Referencia',r.reference]]:[])].map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div>'+
 (restricted?'<div class="notice">La descripción, evidencia y ubicación exacta son privadas. Puedes consultar el estado de este reporte.</div>':'<h3>Descripción</h3><p class="detail-text">'+esc(r.description)+'</p>'+(r.lat!==null&&r.lng!==null?'<h3>Ubicación</h3>'+mapMarkup(r.lat,r.lng,.004,true):'')+(r.hasPhoto?'<h3 style="margin-top:14px">Evidencia fotográfica</h3><a target="_blank" rel="noopener" href="/api/reports/'+esc(r.id)+'/photo"><img class="photo-preview" src="/api/reports/'+esc(r.id)+'/photo" alt="Evidencia de la incidencia"></a>':'')+
 '<h3 style="margin-top:18px">Historial de seguimiento</h3><div class="timeline">'+events.map(e=>'<div class="event"><strong>'+esc(e.status)+'</strong><small>'+esc(date(e.created_at))+'</small><p>'+esc(e.message)+'</p></div>').join('')+'</div>')+
 (isStaff()?'<section class="card" style="background:#f6faf8;margin-top:15px"><h2>Actualizar gestión</h2><form id="updateForm"><div class="form-grid" style="margin-top:14px"><label>Estado<select name="status">'+opts(states,r.status)+'</select></label><label>Prioridad<select name="priority">'+opts(priorities,r.priority)+'</select></label><label class="full">Área derivada<select name="department">'+opts(departments,r.department)+'</select></label><label class="full"><input style="width:18px;margin:0" type="checkbox" name="public_approved" '+(r.public_approved?' checked':'')+'> Publicar título, categoría, sector y estado en Comunidad (tras revisión)</label><label class="full">Nota de seguimiento *<textarea name="note" required minlength="5" maxlength="500" placeholder="Describe la acción realizada o el motivo del cambio."></textarea></label></div><div id="updateError"></div><div class="form-actions"><button class="btn" type="submit">Guardar actualización</button></div></form></section>':'');
 if(isStaff())$('#updateForm').onsubmit=async e=>{e.preventDefault();const form=e.target,btn=form.querySelector('button[type=submit]');btn.disabled=true;const payload=Object.fromEntries(new FormData(form));payload.public_approved=form.elements.public_approved.checked;try{await api('/api/reports/'+encodeURIComponent(r.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});toast('Seguimiento actualizado.');await navigate(state.page,false);await openDetail(r.id)}catch(err){$('#updateError').innerHTML=errorHtml(err);btn.disabled=false}};
 }catch(err){$('#dialogContent').innerHTML='<div class="modal-title"><h2>Detalle</h2><button class="icon-button" data-close>×</button></div>'+errorHtml(err)}
}
async function users(){
 const result=await api('/api/users');if(state.page!=='usuarios')return;
 setContent(head('Usuarios y permisos','Administra el acceso al personal de gestión del piloto.')+'<div class="notice">Solo la cuenta propietaria autorizada puede administrar los permisos. Los nuevos usuarios ingresan como ciudadanos; vuelve a asignar operadores si corresponde.</div><section class="card"><div class="table-wrap"><table><thead><tr><th>Usuario</th><th>Correo</th><th>Rol</th><th>Acción</th></tr></thead><tbody>'+result.users.map(u=>'<tr><td>'+esc(u.name)+'</td><td>'+esc(u.email)+'</td><td><select data-role-user="'+esc(u.id)+'" '+(u.id===state.user.id?'disabled':'')+'>'+opts(u.role==='administrador'?['administrador']:roles,u.role)+'</select></td><td>'+(u.id===state.user.id?'<span class="pill">Tu cuenta</span>':'<button class="btn secondary" data-save-role="'+esc(u.id)+'">Guardar</button>')+'</td></tr>').join('')+'</tbody></table></div></section>');
}
function help(){setContent(head('Ayuda y privacidad','Conoce cómo funciona la plataforma y sus límites.')+'<div class="help-grid"><section class="card"><h2>¿Cómo reportar?</h2><ol class="list"><li>Selecciona Nuevo reporte.</li><li>Describe la incidencia y selecciona su categoría.</li><li>Agrega una ubicación y fotografía si deseas.</li><li>Consulta el estado en Mis reportes usando tu código.</li></ol></section><section class="card"><h2>Estados de seguimiento</h2><ul class="list"><li><strong>Recibido:</strong> registrado en el sistema.</li><li><strong>En revisión:</strong> evaluándose.</li><li><strong>En atención:</strong> gestionándose.</li><li><strong>Resuelto:</strong> atención registrada.</li><li><strong>Rechazado:</strong> no procede, con motivo.</li></ul></section><section class="card"><h2>Privacidad</h2><p>El título, categoría, sector general y estado aparecen en Comunidad después de revisarse. La descripción, ubicación exacta y fotografía se limitan a ti y a los usuarios autorizados de gestión. Evita incluir datos personales innecesarios y fotografías de personas identificables. El acceso se realiza mediante la autenticación de la plataforma.</p></section><section class="card"><h2>Alcance del piloto</h2><p>Abancay Ciudad Inteligente es un proyecto independiente en evaluación, no un servicio oficial de la Municipalidad Provincial de Abancay ni un canal de atención de emergencias. Los cambios de estado son registrados por el personal autorizado del piloto.</p></section></div>')}
async function navigate(page,focus=true){
 if(!['inicio','nuevo','mis','comunidad','gestion','usuarios','ayuda'].includes(page))page='inicio';
 if(page==='gestion'&&!isStaff()||page==='usuarios'&&!isAdmin())page='inicio';
 if(['nuevo','mis'].includes(page)&&!state.user?.authenticated){setContent(head('Inicia sesión','Accede con tu cuenta para registrar y consultar tus incidencias de manera privada.')+'<a class="btn" href="/signin-with-chatgpt?return_to=/" target="_top">Iniciar sesión</a>');return;}
 state.page=page;document.querySelectorAll('.sidebar [data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$('#sidebar').classList.remove('open');
 if(focus){history.replaceState(null,'','#'+page);window.scrollTo(0,0)}
 setContent('<div class="loading">Cargando…</div>');
 try{if(page==='inicio')await dashboard();else if(page==='nuevo')reportForm();else if(page==='ayuda')help();else if(page==='usuarios')await users();else await reportListing(page)}catch(err){if(state.page===page)setContent(head('No se pudo cargar esta sección','Comprueba tu conexión y vuelve a intentarlo.')+errorHtml(err)+'<button class="btn" data-page="'+page+'">Volver a intentar</button>')}
}
document.addEventListener('click',async e=>{
 const target=e.target.closest('button[data-page],button[data-detail],button[data-close],button[data-save-role],a.brand');
 if(!target)return;
 if(target.matches('a.brand')){e.preventDefault();if(state.user)await navigate('inicio');return}
 if(target.hasAttribute('data-close')){$('#dialog').close();return}
 if(target.dataset.page){if(state.user)await navigate(target.dataset.page);return}
 if(target.dataset.detail){await openDetail(target.dataset.detail);return}
 if(target.dataset.saveRole){const id=target.dataset.saveRole;const select=[...document.querySelectorAll('[data-role-user]')].find(x=>x.dataset.roleUser===id);try{target.disabled=true;await api('/api/users',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,role:select.value})});toast('Rol actualizado.');await users()}catch(err){toast(err.message);target.disabled=false}}
});
$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
window.addEventListener('hashchange',()=>{if(state.user)navigate(location.hash.slice(1)||'inicio',false)});
(async()=>{try{state.user=await api('/api/me');$('#userName').textContent=state.user.name;$('#avatar').textContent=state.user.name.slice(0,1).toUpperCase();$('#userRole').textContent=state.user.role;$('#signIn').hidden=state.user.authenticated;$('#signOut').hidden=!state.user.authenticated;$('#staffNav').hidden=!isStaff();$('#usersNav').hidden=!isAdmin();await navigate(location.hash.slice(1)||'inicio',false)}catch(err){setContent(head('Bienvenido a Abancay Ciudad Inteligente','Accede al portal para registrar y gestionar incidencias.')+errorHtml(err)+'<a class="btn" href="/signin-with-chatgpt?return_to=/" target="_top">Iniciar sesión</a>')}})();
