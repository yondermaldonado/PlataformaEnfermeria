import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,view,emptyState,migrateClassrooms} from './academic.js';
const admin={id:'A',role:'admin'},teacher={id:'T',role:'teacher'},student={id:'S',role:'student'};
const roster=[student],now=new Date('2026-12-14T17:00:00Z');
const topics=[{name:'Tema',text:'Material',q:[['Pregunta','Sí','No','Otro']]}];
function fixture(){
 const d=emptyState([]);migrateClassrooms(d,roster);
 const act=(a,v,u=admin,at=now)=>apply(d,u,roster,a,v,at);
 act('module-template-save',{name:'Higiene',desc:'Tema'});
 const template=d.moduleCatalog[0];
 act('module-template-session-save',{template:template.id,name:'Manos',topics:JSON.stringify(topics)});
 act('course-save',{name:'Bioseguridad',desc:'Curso'});
 act('course-offering',{courses:[d.courses[0].id],classrooms:[d.classrooms[0].id],startDay:'2026-12-01',endDay:'2026-12-31'});
 const m=d.modules[0];act('module-teachers',{module:m.id,teachers:[teacher.id]});
 const options={module:m.id,template:template.id,startDay:'2026-12-14',endDay:'2026-12-20'};
 return {d,act,m,template,options};
}
test('módulo sin fechas, copia independiente al asignar y sin duplicados',()=>{
 const {act,m,template,options}=fixture();
 assert.equal(template.startDay,undefined);assert.equal(template.sessions[0].day,undefined);
 act('module-template-assign',options);
 assert.throws(()=>act('module-template-assign',options),{status:409});
 act('module-template-session-save',{template:template.id,id:template.sessions[0].id,name:'Cambiada',topics:JSON.stringify(topics)});
 assert.equal(m.moduleAssignments[0].sessions[0].name,'Manos');
});
test('sesiones programadas dentro del periodo, sin duplicados y con privacidad',()=>{
 const {d,act,m,options}=fixture();act('module-template-assign',options);const i=m.moduleAssignments[0];
 const v={module:m.id,instance:i.id,sessionTemplate:i.sessions[0].id,day:'2026-12-14',start:'11:00',end:'13:00'};
 assert.throws(()=>act('module-template-schedule',{...v,day:'2026-12-21'}),{status:400});
 act('module-template-schedule',v);assert.throws(()=>act('module-template-schedule',v),{status:409});
 const snapshot=view(d,student,roster,now);
 assert.equal(snapshot.modules[0].moduleAssignments[0].sessions,undefined);
 assert.equal(snapshot.modules[0].lessons[0].topics[0].q[0],null);
 assert.equal(view(d,teacher,roster,now).moduleCatalog,undefined);
});
test('desactivar módulo conserva sesiones y bloquea nuevas operaciones',()=>{
 const {d,act,m,options}=fixture();act('module-template-assign',options);const i=m.moduleAssignments[0];
 act('module-template-schedule',{module:m.id,instance:i.id,sessionTemplate:i.sessions[0].id,day:'2026-12-14',start:'11:00',end:'13:00'});
 act('module-instance-status',{module:m.id,instance:i.id,status:'inactive'});
 assert.throws(()=>act('read',{id:m.lessons[0].id},student),{status:409});assert.equal(m.lessons.length,1);
 act('module-instance-status',{module:m.id,instance:i.id,status:'active'});
 act('read',{id:m.lessons[0].id},student);assert.equal(d.read[student.id+'/'+m.lessons[0].id],true);
});
