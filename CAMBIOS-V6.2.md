# V6.2 — Experiencia académica y módulos reutilizables

## Cambios
- Catálogo independiente de módulos y contenidos sin fecha, con edición y desactivación.
- Asignación del módulo a un curso–salón con fechas propias y copia independiente de sus sesiones.
- Programación de sesiones dentro del periodo del módulo, sin duplicarlas; modificación de fechas con validaciones.
- Estados y restricciones de operaciones de sesiones y quices vinculados a un módulo.
- Configuración de asignaciones separada en Información, Profesor, Ponderaciones, Módulos y Sesiones.
- Cursos en desarrollo, próximos e históricos; búsqueda y tarjetas con progreso.
- Resumen contextual con módulos agrupados, tarjetas de quices, estilos adaptables y selección de temas de una única sesión.

## Compatibilidad
No se modifican credenciales, servicios ni tablas. Los nuevos campos JSON son aditivos. Las sesiones existentes permanecen accesibles sin obligar a convertirlas en plantillas. Las notas siguen calculándose por curso–salón; las actividades, exámenes y proyectos existentes no se reasignan automáticamente a módulos nuevos.

## Verificación
Cinco comprobaciones aisladas de lógica, nueve comprobaciones de generación HTML y comprobación de sintaxis correctas. Se incorpora modulos-v62.test.js para ejecutar mediante npm test. No se ejecutó la suite Node completa ni se verificó el navegador o despliegue real. El cierre por módulo se aplica a operaciones relacionadas con sus sesiones; la calificación global sigue el cierre de la asignación curso–salón. 
