import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,view,emptyState,migrateClassrooms,offeringStatus} from './academic.js';
const admin={id:'A',role:'admin'},teacher={id:'T',role:'teacher'},student={id:'S',role:'student'},other={id:'O',role:'student'};
const roster=[student,other];
const now=new Date('2026-12-14T17:00:00Z');
function fixture(){
 const d=emptyState([]);migrateClassrooms(d,[]);
 const act=(a,v,u=admin,at=now)=>apply(d,u,roster,a,v,at);
 act('course-save',{name:'Bioseguridad',desc:'Curso'});
 act('classroom-save',{name:'Salón A'});act('classroom-save',{name:'Salón B'});
 const options={courses:[d.courses[0].id],classrooms:d.classrooms.slice(1).map(r=>r.id),startDay:'2026-12-01',endDay:'2026-12-14'};
 return {d,act,options};
}
test('catálogo sin salón y asociación múltiple sin duplicados',()=>{
 const {d,act,options}=fixture();assert.equal(d.modules.length,0);
 act('course-offering',options);act('course-offering',options);assert.equal(d.modules.length,2);
});
test('matrícula, docente único y visibilidad por salón',()=>{
 const {d,act,options}=fixture();act('course-offering',options);const m=d.modules[0];
 act('classroom-enroll',{classroom:m.classroomId,student:student.id});
 act('module-teachers',{module:m.id,teachers:[teacher.id]});
 assert.throws(()=>act('module-teachers',{module:m.id,teachers:['T','X']}),{status:400});
 assert.equal(view(d,student,roster,now).modules.length,1);assert.equal(view(d,other,roster,now).modules.length,0);
 assert.equal(view(d,teacher,roster,now).modules.length,1);
});
test('gracia de siete días, nota permitida y cierre definitivo',()=>{
 const {d,act,options}=fixture();act('course-offering',options);const m=d.modules[0];
 act('classroom-enroll',{classroom:m.classroomId,student:student.id});act('module-teachers',{module:m.id,teachers:[teacher.id]});
 assert.equal(offeringStatus(d,m,new Date('2026-12-14T23:59:00-05:00')),'active');
 assert.equal(offeringStatus(d,m,new Date('2026-12-21T23:59:00-05:00')),'grace');
 assert.equal(offeringStatus(d,m,new Date('2026-12-22T00:00:00-05:00')),'closed');
 act('assign',{module:m.id,type:'Actividad',title:'A',description:'B'},teacher);
 const id=d.assignments[0].id;
 act('score',{id,student:student.id,score:80},teacher,new Date('2026-12-20T15:00:00Z'));
 assert.throws(()=>act('score',{id,student:student.id,score:90},teacher,new Date('2026-12-22T15:00:00Z')),{status:409});
 assert.throws(()=>act('assign',{module:m.id,type:'Actividad',title:'C',description:'D'},teacher,new Date('2026-12-20T15:00:00Z')),{status:409});
});
test('desactivar preserva historial y bloquea operaciones',()=>{
 const {d,act,options}=fixture();act('course-offering',options);const m=d.modules[0];
 act('classroom-enroll',{classroom:m.classroomId,student:student.id});act('module-teachers',{module:m.id,teachers:[teacher.id]});
 act('assign',{module:m.id,type:'Actividad',title:'A',description:'B'},teacher);
 act('catalog-status',{kind:'course',id:m.courseId,status:'inactive'});
 assert.equal(d.assignments.length,1);assert.equal(view(d,student,roster,now).assignments.length,1);
 assert.throws(()=>act('score',{id:d.assignments[0].id,student:student.id,score:90},teacher),{status:409});
 act('catalog-status',{kind:'course',id:m.courseId,status:'active'});assert.equal(offeringStatus(d,m,now),'active');
});
