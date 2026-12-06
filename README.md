# Plataforma de Enfermería — versión 2

Portal académico de IETDH Medical Duarte. Evolución del proyecto inicial, con Node.js, HTML, CSS y JavaScript. Las interfaces se inspiran en las capturas de referencia: tema oscuro para estudiantes, claro para docentes y un panel de administración independiente. Los datos son compartidos por los tres perfiles y las operaciones se validan en el servidor.

## Funciones disponibles

- **Administrador:** solicitudes de acceso, registro previo por correo de Google, desactivación/reactivación, creación/edición de materias (representadas por módulos), asignación de docentes a módulos, sesiones, fechas, horarios, contenido, preguntas para quices y banco de exámenes/proyectos por dificultad.
- **Docente:** cursos asignados, calendario, asistencia con código individual, cierre de asistencia, caritas/observaciones, actividades, publicación de exámenes y proyectos del banco, quices, revisión de entregas y notas sobre 100, nota base y puntos adicionales.
- **Estudiante:** inicio, calendario, módulos, contenido, competencias, código personal, asistencias, puntos de clase, quices, exámenes, proyectos, entregas y notas propias. Las evaluaciones aparecen al abrir la sección o en la actualización automática (45 segundos si la página está visible y no se está editando un formulario).

## Reglas de negocio

1. El administrador crea la cuenta por correo o aprueba una solicitud. Los usuarios acceden mediante Google con el correo autorizado. El código ENF es único y se conserva en la cuenta; no es una contraseña.
2. El administrador asigna docentes a cada módulo. Los módulos iniciales de ejemplo están disponibles para todos los docentes aprobados hasta que se configure explícitamente su asignación. Los módulos nuevos no tienen docentes asignados por defecto.
3. El administrador prepara evaluaciones de tipo Examen o Proyecto, con dificultad básica, intermedia o avanzada. El docente autorizado filtra por módulo/dificultad y publica una evaluación del banco una sola vez para el grupo. El plazo es opcional y se interpreta en hora de Colombia. El estudiante envía una respuesta escrita o un enlace a su evidencia. El docente la califica. Los quices de selección única se generan desde el banco de preguntas de las sesiones y se califican automáticamente.
4. El docente abre Asistencias, selecciona la sesión y escribe el código. El servidor registra la hora de Colombia; no admite la hora del navegador. Desde el inicio hasta exactamente 15 minutos es a tiempo; después, retardo; si terminó la sesión sin registro, aparece inasistencia. No se aceptan códigos duplicados ni registros fuera de horario. Al cerrar la sesión después de su finalización, las ausencias quedan guardadas explícitamente. Antes de cerrar, el servidor calcula las ausencias al consultar el estado. No se imputan ausencias de sesiones que terminaron antes de la fecha/hora de alta del estudiante. No se necesitan tareas programadas.
5. Un docente solo puede gestionar sus módulos asignados. Los estudiantes no reciben datos de entregas, notas ni asistencia de otros estudiantes, ni respuestas correctas del banco o evaluaciones sin publicar.

## Ejecutar localmente (Windows / PowerShell)

Instala Node.js 24 LTS. Abre la terminal dentro de la carpeta.

```powershell
npm test
```

Las pruebas locales usan SQLite integrado en Node (no necesitan instalar dependencias externas). Para usar Google en tu navegador, crea un cliente OAuth de tipo **Aplicación web** en https://console.cloud.google.com/auth/clients. Configura la pantalla de consentimiento, la URI de redireccionamiento `http://localhost:3000/auth/google/callback` y los usuarios de prueba si corresponde.

```powershell
$env:APP_ORIGIN = 'http://localhost:3000'
$env:ADMIN_EMAIL = Read-Host 'Correo de Google del administrador'
$env:GOOGLE_CLIENT_ID = Read-Host 'ID del cliente OAuth'
$env:GOOGLE_CLIENT_SECRET = Read-Host 'Secret del cliente OAuth' -MaskInput
npm start
```

Abre http://localhost:3000 y entra con el correo configurado. El administrador se inicializa al crear una base de datos vacía; cambiar ADMIN_EMAIL después no cambia la cuenta existente. No subas `data/`, archivos `.env` ni secretos a GitHub.

## Publicar en Internet sin pagar (prototipo)

Se eligió **Render Free + Turso Free**, porque el servidor existente usa SQLite y Firebase Hosting Spark no ejecuta este servidor Node; Cloud Functions requiere Blaze. Render Free no tiene disco persistente, por lo que la base SQLite remota se aloja en Turso. Ambos tienen límites y el servicio puede suspenderse o dormir por inactividad. Consulta https://render.com/docs/free y https://turso.tech/pricing antes de activar servicios. No actives una modalidad de pago si no quieres asumir gastos.

1. Sube el contenido de esta carpeta a tu repositorio GitHub (sin credenciales).
2. En https://app.turso.tech/ crea una base de datos en el plan gratuito. Obtén su URL (`libsql://...`) y un token de acceso desde el panel/CLI. Conserva el token en privado.
3. En https://dashboard.render.com/ crea un **Web Service** conectado al repositorio. Selecciona el plan **Free** y Node, usa `npm install --omit=dev` como Build Command y `npm start` como Start Command. El archivo `render.yaml` deja estos parámetros preparados como alternativa Blueprint. No uses el plan de pago.
4. En Google Cloud configura OAuth para el dominio HTTPS asignado por Render. Por ejemplo, si el dominio asignado fuera `https://mi-aula.onrender.com`, registra `https://mi-aula.onrender.com/auth/google/callback`. Usa TU dominio real y no el de ejemplo. Configura usuarios de prueba si corresponde.
5. En Render, sección Environment, define las variables de la tabla. Si el servicio todavía no arrancó porque falta una variable, complétala y ejecuta Manual Deploy.

| Variable | Valor |
| --- | --- |
| NODE_ENV | production |
| HOST | 0.0.0.0 |
| APP_ORIGIN | origen HTTPS real, sin barra final |
| ADMIN_EMAIL | correo del administrador |
| GOOGLE_CLIENT_ID | ID de Google OAuth |
| GOOGLE_CLIENT_SECRET | secreto de Google OAuth |
| TURSO_DATABASE_URL | URL real de Turso |
| TURSO_AUTH_TOKEN | token de Turso |
| NODE_VERSION | 24.22.1 |

6. Entra con el correo administrador, crea las materias/sesiones, registra un docente y un estudiante, asigna el módulo al docente y publica un examen. Abre dos navegadores o perfiles separados para verificar la publicación y entrega. Reinicia el servicio y verifica que los datos siguen en Turso.

La producción se niega a iniciar si falta la base remota, en lugar de guardar silenciosamente en el disco temporal de Render. Las tablas se crean al arrancar. El despliegue inicia con una base nueva: si tienes datos reales en una SQLite anterior, debes hacer una migración de datos separada antes de publicar.

## Alcance y pendientes

- Implementación pensada para **un grupo académico compartido**. Cada materia es un módulo; faltan matrículas separadas por grupo/cohorte, estructura independiente materia/módulo y publicación a grupos específicos si la institución las requiere.
- No se han implementado pagos, clasificación global, sanciones/TIG, foros ni demás secciones periféricas de las capturas; no se han inventado reglas ni ponderaciones. La nota base la establece el docente, y el inicio muestra el promedio simple de módulos calificados.
- Los exámenes/proyectos son consignas de respuesta escrita o enlace, no carga de archivos ni examen cronometrado. Los datos de ejemplo no son un currículo médico validado.
- El servidor conserva el diseño de almacenamiento original (un registro JSON académico en SQLite/libSQL), útil para prototipo pequeño; antes de un uso institucional conviene normalizar registros, introducir auditoría, copias de seguridad, políticas de protección de datos y pruebas de carga.
- Las pruebas locales verifican permisos, Google simulado, publicación, entrega, nota, hora y ausencias. La publicación real y OAuth/Turso reales requieren credenciales y validación en las cuentas del propietario. No hay secretos incluidos.

## Archivos principales

- `server.js`: API y autenticación de Google; permisos de cuentas y transacciones.
- `database.js`: conexión local SQLite o Turso remoto.
- `academic.js`: reglas académicas, permisos, filtros y privacidad.
- `course.js`: módulos de ejemplo.
- `public/app.js`: pantallas de los tres roles y solicitudes al servidor.
- `public/style.css`: diseño adaptable.
- `render.yaml`: configuración de alojamiento.
- `*.test.js`: pruebas automatizadas.
