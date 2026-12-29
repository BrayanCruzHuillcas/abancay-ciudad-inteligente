# Abancay Ciudad Inteligente

**Portal público:** https://abancay-ciudad-inteligente.unamba-3227.chatgpt.site

Portal ciudadano independiente, primera versión funcional (piloto público).

## Arquitectura
- Frontend: HTML, CSS y JavaScript (responsive, sin dependencias de compilación).
- Backend: Cloudflare Worker ES module, API REST.
- Base de datos: Cloudflare D1 (SQLite), migraciones SQL bajo drizzle/.
- Evidencias: almacenamiento R2 privado; acceso mediante API autorizada.
- Autenticación: identidad del alojamiento Sites (cabeceras verificadas por el gateway).

## Construcción y prueba
Requiere Node.js 24+ para la prueba con SQLite integrada.
```bash
bash scripts/build.sh
node scripts/validate-artifact.mjs
node tests/api.test.mjs
```

## Funciones
- Registro de incidencias con código único, categoría, sector, referencia, descripción, coordenadas y fotografía opcional.
- Vista de comunidad con título, sector general y estado; seguimiento privado para el autor.
- Gestión de prioridad, área y estado con nota de historial transaccional.
- Roles ciudadano, operador, administrador y exportación CSV autorizada.
- Resumen de reportes y filtros.
- Enlace/iframe de OpenStreetMap, sujeto a disponibilidad del servicio externo, y geolocalización del dispositivo.

## API
GET /api/me, GET /api/summary, GET /api/reports?view=public|mine|staff, POST /api/reports (multipart), GET /api/reports/:id, PATCH /api/reports/:id (gestión), GET /api/reports/:id/photo, GET /api/users, PATCH /api/users, GET /api/export, GET /api/health.

## Despliegue y seguridad
El manifiesto .openai/hosting.json configura la base D1 y bucket R2. Las migraciones son aplicadas por Sites al desplegar. La cuenta administradora es exclusivamente la que coincide con OWNER_EMAIL, configurada como secreto del alojamiento. Los roles anteriores al cambio público no conceden privilegios; el propietario puede asignar operadores nuevamente. No exponer la API fuera del gateway de autenticación sin sustituir las cabeceras de identidad por credenciales verificadas.
No es un canal oficial; no utilizar para emergencias. Antes de un piloto público: validación municipal, revisión legal de protección de datos, política de conservación y borrado de datos, moderación/denuncias, acceso de personal formal, pruebas de carga y auditoría de seguridad. No hay notificaciones por correo/SMS ni integración institucional.

## Ejecutar en Windows, Linux o macOS
Instala Node.js 24 o posterior y Git. Desde la carpeta del proyecto:

```powershell
npm test
npm run dev
```
Abre http://127.0.0.1:8080. El servidor local usa SQLite y archivos persistentes en .local/, excluidos de Git. Simula autenticación con una cuenta de desarrollo; no es un servicio apto para internet. Para probar un usuario distinto en PowerShell: `$env:DEV_USER_EMAIL="viajero@example.test"` y vuelve a ejecutar `npm run dev`. El alojamiento público confía en la identidad validada por Sites, nunca en cabeceras de navegador sin un gateway seguro. GitHub sirve para versionar código, no hospeda la API ni la base de datos. No incluyas secretos, credenciales ni datos personales en Git.

## Publicación pública y seguridad
El público puede navegar sin iniciar sesión. Para acciones personales se requiere autenticación. Los permisos del primer visitante se han eliminado. Las publicaciones de usuario o contenidos anteriores necesitan revisión de gestión. La cuenta propietaria debe configurarse en un secreto OWNER_EMAIL; sin ese secreto no se asignan administradores. Revisa moderación, límites, cumplimiento y políticas de privacidad antes de operar comercialmente o como servicio oficial.

## Repositorio y desarrollo

Clona el repositorio público:

```powershell
git clone https://github.com/BrayanCruzHuillcas/abancay-ciudad-inteligente.git
cd abancay-ciudad-inteligente
npm test
npm run dev
```

Para ejecutar ambos proyectos simultáneamente, configura un puerto distinto en el segundo terminal de PowerShell, por ejemplo:

```powershell
$env:DEV_PORT="8081"
npm run dev
```

Las migraciones y los datos de referencia están versionados. Esta copia no contiene credenciales, identificadores de alojamiento de producción ni datos personales. El directorio .openai contiene una plantilla. La aplicación pública funciona en Sites; GitHub versiona el código. Cualquier despliegue independiente requiere implementar autenticación segura, aprovisionar o adaptar D1/R2 y aplicar las migraciones. El simulador local no se debe exponer públicamente.

El cambio del código en GitHub no despliega automáticamente el portal público de Sites. Antes de lanzar comercialmente, revisa las limitaciones y requisitos de seguridad indicados arriba.
