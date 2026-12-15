# Changelog V7 — Cursos, módulos cardinales y calendario lectivo

## Cambios funcionales
- Se elimina el catálogo independiente de módulos de la interfaz y se bloquean sus operaciones en estados migrados a V7.
- Al crear un curso se requiere la cantidad de módulos (1–100). Se generan Módulo 1, Módulo 2, etc. El número puede ampliarse, no reducirse, para conservar referencias.
- Las sesiones y sus temas/preguntas se crean desde Cursos > Administrar > Módulo. No se introducen fechas en las plantillas ni en los módulos.
- Los cursos se asocian a uno o varios salones sin exigir fechas. En Planificación se indica la fecha de la primera sesión y el horario de la asignación. Se genera una sesión por día lectivo, en orden de módulo y sesión.
- Inicio y fin de cada asignación se derivan de la primera y última sesión no cancelada. Se conserva la semana de gracia de siete días calendario para ajustes de notas después de la última sesión.
- Calendario nacional colombiano: sábados, domingos, festivos fijos, festivos trasladados al lunes y festivos de Semana Santa/Pascua; incluye Chiquinquirá desde 2026.
- Gestión general > Cancelaciones: administración puede cancelar una fecha para un curso (todos sus salones con clase ese día) o para todos los cursos. La sesión se pospone al siguiente día lectivo y las siguientes se desplazan sin cambiar IDs ni perder notas, materiales o registros.
- Se conserva el motivo, fecha, alcance e historial de reprogramación; se impide cambiar sesiones iniciadas o con asistencia. Si alguna sesión afectada está protegida, la operación completa se rechaza.
- Se mantienen los perfiles, ponderaciones y funciones académicas existentes.

## Compatibilidad
- Antes de la migración se guarda el JSON anterior en academic_migration_backup, clave before-v7-calendar, dentro de la misma base Turso.
- La migración es transaccional e idempotente. Conserva sesiones, identificadores, notas y asistencia. Los módulos previos se numeran, conservando internamente su denominación histórica; el contenido de referencia de los cursos previos se toma del primer grupo con contenido para cada ordinal. No se inyectan las sesiones de ese grupo automáticamente en otros grupos históricos.
- Los calendarios anteriores no se redistribuyen de oficio. Desde Planificación, administración puede generar un calendario lectivo para las sesiones pendientes, dejando intactas las iniciadas. La regla de una sesión al día aplica a nuevas programaciones y reprogramaciones; no se reescribe el pasado.
- Se mantiene el horario de cada asignación para sus nuevas sesiones. Las fechas límite de entrega e inicio de evaluaciones no se desplazan automáticamente; se conservan las fijadas por el docente.
- No requiere cambiar credenciales, servicio Render ni base de datos. Respaldo de código: respaldo-antes-calendario-v7.

## Fuentes de festivos
- Ley 51 de 1983: https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4954
- Ley 2578 de 2026: https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=193309

## Verificación
Se comprobaron 20 casos de lógica de negocio de seis archivos de pruebas en un entorno JavaScript aislado con dependencias de Node sustituidas, todos aprobados; también se verificó sintaxis y generación de 12 vistas con datos ficticios. Se añade academic-calendar-v7.test.js para npm test. No se ejecutó la suite completa de Node, ni se comprobó el navegador real, ni el despliegue o migración de producción. 
