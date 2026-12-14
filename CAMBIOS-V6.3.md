# V6.3 — Integración de la reorganización académica

## Cambios acumulados de V6.1 a V6.3
- Gestión general separada en materias, cursos, salones, asignaciones, módulos y planificación; configuración en pestañas.
- Cursos sin salón obligatorio; asociación múltiple curso–salón; docente único por asignación y matrículas por salón.
- Catálogos y asignaciones desactivables/reactivables sin borrar su historial.
- Módulos reutilizables sin fechas iniciales; copia de contenido y periodo propios al asignar; programación de sesiones y cancelación justificada sin generar ausencias.
- Inicio/fin de curso y módulo configurables; siete días calendario en Colombia para ajustes de notas después del fin. Bloqueo de nuevas operaciones según estado.
- Cursos contextualizados por rol, búsqueda, tarjetas y separación de cursos activos, próximos e históricos.
- Actividades y quices en una sección con pestañas, tarjetas de evaluaciones, formularios desplegables y revisión de respuestas con estados por pregunta.
- Plazo de inicio y reapertura individual de quiz sin eliminar resultados previos; respuestas correctas no se exponen como claves antes de resolver.
- Ponderaciones configurables de cursos y módulos, calificación automática, desglose y acumulación de puntos adicionales hasta diez por estudiante y curso.
- Corrección de asistencia con motivo e historial, protección de sesiones/intentados y filtro de registros según matrícula.

## Compatibilidad y decisiones
La calificación general del curso conserva las ponderaciones de sus categorías. Los módulos asignados tienen un cálculo adicional con ponderaciones propias (heredan las del curso si no se configuran); no se cambió automáticamente la regla de agregación del curso. Las evaluaciones antiguas sin módulo asignado siguen asociadas al curso. Los módulos y cursos históricos no se convierten en plantillas ni reciben fechas ficticias. Los nuevos campos se guardan de manera aditiva en el JSON existente; no se requiere cambiar las credenciales, la base de datos ni el servicio Render. El respaldo de código previo es respaldo-v62. La desactivación preserva los registros.

## Verificación
16 casos de lógica académica procedentes de cinco archivos de pruebas ejecutados en un entorno JavaScript aislado (con dependencias de Node sustituidas para el ejercicio); los 16 pasaron. 20 comprobaciones de generación HTML con datos ficticios para los tres roles pasaron. Se comprobó sintaxis de la lógica y del frontend. No equivale a ejecutar toda la suite de Node, un navegador real ni una prueba con datos de producción. Se incorpora integracion-v63.test.js para npm test. No se verificó el despliegue en Render ni una copia externa de la base real.

## Límites
No se pretende replicar literalmente la interfaz de referencia. Las funcionalidades futuras ajenas a esta reorganización (por ejemplo, notificaciones, exportaciones, prácticas clínicas) quedan fuera del alcance de esta versión.
