# V6.1 — Gestión y navegación académica

- Gestión general con pantallas independientes de materias, cursos, salones, asignaciones y módulos/sesiones.
- Catálogo de materias opcional para cursos existentes; no se crean materias ficticias al actualizar.
- Cursos sin salón inicial. Asociación múltiple curso–salón con fechas de inicio y fin; no duplica las asociaciones existentes.
- Docente único por asociación, matrículas por salón y navegación contextual de estudiantes y docentes.
- Desactivación/reactivación de catálogos y asignaciones sin eliminar registros académicos.
- Estados: programado, en desarrollo, ajuste de notas (siete días calendario después de la fecha de fin en Colombia), finalizado e inactivo.
- Durante la gracia se permiten notas, puntos adicionales y cierre de asistencia. No se permiten nuevas publicaciones ni entregas.
- Calificaciones de estudiante agrupadas por categorías y aportes ponderados; la nota acumulada es informativa, la definitiva permanece pendiente si faltan categorías con peso positivo.
- Resultado del quiz muestra las respuestas almacenadas; las respuestas anteriores a la V6 no se reconstruyen.
- Se conserva la misma infraestructura. Los campos nuevos son aditivos en el JSON académico; las asignaciones históricas sin fechas siguen activas hasta que administración las configure.

## Verificación
Se realizaron comprobaciones aisladas de las reglas de negocio y de sintaxis de JavaScript. Se añaden pruebas Node en gestion-v61.test.js. Falta ejecutar la suite completa con npm test y verificar los tres perfiles en el navegador y el despliegue Render/Turso.

## Alcance pendiente
El catálogo de materias es independiente, pero los módulos/sesiones siguen perteneciendo a la asignación; aún no se ha creado un catálogo reutilizable de módulos con plantillas. No se ha replicado pixel a pixel la interfaz de referencia ni medido su accesibilidad en navegadores reales.
