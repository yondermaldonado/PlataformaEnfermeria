import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,view,emptyState,migrateClassrooms} from './academic.js';
const admin={id:'A',role:'admin'},teacher={id:'T',role:'teacher'},student={id:'S',role:'student'},other={id:'O',role:'student'};
const roster=[student,other],now=new Date('2026-12-14T20:00:00Z');
function fixture(){
 const d=emptyState([]);migrateClassrooms(d,roster);
 const act=(a,v,u=admin,at=now)=>apply(d,u,roster,a,v,at);
 act('course-save',{name:'Bioseguridad',desc:'Curso'});
 act('course-offering',{courses:[d.courses[0].id],classrooms:[d.classrooms[0].id],startDay:'2026-12-01',endDay:'2026-12-31'});
 const m=d.modules[0];act('module-teachers',{module:m.id,teachers:['T']});
 act('module-template-save',{name:'Higiene',desc:'Contenido'});
 const t=d.moduleCatalog[0];act('module-template-session-save',{template:t.id,name:'Manos',topics:JSON.stringify([{name:'Tema',text:'Material',q:[['Pregunta','Sí','No','Otro']]}])});
 act('module-template-assign',{module:m.id,template:t.id,startDay:'2026-12-14',endDay:'2026-12-20'});
 const i=m.moduleAssignments[0];
 act('module-template-schedule',{module:m.id,instance:i.id,sessionTemplate:i.sessions[0].id,day:'2026-12-14',start:'11:00',end:'13:00'});
 return {d,act,m,i,l:m.lessons[0]};
}
test('ponderación propia del módulo y puntos adicionales acumulados',()=>{
 const {d,act,m,i}=fixture();
 act('module-instance-weights',{module:m.id,instance:i.id,activities:100,exams:0,projects:0});
 act('assign',{module:m.id,instance:i.id,type:'Actividad',title:'Tarea',description:'Instrucciones'},teacher);
 act('score',{id:d.assignments[0].id,student:'S',score:85},teacher);
 assert.equal(view(d,student,roster,now).moduleGrades[i.id+'/S'].base,85);
 act('bonus',{module:m.id,student:'S',points:4,reason:'Participación'},teacher);
 act('bonus',{module:m.id,student:'S',points:6,reason:'Trabajo'},teacher);
 assert.equal(d.bonuses[m.id+'/S'].points,10);
 assert.throws(()=>act('bonus',{module:m.id,student:'S',points:1,reason:'Otro'},teacher),{status:400});
 assert.throws(()=>act('score',{id:d.assignments[0].id,student:'S',score:90},teacher,new Date('2026-12-28T20:00:00Z')),{status:409});
});
test('quiz con plazo de inicio, reapertura individual y revisión privada',()=>{
 const {d,act,m,l}=fixture();
 act('quiz-create',{module:m.id,lesson:l.id,topic:[l.id+'/0'],count:1,title:'Quiz',deadline:'2026-12-14T16:00'},teacher);
 const q=d.quizzes[0],late=new Date('2026-12-14T21:01:00Z');
 assert.equal(view(d,student,roster,now).quizzes[0].questions.length,0);
 assert.throws(()=>act('quiz-start',{id:q.id},student,late),{status:409});
 act('quiz-reopen',{id:q.id,student:'S',deadline:'2026-12-14T18:00'},teacher,late);
 assert.equal(view(d,other,roster,late).quizzes[0].canStart,false);
 act('quiz-start',{id:q.id},student,late);
 assert.throws(()=>act('evaluation-delete',{id:q.id},teacher,late),{status:409});
 act('quiz-answer',{id:q.id,'answer-0':q.questions[0].correct},student,late);
 const review=view(d,student,roster,late).quizzes[0];
 assert.equal(review.review[0].correct,true);
 assert.equal(review.questions[0].correct,undefined);
 assert.equal(view(d,other,roster,late).quizzes[0].review,undefined);
});
test('asistencia corregida con historial y sesión cancelada sin inasistencias',()=>{
 const {d,act,m,l}=fixture();
 act('lesson-status',{module:m.id,lesson:l.id,status:'cancelled',reason:'Cancelación de clase'});
 assert.equal(view(d,student,roster,now).attendance.length,0);
 assert.throws(()=>act('attendance-correct',{lesson:l.id,student:'S',status:'Justificada',reason:'Evidencia'},teacher),{status:409});
 act('lesson-status',{module:m.id,lesson:l.id,status:'active',reason:'Clase realizada'});
 act('attendance-correct',{lesson:l.id,student:'S',status:'Justificada',reason:'Evidencia'},teacher);
 assert.equal(d.attendance[0].status,'Justificada');
 assert.equal(d.attendance[0].history[0].previous,'Inasistencia');
 assert.throws(()=>act('lesson-status',{module:m.id,lesson:l.id,status:'cancelled',reason:'Otro'}),{status:409});
});
