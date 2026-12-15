# Changelog V8 — Gestión académica universitaria

## Modelo académico
- Tres semestres configurados por curso; el plan de demostración contiene tres cursos por semestre.
- Prerrequisitos de semestres anteriores, incluida la cadena Medicina 1 → Medicina 2 → Medicina 3.
- Periodos académicos y ofertas curso–salón–periodo; se puede repetir un curso con un nuevo grupo sin perder el intento anterior.
- Matrículas individuales por oferta. Avance de semestre administrado independientemente de las asignaturas reprobadas. Cursos aprobados no se vuelven a matricular; cursos dependientes bloqueados hasta aprobar sus prerrequisitos.
- Progreso e historial de intentos por estudiante, con nota, estado y prerrequisitos pendientes. Los resultados pueden confirmarse tras el cierre y la semana de ajustes.
- Nota mínima configurable por institución y oferta. Valor inicial provisional: 70/100, pendiente de confirmación institucional. Las ponderaciones académicas existentes se conservan.

## Horarios y enseñanza
- Horario semanal por oferta, con días seleccionables de lunes a domingo y horarios distintos por día. Festivos excluidos por defecto; administración puede habilitarlos.
- Detección de cruces de salón, docente y estudiantes matriculados en las programaciones.
- Una clase por día seleccionado para cada curso; cancelaciones posponen al siguiente día de su horario. Las fechas límite de evaluaciones no se trasladan automáticamente.
- El administrador define el número de módulos y sesiones; el profesor organiza cada clase, sus temas, materiales de texto y preguntas según su criterio. No se carga ni gestiona el sílabo externo.
- Los docentes mantienen acceso a asistencia, evaluaciones y notas de sus propios cursos. Se protegen respuestas del banco frente a los estudiantes.

## Datos de prueba
- Nueve cursos ficticios, 27 módulos, 81 sesiones programadas, tres salones y doce estudiantes ficticios.
- Dos periodos de demostración (actual y histórico), con intentos aprobados y reprobados para probar prerrequisitos y repetición.
- Los registros llevan identificación DEMO. No se crean cuentas Google ficticias; se administran desde Matrículas y avance. Las matrículas y cancelaciones generales de demostración se separan de las reales.
- La migración conserva matrículas históricas por salón como matrículas individuales, identificadores, notas y asistencias. Los cursos históricos se sitúan inicialmente en semestre 1, revisable por administración. No se elimina el calendario anterior.
- Respaldo transaccional del JSON anterior en la base existente con clave before-v8-university. Respaldo de código: respaldo-v7-universidad. Datos iniciales idempotentes, insertados al ejecutar la migración.

## Verificación y alcance
- 29 comprobaciones de lógica en un entorno JavaScript aislado: todas aprobadas.
- 16 comprobaciones de generación de vistas HTML para los tres perfiles: aprobadas.
- Comprobación de sintaxis de fuentes modificadas.
- Se incluyen pruebas reproducibles en university-v8.test.js. No se ha ejecutado la suite completa de Node ni el navegador conectado a Render/Turso. La migración real y el despliegue deben comprobarse en producción.
- No se modifica configuración de Render, Turso ni Google. No se implementan reglas de habilitación o nivelación que todavía no han sido definidas por la institución. El avance de semestre y la selección de las ofertas son operaciones administrativas, no automáticas por fecha.
