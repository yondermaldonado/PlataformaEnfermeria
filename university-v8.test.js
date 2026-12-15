import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,view,emptyState,migrateClassrooms,migrateCalendar,offeringStatus} from './academic.js';
import {migrateUniversity,seedUniversity,academicProgress,conflict} from './university.js';
const admin={id:'A',role:'admin'},teacher={id:'T',role:'teacher'};
const now=new Date('2026-12-14T20:00:00Z');
function fixture(){
 const d=emptyState([]);migrateClassrooms(d,[]);migrateCalendar(d);migrateUniversity(d,[]);seedUniversity(d);
 const students=d.demoStudents;
 const act=(a,v,u=admin,t=now)=>apply(d,u,students,a,v,t);
 const progress=id=>academicProgress(d,id,m=>offeringStatus(d,m,now)==='closed');
 const offer=id=>d.modules.find(m=>m.id===id);
 return {d,students,act,progress,offer};
}
test('V8: datos iniciales separados e idempotentes',()=>{
 const {d,students}=fixture();
 assert.equal(d.courses.length,9);assert.equal(d.courses.reduce((n,c)=>n+c.curriculum.length,0),27);
 assert.equal(d.modules.reduce((n,m)=>n+m.lessons.length,0),81);assert.equal(students.length,12);
 assert.equal(seedUniversity(d),false);assert.equal(migrateUniversity(d,[]),false);
 assert.equal(academicProgress(d,'REAL',()=>false).courses.length,0);
});
test('V8: reprobación bloquea solo el prerrequisito y permite repetir',()=>{
 const {act,progress}=fixture(),id='DEMO-ENF-21';
 assert.equal(progress(id).semester,2);
 assert.equal(progress(id).courses.find(c=>c.id==='demo-course-4').status,'Bloqueado');
 assert.equal(progress(id).courses.find(c=>c.id==='demo-course-1').status,'Por repetir');
 assert.equal(progress(id).courses.find(c=>c.id==='demo-course-5').status,'En curso');
 assert.throws(()=>act('enrollment-add',{student:id,module:'demo-course-4-offer'}),{status:409});
 act('enrollment-add',{student:id,module:'demo-course-1-offer'});
 assert.equal(progress(id).courses.find(c=>c.id==='demo-course-1').status,'En curso');
 act('student-semester',{student:id,semester:3});
 assert.equal(progress(id).semester,3);
 assert.equal(progress(id).courses.find(c=>c.id==='demo-course-7').status,'Bloqueado');
});
test('V8: estudiante con prerrequisito aprobado puede cursar la materia siguiente',()=>{
 const {progress}=fixture();
 assert.equal(progress('DEMO-ENF-22').courses.find(c=>c.id==='demo-course-1').status,'Aprobado');
 assert.equal(progress('DEMO-ENF-22').courses.find(c=>c.id==='demo-course-4').status,'En curso');
 assert.equal(progress('DEMO-ENF-31').courses.find(c=>c.id==='demo-course-7').status,'Bloqueado');
});
test('V8: sábados y domingos con horarios distintos, cancelación conserva IDs',()=>{
 const {act,offer}=fixture(),m=offer('demo-course-1-offer');
 act('calendar-plan',{module:m.id,day:'2027-01-16',schedule:{6:{start:'11:00',end:'13:00'},0:{start:'14:00',end:'16:00'}}});
 assert.equal(m.lessons[0].day,'2027-01-16');assert.equal(m.lessons[1].day,'2027-01-17');assert.equal(m.lessons[1].start,'14:00');
 const ids=m.lessons.map(x=>x.id).join(',');
 act('calendar-cancel',{scope:'course',course:m.courseId,day:'2027-01-16',reason:'Suspensión'});
 assert.equal(m.lessons[0].day,'2027-01-17');assert.equal(m.lessons[0].start,'14:00');
 assert.equal(m.lessons[1].day,'2027-01-23');assert.equal(m.lessons.map(x=>x.id).join(','),ids);
});
test('V8: cruce de salón bloqueado',()=>{
 const {act,offer}=fixture(),m=offer('demo-course-1-offer');
 assert.throws(()=>act('calendar-plan',{module:m.id,day:'2027-01-16',schedule:{6:{start:'09:00',end:'11:00'}}}),{status:409});
});
test('V8: docente organiza su clase, estudiante no recibe claves',()=>{
 const {d,students,act,offer}=fixture(),m=offer('demo-course-1-offer');
 act('module-teachers',{module:m.id,teachers:['T']});
 const l=m.lessons[0];
 assert.throws(()=>act('teacher-session-save',{lesson:l.id,name:'X',topics:'[]'},{id:'X',role:'teacher'}),{status:403});
 act('teacher-session-save',{lesson:l.id,name:'Clase práctica',topics:JSON.stringify([{name:'Tema',text:'Material',q:[['Pregunta','A','B','C']]}])},teacher);
 assert.equal(l.name,'Clase práctica');
 assert.equal(view(d,teacher,students,now).modules[0].lessons[0].topics[0].q[0][1],'A');
 const snapshot=view(d,{id:'DEMO-ENF-11',role:'student'},students,now);
 assert.equal(snapshot.modules.find(x=>x.id===m.id).lessons[0].topics[0].q[0],null);
 assert.equal(snapshot.demoStudents,undefined);assert.equal(snapshot.enrollments,undefined);
 assert.equal(snapshot.academicProgress.semester,1);
});
test('V8: crear curso real y periodo, oferta y matrícula individual',()=>{
 const {d}=fixture(),s={id:'REAL',name:'Estudiante real'},roster=[s,...d.demoStudents];
 const act=(a,v)=>apply(d,admin,roster,a,v,now);
 act('course-save',{name:'Curso real',desc:'Curso',semester:1,moduleCount:2,sessionsPerModule:2,prerequisites:[]});
 const c=d.courses.at(-1);assert.equal(c.curriculum[0].sessions.length,2);
 act('classroom-save',{name:'Salón real'});const room=d.classrooms.at(-1);
 act('period-save',{name:'2027-1',startDay:'2027-01-12',endDay:'2027-06-30'});const p=d.periods.at(-1);
 act('course-offering',{courses:[c.id],classrooms:[room.id],period:p.id});const m=d.modules.at(-1);
 act('enrollment-add',{module:m.id,student:s.id});assert.equal(view(d,{...s,role:'student'},roster,now).modules.length,1);
 assert.throws(()=>act('enrollment-add',{module:m.id,student:'DEMO-ENF-11'}),{status:400});
 act('period-save',{name:'2027-2',startDay:'2027-07-01',endDay:'2027-12-01'});
 act('course-offering',{courses:[c.id],classrooms:[room.id],period:d.periods.at(-1).id});
 assert.equal(d.modules.filter(x=>x.courseId===c.id).length,2);
});
test('V8: migración preserva matrícula e historial anterior',()=>{
 const d=emptyState([{id:'M',name:'Curso',desc:'Curso',teacherIds:['T'],lessons:[]}]);
 const s={id:'S',name:'Estudiante',created:'2026-01-01T00:00:00Z'};
 migrateClassrooms(d,[s]);migrateCalendar(d);d.scores={'A/S':{value:90}};
 migrateUniversity(d,[s]);assert.equal(d.enrollments[0].student,'S');assert.equal(d.enrollments[0].offering,'M');assert.equal(d.scores['A/S'].value,90);
 assert.equal(view(d,{...s,role:'student'},[s],now).modules.length,1);
});

test('V8: cancelación general de demostración no afecta cursos reales',()=>{
 const {d,act}=fixture();
 const sample=d.modules.find(m=>m.id==='demo-course-3-offer'),day=sample.lessons[0].day;
 d.modules.push({...sample,id:'real-control',demo:false,classroomId:'real-control-room',lessons:sample.lessons.map(l=>({...l,id:'real-'+l.id}))});
 const real=d.modules.at(-1),previous=real.lessons[0].day;
 act('calendar-cancel',{scope:'all',demoScope:'demo',day,reason:'Prueba general'});
 assert.equal(real.lessons[0].day,previous);
 assert.equal(d.calendarBlockedDemo.includes(day),true);
 assert.equal((d.calendarBlocked||[]).includes(day),false);
 assert.equal(sample.lessons[0].day!==previous,true);
});
