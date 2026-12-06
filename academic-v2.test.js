import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,emptyState,view} from './academic.js';
const teacher={id:'T',role:'teacher'},admin={id:'A',role:'admin'},student={id:'ENF-1',role:'student'},second={id:'ENF-2',role:'student'};
const roster=[{...student,name:'Uno',created:'2026-12-01T00:00:00Z'},{...second,name:'Dos',created:'2026-12-01T00:00:00Z'}];
const state=()=>emptyState([{id:'M',name:'Módulo',teacherIds:['T'],lessons:[{id:'L',day:'2026-12-07',start:'14:00',end:'17:00',topics:[]}]}]);
const at=t=>new Date('2026-12-07T'+t+'-05:00');
test('asistencia usa reloj del servidor y frontera de 15 minutos',()=>{
 for(const [clock,status] of [['14:00:00','A tiempo'],['14:15:00','A tiempo'],['14:15:01','Llegada tarde'],['14:16:00','Llegada tarde']]){
  const d=state();apply(d,teacher,roster,'attendance',{lesson:'L',code:'enf-1',time:'14:00'},at(clock));
  assert.equal(d.attendance[0].status,status);assert.equal(d.attendance[0].teacher,'T');
  assert.throws(()=>apply(d,teacher,roster,'attendance',{lesson:'L',code:'ENF-1'},at(clock)),{status:409});
 }
 const d=state();assert.throws(()=>apply(d,teacher,roster,'attendance',{lesson:'L',code:'ENF-1'},at('13:59:00')),{status:400});
 assert.throws(()=>apply(d,teacher,roster,'attendance',{lesson:'L',code:'ENF-1'},at('17:01:00')),{status:400});
 assert.throws(()=>apply(d,student,roster,'attendance',{lesson:'L',code:'ENF-1'},at('14:00:00')),{status:403});
});
test('ausencia automática tras sesión y persistencia al cerrar',()=>{
 const d=state();apply(d,teacher,roster,'attendance',{lesson:'L',code:'ENF-1'},at('14:03:00'));
 assert.equal(view(d,second,roster,at('16:59:00')).attendance.length,0);
 assert.equal(view(d,second,roster,at('17:01:00')).attendance[0].status,'Inasistencia');
 assert.throws(()=>apply(d,teacher,roster,'attendance-close',{lesson:'L'},at('16:59:00')),{status:400});
 apply(d,teacher,roster,'attendance-close',{lesson:'L'},at('17:01:00'));
 assert.equal(d.attendance.length,2);assert.equal(d.closed[0],'L');
 assert.equal(view(d,student,roster,at('17:01:00')).attendance.length,1);
});
test('banco de proyectos, permisos de docente y límite de entrega',()=>{
 const d=state();apply(d,admin,roster,'template-save',{module:'M',type:'Proyecto',difficulty:'Avanzada',title:'Proyecto',description:'Entrega tu evidencia'});
 const id=d.templates[0].id;assert.equal(view(d,student,roster).templates.length,0);
 assert.throws(()=>apply(d,{id:'T2',role:'teacher'},roster,'publish-template',{id},at('14:00:00')),{status:403});
 apply(d,teacher,roster,'publish-template',{id,deadline:'2026-12-07T15:00'},at('14:00:00'));
 const pub=d.assignments[0].id;assert.equal(view(d,student,roster).assignments.length,1);
 assert.throws(()=>apply(d,student,roster,'deliver',{id:pub,text:'Evidencia'},at('15:01:00')),{status:409});
 apply(d,student,roster,'deliver',{id:pub,text:'Evidencia'},at('14:30:00'));
 assert.equal(Object.keys(view(d,second,roster).submissions).length,0);
});
