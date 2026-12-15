import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,view,emptyState,migrateClassrooms,migrateCalendar} from './academic.js';
import {holidays,scheduleDates} from './academic-calendar.js';

const admin={id:'A',role:'admin'},teacher={id:'T',role:'teacher'},student={id:'S',role:'student'};
const roster=[student],now=new Date('2026-12-14T20:00:00Z');
const topics=JSON.stringify([{name:'Tema',text:'Contenido',q:[]}]);
function fixture(){
 const d=emptyState([]);migrateClassrooms(d,roster);migrateCalendar(d);
 const act=(a,v,u=admin,at=now)=>apply(d,u,roster,a,v,at);
 return {d,act};
}
function createCourse(d,act,name){
 act('course-save',{name,desc:'Curso',moduleCount:3});
 const c=d.courses.at(-1);
 for(const [i,n] of [[0,'A'],[0,'B'],[1,'C'],[2,'D']])
  act('course-session-save',{course:c.id,instance:c.curriculum[i].id,name:n,topics});
 act('course-offering',{courses:[c.id],classrooms:[d.classrooms[0].id]});
 return {c,m:d.modules.at(-1)};
}
test('festivos colombianos y fin de año',()=>{
 assert.equal(holidays(2027).has('2027-07-12'),true);
 assert.equal(holidays(2027).has('2027-03-25'),true);
 assert.equal(holidays(2027).has('2027-03-26'),true);
 assert.equal(holidays(2027).has('2027-05-10'),true);
 assert.equal(scheduleDates('2026-12-24',3).join(','),'2026-12-24,2026-12-28,2026-12-29');
});
test('módulos cardinales desde la creación y fechas automáticas del curso',()=>{
 const {d,act}=fixture(),{c,m}=createCourse(d,act,'Enfermería');
 assert.equal(c.curriculum.map(x=>x.name).join(','),'Módulo 1,Módulo 2,Módulo 3');
 assert.equal(m.startDay,undefined);
 assert.throws(()=>act('module-template-save',{name:'X',desc:'X'}),{status:409});
 assert.throws(()=>act('calendar-plan',{module:m.id,day:'2026-12-25',start:'14:00',end:'17:00'}),{status:400});
 act('calendar-plan',{module:m.id,day:'2026-12-24',start:'14:00',end:'17:00'});
 assert.equal(m.lessons.map(x=>x.day).join(','),'2026-12-24,2026-12-28,2026-12-29,2026-12-30');
 assert.equal(m.startDay,'2026-12-24');assert.equal(m.endDay,'2026-12-30');
 assert.equal(m.moduleAssignments.every(x=>!x.startDay&&!x.endDay),true);
 assert.throws(()=>act('offering-dates',{module:m.id,startDay:'2026-12-01',endDay:'2026-12-31'}),{status:409});
});
test('cancelación específica, global, IDs e historial',()=>{
 const {d,act}=fixture(),{c,m}=createCourse(d,act,'Enfermería'),{m:other}=createCourse(d,act,'Anatomía');
 for(const offer of [m,other])act('calendar-plan',{module:offer.id,day:'2026-12-24',start:'14:00',end:'17:00'});
 const ids=m.lessons.map(x=>x.id).join(',');
 act('calendar-cancel',{scope:'course',course:c.id,day:'2026-12-24',reason:'Suspensión'});
 assert.equal(m.startDay,'2026-12-28');assert.equal(m.endDay,'2026-12-31');
 assert.equal(other.startDay,'2026-12-24');assert.equal(other.endDay,'2026-12-30');
 act('calendar-cancel',{scope:'all',day:'2026-12-30',reason:'Jornada institucional'});
 assert.equal(m.endDay,'2027-01-04');assert.equal(other.endDay,'2026-12-31');
 assert.equal(m.lessons.map(x=>x.id).join(','),ids);assert.equal(d.calendarHistory.length,2);
 assert.throws(()=>act('calendar-cancel',{scope:'all',day:'2026-12-28',reason:'X'},teacher),{status:403});
 assert.throws(()=>act('calendar-cancel',{scope:'all',day:'2026-12-28',reason:'X'},admin,new Date('2026-12-28T20:00:00Z')),{status:409});
});
test('migración idempotente sin borrar sesiones o notas',()=>{
 const lesson={id:'L',name:'Clase anterior',day:'2026-12-01',start:'14:00',end:'17:00',topics:JSON.parse(topics)};
 const d=emptyState([{id:'M',courseId:'C',classroomId:'R',name:'Curso',desc:'Descripción',teacherIds:['T'],lessons:[lesson]}]);
 d.courses=[{id:'C',name:'Curso',desc:'Descripción'}];d.classrooms=[{id:'R',name:'Salón',students:['S']}];
 d.attendance=[{lesson:'L',student:'S',status:'A tiempo'}];d.scores={'A/S':{value:90}};
 assert.equal(migrateCalendar(d),true);assert.equal(migrateCalendar(d),false);
 assert.equal(d.modules[0].lessons[0].id,'L');assert.equal(d.scores['A/S'].value,90);
 assert.equal(d.courses[0].curriculum[0].sessions[0].name,'Clase anterior');
 const c=d.courses[0],m=d.modules[0];
 apply(d,admin,roster,'course-session-save',{course:c.id,instance:c.curriculum[0].id,name:'Nueva',topics},now);
 apply(d,admin,roster,'calendar-plan',{module:m.id,day:'2026-12-15',start:'14:00',end:'17:00'},now);
 assert.equal(m.lessons[0].day,'2026-12-01');assert.equal(m.lessons[1].day,'2026-12-15');
 assert.equal(view(d,student,roster,now).modules[0].moduleAssignments[0].sessions,undefined);
});
