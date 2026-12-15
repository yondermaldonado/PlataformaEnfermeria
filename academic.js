
import { randomUUID, randomInt } from 'node:crypto';
import {addDays,isClassDay,nextClassDay,weekday} from './academic-calendar.js';
import {v8,enrollment,academicProgress,courseResult,conflict,validatePrerequisites} from './university.js';
import {defaultWeights,validateWeights,calculateGrade,addBonus,quizStartAllowed} from './academic-rules-v6.js';

export const reasons={
  happy:['Participación en clase','Realización de una actividad','Trabajo en equipo','Puntualidad','Otro'],
  sad:['Mal comportamiento','Falta de respeto','Uso de distractores','Otro']
};
export function fail(message,status=400){throw Object.assign(new Error(message),{status});}
export function text(value,max=4000){
  if(typeof value!=='string'||value.trim().length>max)return '';
  return value.trim();
}
const needed=(value,max)=>text(value,max)||fail('Completa los campos requeridos.');
const number=(raw,min,max)=>{
  if(!['string','number'].includes(typeof raw)||String(raw).trim()===''||!Number.isFinite(Number(raw))||Number(raw)<min||Number(raw)>max)fail(`Ingresa un número entre ${min} y ${max}.`);
  return Number(raw);
};
const time=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&new Date(d).toJSON()?.slice(0,10)===d;
const remove=(items,id)=>items.splice(items.findIndex(item=>item.id===id),1);
const lessons=d=>d.modules.flatMap(m=>m.lessons.map(l=>({...l,module:m.id})));
const recordKey=(a,b)=>`${a}/${b}`;
const enrolled=(d,m,id)=>v8(d)?Boolean(enrollment(d,m,id)):!d.classrooms||Boolean(m&&d.classrooms.find(r=>r.id===m.classroomId)?.students.includes(id));
const offeringStudents=(d,m,students)=>students.filter(s=>enrolled(d,m,s.id));
export function migrateClassrooms(d,students){
  if(d.classrooms)return false;
  const room={id:'legacy-room',name:'Salón histórico',students:students.map(s=>s.id)};
  d.classrooms=[room];
  d.courses=d.modules.map(m=>({id:m.id,name:m.name,desc:m.desc}));
  for(const m of d.modules){m.courseId=m.id;m.classroomId=room.id;m.legacyTeachers=m.teacherIds??null;m.teacherIds=m.teacherIds?.length===1?[...m.teacherIds]:[];}
  return true;
}
const ordinal=n=>({id:randomUUID(),name:'Módulo '+n,number:n,sessions:[]});
const copy=v=>JSON.parse(JSON.stringify(v));
function deriveDates(m){
 const dates=m.lessons.filter(l=>!l.cancelled).map(l=>l.day).sort();m.startDay=dates[0];m.endDay=dates.at(-1);
}
export function migrateCalendar(d){
 if(d.calendarVersion===7)return false;
 d.calendarVersion=7;d.calendarBlocked??=[];d.calendarHistory??=[];
 for(const c of d.courses||[]){
  const offers=d.modules.filter(m=>m.courseId===c.id);
  const count=Math.max(1,...offers.map(m=>(m.moduleAssignments||[]).length+(m.lessons.some(l=>!l.moduleInstance)&&(m.moduleAssignments||[]).length?1:0)));
  c.curriculum=Array.from({length:count},(_,i)=>ordinal(i+1));
  for(const m of offers){
   m.calendarMode='legacy';m.legacyCalendar=true;m.calendarBlocked??=[];
   const existing=m.moduleAssignments||[];
   m.moduleAssignments=existing.map((x,i)=>({...x,legacyName:x.name,number:i+1,sourceId:c.curriculum[i].id,name:'Módulo '+(i+1),legacyDates:{start:x.startDay,end:x.endDay},startDay:undefined,endDay:undefined,sessions:x.sessions||[]}));
   if(!m.moduleAssignments.length||m.lessons.some(l=>!l.moduleInstance)&&existing.length){
    const n=m.moduleAssignments.length+1;m.moduleAssignments.push({...ordinal(n),sourceId:c.curriculum[n-1].id});
   }
   for(const l of m.lessons){
    const i=m.moduleAssignments.find(x=>x.id===l.moduleInstance)||m.moduleAssignments.at(-1);l.moduleInstance=i.id;
    if(!l.sessionTemplate||!i.sessions.some(x=>x.id===l.sessionTemplate)){
     l.sessionTemplate=l.sessionTemplate||randomUUID();i.sessions.push({id:l.sessionTemplate,name:l.name,topics:copy(l.topics)});
    }else Object.assign(i.sessions.find(x=>x.id===l.sessionTemplate),{name:l.name,topics:copy(l.topics)});
   }
   deriveDates(m);
  }
  // The first existing group with content supplies a reference curriculum; do not inject its old sessions into other historical groups.
  for(const source of c.curriculum){const i=offers.map(m=>m.moduleAssignments.find(x=>x.sourceId===source.id)).find(x=>x?.sessions.length);if(i)source.sessions=copy(i.sessions).map(x=>({...x,legacyImport:true}));}
 }
 return true;
}
const blockedDays=(d,m)=>[...((v8(d)&&m.demo?d.calendarBlockedDemo:d.calendarBlocked)||[]),...(m.calendarBlocked||[])];
const lockedLesson=(d,l,now)=>l.day<bogota(now).day||now>=new Date(l.day+'T'+l.start+':00-05:00')||d.closed?.includes(l.id)||d.attendance.some(r=>r.lesson===l.id)||d.feedback.some(r=>r.lesson===l.id);
function syncCurriculum(c,m){
 m.moduleAssignments??=[];
 for(const source of c.curriculum){
  let i=m.moduleAssignments.find(x=>x.sourceId===source.id);
  if(!i){i={...ordinal(source.number),sourceId:source.id};m.moduleAssignments.push(i);}
  for(const session of source.sessions){
   const stored=i.sessions.find(x=>x.id===session.id);
   if(stored)Object.assign(stored,copy(session));else if(!m.legacyCalendar||!session.legacyImport)i.sessions.push(copy(session));
  }
 }
 m.moduleAssignments.sort((a,b)=>a.number-b.number);
}
function planCalendar(d,m,first,start,end,now,reason){
 const ordered=(m.moduleAssignments||[]).flatMap(i=>i.sessions.filter(s=>!s.inactive||m.lessons.some(l=>l.moduleInstance===i.id&&l.sessionTemplate===s.id)).map(s=>({i,s,l:m.lessons.find(l=>l.moduleInstance===i.id&&l.sessionTemplate===s.id)})));
 const lastLocked=Math.max(-1,...ordered.map((x,i)=>x.l&&lockedLesson(d,x.l,now)?i:-1));
 if(m.calendarMode==='automatic'&&ordered.slice(0,lastLocked+1).some(x=>!x.l||!lockedLesson(d,x.l,now)))fail('No se puede insertar una sesión antes de clases ya iniciadas. Añade contenido en un módulo posterior.',409);
 const last=ordered.filter(x=>x.l&&lockedLesson(d,x.l,now)).map(x=>x.l.day).sort().at(-1);
 let cursor=last&&first<=last?addDays(last,1):first;
 if(cursor<bogota(now).day)cursor=bogota(now).day;
 if(cursor===bogota(now).day&&now>=new Date(cursor+'T'+(m.weeklySchedule?.[weekday(cursor)]?.start||start)+':00-05:00'))cursor=addDays(cursor,1);
 for(const {i,s,l} of ordered.filter(x=>!x.l||!lockedLesson(d,x.l,now))){
  const date=nextClassDay(cursor,blockedDays(d,m),m.weeklySchedule,m.allowHolidays);cursor=addDays(date,1);
  const hours=m.weeklySchedule?.[weekday(date)]||{start,end};
  if(l){if(l.day!==date){l.statusHistory??=[];l.statusHistory.push({status:'rescheduled',from:l.day,to:date,reason,at:now.toISOString()});}
   Object.assign(l,{day:date,...hours,cancelled:false});
  }else m.lessons.push({id:randomUUID(),moduleInstance:i.id,sessionTemplate:s.id,name:s.name,topics:copy(s.topics),day:date,...hours});
 }
 m.calendarMode='automatic';m.calendarAnchor=first;m.calendarStartTime=start;m.calendarEndTime=end;deriveDates(m);
}
function postponeDay(d,m,date,reason,now){
 const remaining=m.lessons.filter(l=>!l.cancelled&&l.day>=date).sort((a,b)=>a.day.localeCompare(b.day)||a.start.localeCompare(b.start));
 let cursor=addDays(date,1);
 for(const l of remaining){
  const target=nextClassDay(cursor>l.day?cursor:l.day,blockedDays(d,m),m.weeklySchedule,m.allowHolidays);cursor=addDays(target,1);
  if(l.day!==target){l.statusHistory??=[];l.statusHistory.push({status:'postponed',from:l.day,to:target,reason,at:now.toISOString()});l.day=target;if(m.weeklySchedule)Object.assign(l,m.weeklySchedule[weekday(target)]);}
 }
 deriveDates(m);
}
const managementActions=new Set(['evaluation-unpublish','evaluation-republish','evaluation-edit','evaluation-delete','evaluation-deadline','quiz-reopen']);
const evaluation=(d,id)=>[...d.quizzes,...d.assignments].find(x=>x.id===id);
const hasHistory=(d,id)=>[d.scores,d.submissions].some(map=>Object.keys(map).some(k=>k.startsWith(id+'/')))||Object.keys(evaluation(d,id)?.starts||{}).length>0;
const evaluationInstance=(m,item)=>m?.moduleAssignments?.find(x=>x.id===(item?.moduleInstance||m.lessons.find(l=>l.id===item?.lesson)?.moduleInstance));
const visibleEvaluation=(d,x,id)=>!x.unpublished||Boolean(x.exceptions?.[id])||Boolean(d.scores[recordKey(x.id,id)]||d.submissions[recordKey(x.id,id)]);
export function emptyState(modules){
  return {modules,templates:[],closed:[],attendance:[],feedback:[],assignments:[],quizzes:[],submissions:{},scores:{},bases:{},bonuses:{},read:{}};
}
export function bogota(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const get=k=>parts.find(p=>p.type===k).value;
  return {day:`${get('year')}-${get('month')}-${get('day')}`,time:`${get('hour')}:${get('minute')}`};
}
export function hasEnded(l,now=new Date()){
  return now>new Date(`${l.day}T${l.end}:00-05:00`);
}
function missing(d,students,now){
  const result=[...d.attendance];const keys=new Set(result.map(r=>recordKey(r.lesson,r.student)));
  for(const l of lessons(d))if(!l.cancelled&&(d.closed?.includes(l.id)||hasEnded(l,now)))for(const s of students){
    if(!enrolled(d,d.modules.find(m=>m.id===l.module),s.id))continue;
    const room=d.classrooms?.find(r=>r.id===d.modules.find(m=>m.id===l.module)?.classroomId);
    const enrolledAt=enrollment(d,d.modules.find(m=>m.id===l.module),s.id)?.at||room?.enrolledAt?.[s.id]||s.created;
    if(enrolledAt&&new Date(enrolledAt)>new Date(`${l.day}T${l.end}:00-05:00`))continue;
    if(!keys.has(recordKey(l.id,s.id)))result.push({lesson:l.id,student:s.id,time:null,status:'Inasistencia'});
  }
  return result;
}
export function view(d,user,students,now=new Date()){
  const progress=v8(d)&&user.role==='student'?academicProgress(d,user.id,m=>attemptClosed(m,now)):undefined;
  const adminProgress=v8(d)&&user.role==='admin'?Object.fromEntries(students.map(s=>[s.id,academicProgress(d,s.id,m=>attemptClosed(m,now))])):undefined;
  d={...d,templates:d.templates||[],closed:d.closed||[],attendance:user.role==='admin'?d.attendance:missing(d,students,now)};
  if(user.role==='teacher'||user.role==='student'){
    const allowed=d.modules.filter(m=>user.role==='teacher'?canTeach(m,user.id):enrolled(d,m,user.id)),ids=new Set(allowed.map(m=>m.id)),ls=new Set(allowed.flatMap(m=>m.lessons.map(l=>l.id)));
    const assignments=d.assignments.filter(x=>ids.has(x.module)),quizzes=d.quizzes.filter(x=>ids.has(x.module));
    const ev=new Set([...assignments,...quizzes].map(x=>x.id));
    const filterMap=(map,set)=>Object.fromEntries(Object.entries(map).filter(([k])=>{const [id,s]=k.split('/');const m=allowed.find(x=>x.id===(evaluation(d,id)?.module??id));return set.has(id)&&enrolled(d,m,s);}));
    d={...d,modules:allowed,assignments,quizzes,templates:d.templates.filter(x=>ids.has(x.module)),closed:d.closed.filter(x=>ls.has(x)),attendance:d.attendance.filter(x=>ls.has(x.lesson)),feedback:d.feedback.filter(x=>ls.has(x.lesson)),scores:filterMap(d.scores,ev),submissions:filterMap(d.submissions,ev),bases:filterMap(d.bases,ids),bonuses:filterMap(d.bonuses,ids),read:Object.fromEntries(Object.entries(d.read).filter(([k])=>{const [s,l]=k.split('/');const m=allowed.find(x=>x.lessons.some(y=>y.id===l));return ls.has(l)&&enrolled(d,m,s);}))};
  }
  const calculated={},moduleGrades={};
  for(const m of d.modules)for(const s of user.role==='student'?[user]:offeringStudents(d,m,students)){
    const items=[...d.assignments,...d.quizzes.map(q=>({...q,type:'Quiz'}))].filter(x=>x.module===m.id&&(!x.unpublished||x.exceptions?.[s.id]||d.scores[recordKey(x.id,s.id)]||d.submissions[recordKey(x.id,s.id)]));
    const entries=list=>list.map(x=>({type:x.type,score:d.scores[recordKey(x.id,s.id)]?.value??null}));
    calculated[recordKey(m.id,s.id)]=calculateGrade(entries(items),m.weights||defaultWeights,d.bonuses[recordKey(m.id,s.id)]?.points||0).base;
    for(const instance of m.moduleAssignments||[])moduleGrades[recordKey(instance.id,s.id)]=calculateGrade(entries(items.filter(x=>evaluationInstance(m,x)?.id===instance.id)),instance.weights||m.weights||defaultWeights,0);
  }
  d={...d,bases:calculated,moduleGrades};
  const modules=d.modules.map(m=>({...m,legacyTeachers:user.role==='admin'?m.legacyTeachers:undefined,moduleAssignments:user.role==='admin'?m.moduleAssignments?.map(({legacyDates,...x})=>x):(m.moduleAssignments||[]).map(({sessions,legacyDates,...x})=>({...x,phase:offeringStatus(d,x,now)})),phase:offeringStatus(d,m,now),classroomName:d.classrooms?.find(r=>r.id===m.classroomId)?.name,teacherIds:user.role==='admin'?m.teacherIds:undefined,lessons:m.lessons.map(l=>({...l,topics:l.topics.map(t=>({...t,q:user.role==='admin'||v8(d)&&user.role==='teacher'?t.q:t.q.map(()=>null)}))}))}));
  if(user.role==='admin')return {...emptyState(modules),templates:d.templates,students,classrooms:d.classrooms||[],courses:(d.courses||[]).map(({subjectId,...course})=>course),moduleCatalog:d.calendarVersion===7?[]:d.moduleCatalog||[],calendarHistory:d.calendarHistory||[],periods:d.periods||[],passMark:d.passMark??70,enrollments:d.enrollments||[],academicProgress:adminProgress};
  const quizzes=d.quizzes.map(q=>{
    const {exceptions,starts,...safe}=q;
    if(user.role==='teacher')return {...safe,hasStarted:Object.keys(starts||{}).length>0,questions:q.questions.map(({text,options})=>({text,options}))};
    const score=d.scores[recordKey(q.id,user.id)],started=Boolean(starts?.[user.id]);
    const offer=d.modules.find(m=>m.id===q.module),instance=evaluationInstance(offer,q),active=offeringStatus(d,offer,now)==='active'&&(!instance||offeringStatus(d,instance,now)==='active');
    const canResume=active&&started&&(!q.unpublished||Boolean(exceptions?.[user.id]));
    return {...safe,exceptions:exceptions?.[user.id]?{[user.id]:exceptions[user.id]}:undefined,startDeadline:exceptions?.[user.id]?.deadline??q.startDeadline,canStart:active&&quizStartAllowed(q,user.id,now),canResume,started,questions:score||canResume?q.questions.map(({text,options})=>({text,options})):[],questionCount:q.questions.length,review:score&&Array.isArray(score.answers)?q.questions.map((item,i)=>({correct:score.answers[i]===item.correct})):undefined};
  });
  if(user.role==='teacher'){const {classrooms,courses,subjects,moduleCatalog,calendarHistory,calendarBlocked,calendarBlockedDemo,enrollments,studentProgress,demoStudents,periods,...safe}=d;return {...safe,modules,quizzes,students:students.filter(s=>modules.some(m=>enrolled(d,m,s.id))),rosters:Object.fromEntries(modules.map(m=>[m.id,offeringStudents(d,m,students).map(s=>s.id)]))};}
  const own=items=>items.filter(x=>x.student===user.id);
  const ownMap=map=>Object.fromEntries(Object.entries(map).filter(([k])=>k.endsWith('/'+user.id)));
  const {classrooms,courses,subjects,moduleCatalog,calendarHistory,calendarBlocked,calendarBlockedDemo,enrollments,studentProgress,demoStudents,periods,...safe}=d;
  return {...safe,academicProgress:progress,modules,assignments:d.assignments.filter(x=>visibleEvaluation(d,x,user.id)),quizzes:quizzes.filter(x=>visibleEvaluation(d,x,user.id)),templates:[],students:[],attendance:own(d.attendance),feedback:own(d.feedback),
    scores:ownMap(d.scores),submissions:ownMap(d.submissions),bases:ownMap(d.bases),bonuses:ownMap(d.bonuses),moduleGrades:ownMap(d.moduleGrades),
    read:Object.fromEntries(Object.entries(d.read).filter(([k])=>k.startsWith(user.id+'/')))};
}
function topics(raw){
  let parsed;
  try{parsed=JSON.parse(needed(raw,22000));}catch{fail('Los temas deben tener el formato JSON indicado.');}
  if(!Array.isArray(parsed)||!parsed.length||parsed.length>20)fail('Incluye entre 1 y 20 temas.');
  return parsed.map(t=>{
    if(!t||!Array.isArray(t.q)||t.q.length>30)fail('Cada tema necesita un banco de hasta 30 preguntas, que puede estar vacío.');
    return {name:needed(t.name,100),text:needed(t.text,4000),q:t.q.map(q=>{
      if(!Array.isArray(q)||q.length!==4)fail('Cada pregunta requiere un enunciado, una respuesta correcta y dos distractores.');
      const parts=q.map(s=>needed(s,220));
      if(new Set(parts.slice(1)).size!==3)fail('Las opciones deben ser diferentes.');
      return parts;
    })};
  });
}
const canTeach=(m,id)=>Array.isArray(m.teacherIds)&&m.teacherIds.includes(id);
// Dates are inclusive, in Colombia. Seven calendar days after end are for grade corrections only.
export function offeringStatus(d,m,now=new Date()){
  if(m.inactive||d.courses?.find(c=>c.id===m.courseId)?.inactive||d.classrooms?.find(r=>r.id===m.classroomId)?.inactive)return 'inactive';
  const current=bogota(now).day;
  if(m.calendarMode&&!m.startDay)return 'scheduled';
  if(m.startDay&&current<m.startDay)return 'scheduled';
  if(!m.endDay||current<=m.endDay)return 'active';
  const grace=new Date(m.endDay+'T00:00:00Z');grace.setUTCDate(grace.getUTCDate()+7);
  return current<=grace.toISOString().slice(0,10)?'grace':'closed';
}
const attemptClosed=(m,now)=>Boolean(m.endDay&&bogota(now).day>addDays(m.endDay,7));
function checkConflicts(d,m){const c=v8(d)&&conflict(d,m);if(c)fail('Cruce de horarios con '+c+'.',409);}
function manage(d,a,v,students,now){
  if(v8(d)&&a==='classroom-enroll')fail('Matricula al estudiante en una asignación específica.',409);
  if(a==='period-save'){
    const name=needed(v.name,100);
    if(!day(v.startDay)||!day(v.endDay)||v.startDay>v.endDay)fail('Selecciona un periodo válido.');
    d.periods??=[];const p=d.periods.find(x=>x.id===v.id);
    if(v.id&&!p)fail('Periodo inexistente.',404);
    if(p)Object.assign(p,{name,startDay:v.startDay,endDay:v.endDay});else d.periods.push({id:randomUUID(),name,startDay:v.startDay,endDay:v.endDay});
    return 'Periodo guardado.';
  }
  if(a==='pass-mark'){
    if(v.module){const m=d.modules.find(x=>x.id===v.module);if(!m||attemptClosed(m,now)||d.enrollments.some(x=>x.offering===m.id&&x.result))fail('No se modifica la nota mínima de intentos cerrados.',409);m.passMark=number(v.minimum,0,100);return 'Nota mínima de la oferta guardada.';}
    d.passMark=number(v.minimum,0,100);return 'Nota mínima configurada para nuevas ofertas. Las existentes conservan su regla.';
  }
  if(a==='student-semester'){
    if(!students.some(x=>x.id===v.student))fail('Estudiante inexistente.');
    const next=number(v.semester,1,3),previous=d.studentProgress?.[v.student]?.semester||1;
    if(!Number.isInteger(next)||next<previous||next>previous+1)fail('El avance debe ser al semestre siguiente.');
    d.studentProgress??={};d.studentProgress[v.student]={semester:next};return 'Semestre actualizado sin borrar intentos.';
  }
  if(a==='enrollment-add'){
    const m=d.modules.find(x=>x.id===v.module),s=students.find(x=>x.id===v.student),c=d.courses.find(x=>x.id===m?.courseId);
    if(!m||!s||!c||Boolean(m.demo)!==Boolean(s.demo)||offeringStatus(d,m,now)==='inactive'||['grace','closed'].includes(offeringStatus(d,m,now)))fail('Selecciona estudiante y oferta vigente compatibles.');
    if(enrollment(d,m,s.id))fail('El estudiante ya está matriculado.',409);
    const progress=academicProgress(d,s.id,x=>attemptClosed(x,now));
    const course=progress.courses.find(x=>x.id===c.id);
    if(!course||course.status==='Bloqueado'||course.status==='Semestre futuro'||course.status==='Aprobado'||course.status==='En curso'||course.status==='Pendiente de cierre')fail('No se puede matricular: '+(course?.status||'curso inválido')+'.',409);
    const crossing=conflict(d,m,s.id);if(crossing)fail('Cruce de horario con '+crossing+'.',409);
    d.enrollments.push({offering:m.id,student:s.id,at:now.toISOString()});return 'Matrícula registrada.';
  }
  if(a==='enrollment-finalize'){
    const m=d.modules.find(x=>x.id===v.module),reg=enrollment(d,m,v.student);
    if(!m||!reg||!attemptClosed(m,now))fail('Solo se cierran intentos después de la semana de ajustes.',409);
    if(reg.result)fail('El intento ya está cerrado.',409);
    const result=courseResult(d,m,v.student,true);if(result.grade==null)fail('Faltan calificaciones.',409);
    reg.result={...result,at:now.toISOString()};return 'Resultado definitivo registrado.';
  }
  if(d.calendarVersion===7&&['module-template-save','module-template-session-save','module-template-session-status','module-template-assign','module-instance-dates','module-instance-status','module-template-schedule','offering-dates','lesson-status','lesson-delete'].includes(a))fail('Utiliza la planificación automática del curso.',409);
  if(d.calendarVersion===7&&a==='catalog-status'&&v.kind==='module-template')fail('Los módulos pertenecen al curso.',409);
  if(a==='module-template-save'){
    d.moduleCatalog??=[];
    const fields={name:needed(v.name,100),desc:needed(v.desc,500)};
    if(v.id){const item=d.moduleCatalog.find(x=>x.id===v.id);if(!item)fail('Módulo inexistente.',404);Object.assign(item,fields);}
    else d.moduleCatalog.push({id:randomUUID(),...fields,sessions:[]});
    return 'Módulo guardado sin fechas.';
  }
  if(a==='module-template-session-save'){
    const item=d.moduleCatalog?.find(x=>x.id===v.template);
    if(!item||item.inactive)fail('Selecciona un módulo activo.');
    const fields={name:needed(v.name,100),topics:topics(v.topics)};
    if(v.id){const l=item.sessions.find(x=>x.id===v.id);if(!l)fail('Sesión inexistente.',404);Object.assign(l,fields);}
    else item.sessions.push({id:randomUUID(),...fields});
    return 'Contenido de la sesión guardado.';
  }
  if(a==='module-template-session-status'){
    const l=d.moduleCatalog?.find(x=>x.id===v.template)?.sessions.find(x=>x.id===v.id);
    if(!l||!['active','inactive'].includes(v.status))fail('Sesión o estado inválido.');
    l.inactive=v.status==='inactive';return 'Estado actualizado; las sesiones asignadas se conservan.';
  }
  if(a==='course-save'){
    d.courses??=[];
    const fields={name:needed(v.name,100),desc:needed(v.desc,500)};
    if(v8(d)){const semester=number(v.semester,1,3);if(!Number.isInteger(semester))fail('Semestre inválido.');const prerequisites=v.prerequisites||[];if(!validatePrerequisites(d,v.id,semester,prerequisites)||prerequisites.some(p=>Boolean(d.courses.find(x=>x.id===p)?.demo)!==Boolean(d.courses.find(x=>x.id===v.id)?.demo)))fail('Los prerrequisitos deben ser cursos activos de semestres anteriores.');const old=d.courses.find(c=>c.id===v.id);if(old&&d.enrollments.some(e=>!e.legacy&&d.modules.some(m=>m.id===e.offering&&m.courseId===old.id))&&(semester!==old.semester||JSON.stringify(prerequisites)!==JSON.stringify(old.prerequisites||[])))fail('No se cambian prerrequisitos o semestre de cursos con matrículas.',409);if(old&&d.courses.some(c=>(c.prerequisites||[]).includes(old.id)&&(c.semester||1)<=semester))fail('El cambio afecta a un prerrequisito.');Object.assign(fields,{semester,prerequisites});}
    if(v.id){const c=d.courses.find(x=>x.id===v.id);if(!c)fail('Curso inexistente.',404);if(d.calendarVersion===7&&v.moduleCount!==undefined){const count=number(v.moduleCount,c.curriculum.length,100);if(!Number.isInteger(count))fail('Ingresa una cantidad entera de módulos.');while(c.curriculum.length<count)c.curriculum.push(ordinal(c.curriculum.length+1));for(const m of d.modules.filter(x=>x.courseId===c.id))syncCurriculum(c,m);}Object.assign(c,fields);}
    else if(d.calendarVersion===7){const count=number(v.moduleCount,1,100);if(!Number.isInteger(count))fail('Ingresa una cantidad entera de módulos.');const curriculum=Array.from({length:count},(_,i)=>ordinal(i+1));if(v8(d)){const n=number(v.sessionsPerModule??1,1,100);if(!Number.isInteger(n)||count*n>300)fail('Máximo 300 sesiones por curso.');for(const i of curriculum)i.sessions=Array.from({length:n},(_,j)=>({id:randomUUID(),name:'Sesión '+(j+1),topics:[]}));}d.courses.push({id:randomUUID(),...fields,curriculum});}
    else d.courses.push({id:randomUUID(),...fields});
    return 'Curso guardado.';
  }
  if(a==='course-session-save'){
    const c=d.courses?.find(x=>x.id===v.course&&!x.inactive),i=c?.curriculum?.find(x=>x.id===v.instance);
    if(!i)fail('Selecciona un módulo del curso.');
    const fields={name:needed(v.name,100),topics:v8(d)&&v.topics==='[]'?[]:topics(v.topics)};
    if(v.id){const l=i.sessions.find(x=>x.id===v.id);if(!l)fail('Sesión inexistente.',404);Object.assign(l,fields);}
    else i.sessions.push({id:randomUUID(),...fields});
    for(const m of d.modules.filter(x=>x.courseId===c.id&&!x.inactive&&(!v8(d)||!attemptClosed(x,now)&&offeringStatus(d,x,now)!=='grace'))){
     syncCurriculum(c,m);
     if(v.id){const instance=m.moduleAssignments.find(x=>x.sourceId===i.id);const l=m.lessons.find(x=>x.moduleInstance===instance?.id&&x.sessionTemplate===v.id);if(l&&!lockedLesson(d,l,now))Object.assign(l,{name:fields.name,topics:copy(fields.topics)});}
     if(!v.id&&m.calendarMode==='automatic'&&m.calendarAnchor){planCalendar(d,m,m.calendarAnchor,m.calendarStartTime,m.calendarEndTime,now,'Nueva sesión del curso');checkConflicts(d,m);}
    }
    return 'Sesión guardada y planificación actualizada.';
  }
  if(a==='calendar-cancel'){
    if(!day(v.day)||v.day<bogota(now).day)fail('Selecciona una fecha de hoy o futura.');
    if(!['all','course','offering'].includes(v.scope))fail('Selecciona el alcance.');
    const reason=needed(v.reason),targets=d.modules.filter(m=>!m.inactive&&offeringStatus(d,m,now)!=='inactive'&&(v.scope==='all'&&(!v8(d)||Boolean(m.demo)===(v.demoScope==='demo'))||v.scope==='course'&&m.courseId===v.course||v.scope==='offering'&&m.id===v.module)&&m.lessons.some(l=>!l.cancelled&&l.day===v.day));
    if(!targets.length)fail('No hay sesiones programadas para esta fecha.');
    for(const m of targets)if(m.lessons.some(l=>!l.cancelled&&l.day>=v.day&&lockedLesson(d,l,now)))fail('Una sesión afectada ya comenzó o tiene historial de asistencia. No se realizaron cambios.',409);
    if(v.scope==='all'){const key=v8(d)&&v.demoScope==='demo'?'calendarBlockedDemo':'calendarBlocked';d[key]??=[];if(!d[key].includes(v.day))d[key].push(v.day);}
    for(const m of targets){m.calendarBlocked??=[];if(!m.calendarBlocked.includes(v.day))m.calendarBlocked.push(v.day);postponeDay(d,m,v.day,reason,now);}
    for(const m of targets)checkConflicts(d,m);
    d.calendarHistory??=[];d.calendarHistory.push({day:v.day,scope:v.scope,demo:v8(d)&&targets.every(m=>m.demo),course:v.scope==='course'?d.courses.find(c=>c.id===v.course)?.name:undefined,offerings:targets.map(m=>m.id),reason,at:now.toISOString()});
    return targets.length+' asignaciones reprogramadas.';
  }
  if(a==='catalog-status'){
    const items=v.kind==='course'?d.courses:v.kind==='classroom'?d.classrooms:v.kind==='module-template'?d.moduleCatalog:null;
    const item=items?.find(x=>x.id===v.id);
    if(!item)fail('Registro inexistente.',404);
    if(!['active','inactive'].includes(v.status))fail('Estado inválido.');
    item.inactive=v.status==='inactive';
    return 'Estado actualizado. Se conserva el historial.';
  }
  if(a==='classroom-save'){
    d.classrooms??=[];d.courses??=[];
    const name=needed(v.name,100);
    if(v.id){const r=d.classrooms.find(x=>x.id===v.id);if(!r)fail('Salón inexistente.',404);r.name=name;}
    else d.classrooms.push({id:randomUUID(),name,students:[]});return 'Salón guardado.';
  }
  if(a==='classroom-enroll'){
    const r=d.classrooms?.find(x=>x.id===v.classroom);
    if(!r||r.inactive||!students.some(s=>s.id===v.student))fail('Salón o estudiante inválido.');
    if(!r.students.includes(v.student)){r.students.push(v.student);r.enrolledAt??={};r.enrolledAt[v.student]=now.toISOString();}return 'Estudiante matriculado.';
  }
  if(a==='course-offering'){
    const cs=[...new Set(Array.isArray(v.courses)?v.courses:[v.course])],rs=[...new Set(Array.isArray(v.classrooms)?v.classrooms:[v.classroom])];
    if(!cs.length||!rs.length||cs.length*rs.length>200)fail('Selecciona cursos y salones (máximo 200 asociaciones).');
    const courses=cs.map(id=>d.courses?.find(x=>x.id===id&&!x.inactive)),rooms=rs.map(id=>d.classrooms?.find(x=>x.id===id&&!x.inactive));
    if(courses.some(x=>!x)||rooms.some(x=>!x))fail('Selecciona cursos y salones activos.');
    if(d.calendarVersion!==7&&(!day(v.startDay)||!day(v.endDay)||v.startDay>v.endDay))fail('Selecciona fechas de inicio y fin válidas.');
    let count=0;
    for(const c of courses)for(const r of rooms){
      if(d.modules.some(m=>m.courseId===c.id&&m.classroomId===r.id&&(!v8(d)||m.periodId===v.period)))continue;
      if(v8(d)&&(!d.periods.some(p=>p.id===v.period&&Boolean(p.demo)===Boolean(c.demo))||Boolean(c.demo)!==Boolean(r.demo)))fail('Selecciona un periodo, curso y salón compatibles (real o demo).');
      const m={id:randomUUID(),courseId:c.id,classroomId:r.id,name:c.name,desc:c.desc,icon:'✚',lessons:[],teacherIds:[]};
      if(d.calendarVersion===7){m.calendarMode='automatic';m.calendarBlocked=[];syncCurriculum(c,m);if(v8(d))Object.assign(m,{periodId:v.period,passMark:d.passMark,demo:Boolean(c.demo)});}else Object.assign(m,{startDay:v.startDay,endDay:v.endDay});
      d.modules.push(m);count++;
    }
    return count+' asociaciones creadas. Las existentes se conservaron.';
  }
  const m=d.modules.find(x=>x.id===v.module);
  if(a==='calendar-plan'){
    if(!m||offeringStatus(d,m,now)==='inactive')fail('Selecciona una asignación activa.');
    if(v8(d)&&(attemptClosed(m,now)||offeringStatus(d,m,now)==='grace'||d.enrollments.some(x=>x.offering===m.id&&x.result)))fail('No se reprograma una oferta terminada. Crea una oferta en otro periodo.',409);
    if(v8(d)){const schedule=v.schedule;if(!schedule||!Object.keys(schedule).length||Object.entries(schedule).some(([k,h])=>!['0','1','2','3','4','5','6'].includes(k)||!time(h?.start)||!time(h?.end)||h.start>=h.end))fail('Configura al menos un día con horario válido.');m.weeklySchedule=schedule;m.allowHolidays=v.allowHolidays===true||v.allowHolidays==='on';v.start=schedule[weekday(v.day)]?.start;v.end=schedule[weekday(v.day)]?.end;}
    if(!day(v.day)||v.day<bogota(now).day||!isClassDay(v.day,blockedDays(d,m),m.weeklySchedule,m.allowHolidays)||!time(v.start)||!time(v.end)||v.start>=v.end||now>=new Date(v.day+'T'+v.start+':00-05:00'))fail('Selecciona un día lectivo de hoy o futuro y un horario válido.');
    const c=d.courses.find(x=>x.id===m.courseId);syncCurriculum(c,m);
    if(!m.moduleAssignments.some(i=>i.sessions.length))fail('Añade sesiones al curso antes de planificar.');
    planCalendar(d,m,v.day,v.start,v.end,now,'Planificación administrativa');checkConflicts(d,m);return 'Calendario generado.';
  }
  if(a==='module-template-assign'){
    const item=d.moduleCatalog?.find(x=>x.id===v.template&&!x.inactive);
    if(!m||!item||offeringStatus(d,m,now)==='inactive')fail('Selecciona una asignación y módulo activos.');
    if(!day(v.startDay)||!day(v.endDay)||v.startDay>v.endDay||m.startDay&&v.startDay<m.startDay||m.endDay&&v.endDay>m.endDay)fail('Las fechas del módulo deben estar dentro de las del curso.');
    m.moduleAssignments??=[];
    if(m.moduleAssignments.some(x=>x.templateId===item.id))fail('Este módulo ya está asignado al curso y salón.',409);
    m.moduleAssignments.push({id:randomUUID(),templateId:item.id,name:item.name,desc:item.desc,startDay:v.startDay,endDay:v.endDay,sessions:JSON.parse(JSON.stringify(item.sessions.filter(x=>!x.inactive)))});
    return 'Módulo asignado. Programa sus sesiones cuando lo necesites.';
  }
  if(a==='module-instance-dates'||a==='module-instance-status'||a==='module-instance-weights'||a==='module-template-schedule'){
    const item=m?.moduleAssignments?.find(x=>x.id===v.instance);
    if(!item)fail('Módulo asignado inexistente.',404);
    if(a==='module-instance-weights'){
      if(v8(d)&&(attemptClosed(m,now)||d.enrollments.some(x=>x.offering===m.id&&x.result)))fail('No se modifican ponderaciones históricas.',409);
      try{item.weights=validateWeights({activities:number(v.activities,0,100),exams:number(v.exams,0,100),projects:number(v.projects,0,100)});}catch(e){fail(e.message);}
      return 'Ponderaciones del módulo guardadas.';
    }
    if(a==='module-instance-status'){
      if(!['active','inactive'].includes(v.status))fail('Estado inválido.');
      item.inactive=v.status==='inactive';return 'Estado del módulo actualizado; se conserva el historial.';
    }
    if(a==='module-instance-dates'){
      if(!day(v.startDay)||!day(v.endDay)||v.startDay>v.endDay||m.startDay&&v.startDay<m.startDay||m.endDay&&v.endDay>m.endDay||m.lessons.some(l=>l.moduleInstance===item.id&&(l.day<v.startDay||l.day>v.endDay)))fail('Las fechas deben incluir las sesiones programadas y estar dentro del curso.');
      item.startDay=v.startDay;item.endDay=v.endDay;return 'Fechas del módulo actualizadas.';
    }
    const l=item.sessions.find(x=>x.id===v.sessionTemplate);
    if(item.inactive||!l||!day(v.day)||v.day<item.startDay||v.day>item.endDay||!time(v.start)||!time(v.end)||v.start>=v.end)fail('Selecciona una sesión y horario dentro del módulo.');
    if(m.lessons.some(x=>x.moduleInstance===item.id&&x.sessionTemplate===l.id))fail('La sesión ya está programada. Edítala desde el listado.',409);
    m.lessons.push({id:randomUUID(),moduleInstance:item.id,sessionTemplate:l.id,name:l.name,topics:JSON.parse(JSON.stringify(l.topics)),day:v.day,start:v.start,end:v.end});
    return 'Sesión programada.';
  }
  if(a==='template-save'){
    if(!m||!['Examen','Proyecto'].includes(v.type)||!['Básica','Intermedia','Avanzada'].includes(v.difficulty))fail('Selecciona módulo, tipo y dificultad.');
    d.templates??=[];
    const instance=v.instance?m.moduleAssignments?.find(x=>x.id===v.instance&&!x.inactive):null;
    if(v.instance&&!instance)fail('Selecciona un módulo asignado válido.');
    d.templates.push({id:randomUUID(),module:m.id,moduleInstance:instance?.id,type:v.type,difficulty:v.difficulty,title:needed(v.title,100),description:needed(v.description)});
    return 'Evaluación guardada en el banco. Todavía no es visible al estudiante.';
  }
  if(a==='template-delete'){
    d.templates??=[];const template=d.templates.find(x=>x.id===v.id);if(!template)fail('Evaluación no encontrada.',404);
    template.inactive=true;return 'Evaluación retirada del banco; se conserva su historial.';
  }
  if(a==='offering-dates'){
    if(!m||!day(v.startDay)||!day(v.endDay)||v.startDay>v.endDay)fail('Selecciona fechas válidas.');
    if(m.moduleAssignments?.some(x=>x.startDay<v.startDay||x.endDay>v.endDay)||m.lessons.some(l=>l.day<v.startDay||l.day>v.endDay))fail('Las fechas deben incluir los módulos y sesiones existentes.');
    m.startDay=v.startDay;m.endDay=v.endDay;return 'Fechas actualizadas.';
  }
  if(a==='module-weights'){
    if(!m)fail('Módulo inexistente.',404);
    if(v8(d)&&(attemptClosed(m,now)||d.enrollments.some(x=>x.offering===m.id&&x.result)))fail('No se modifican las ponderaciones de intentos cerrados.',409);
    try{m.weights=validateWeights({activities:number(v.activities,0,100),exams:number(v.exams,0,100),projects:number(v.projects,0,100)});}catch(e){fail(e.message);}
    return 'Ponderaciones guardadas.';
  }
  if(a==='module-save'){
    const fields={name:needed(v.name,100),desc:needed(v.desc,500)};
    if(v.module&&!m)fail('El módulo ya no existe.',404);
    if(m)Object.assign(m,fields);
    else {if(d.classrooms)fail('Crea el curso desde el catálogo y luego realiza la asignación.');d.modules.push({id:randomUUID(),icon:'✚',lessons:[],teacherIds:[],...fields});}
  }else{
    if(!m)fail('Selecciona un módulo válido.',404);
    if(a==='module-teachers'){if(!Array.isArray(v.teachers)||v.teachers.length>1||v.teachers.some(id=>typeof id!=='string'))fail('Docentes inválidos.');m.teacherIds=[...new Set(v.teachers)];checkConflicts(d,m);return 'Docentes asignados.';}
    const l=m.lessons.find(x=>x.id===v.lesson);
    if(a==='module-delete'){
      m.inactive=true;return 'Asignación desactivada. Se conserva el historial.';
    }else if(a==='offering-reactivate'){
      m.inactive=false;return 'Asignación reactivada.';
    }else if(a==='lesson-status'){
      if(!l||!['active','cancelled'].includes(v.status))fail('Sesión o estado inválido.');
      if(v.status==='cancelled'&&(d.closed?.includes(l.id)||d.attendance.some(r=>r.lesson===l.id)||d.feedback.some(r=>r.lesson===l.id)||Object.keys(d.read).some(k=>k.endsWith('/'+l.id))||d.quizzes.some(q=>q.lessonIds?.includes(l.id))))fail('La sesión tiene asistencia o evaluaciones. No puede cancelarse.',409);
      const reason=needed(v.reason);l.cancelled=v.status==='cancelled';l.statusHistory??=[];l.statusHistory.push({status:v.status,reason,at:now.toISOString()});return 'Estado de sesión actualizado.';
    }else if(a==='lesson-delete'){
      if(!l)fail('La sesión ya no existe.',404);
      if(l.moduleInstance||hasEnded(l,now)||d.closed?.includes(l.id)||d.attendance.some(x=>x.lesson===l.id)||d.feedback.some(x=>x.lesson===l.id)||Object.keys(d.read).some(k=>k.endsWith('/'+l.id))||d.quizzes.some(q=>q.lessonIds?.includes(l.id)))fail('La sesión tiene historial académico y no se puede eliminar.');
      remove(m.lessons,l.id);
    }else{
      if(v.lesson&&!l)fail('La sesión ya no existe.',404);
      if(d.calendarVersion===7){if(!l)fail('Añade sesiones desde el curso.');if(lockedLesson(d,l,now))fail('La sesión ya comenzó; conserva su contenido histórico.',409);const fields={name:needed(v.name,100),topics:topics(v.topics)};Object.assign(l,fields);const item=m.moduleAssignments?.find(x=>x.id===l.moduleInstance)?.sessions.find(x=>x.id===l.sessionTemplate);if(item)Object.assign(item,copy(fields));return 'Contenido de sesión actualizado.';}
      if(!day(v.day)||!time(v.start)||!time(v.end)||v.start>=v.end)fail('Ingresa una fecha válida y un horario con inicio anterior al fin.');
      const instance=m.moduleAssignments?.find(x=>x.id===l?.moduleInstance);
      if(instance&&(v.day<instance.startDay||v.day>instance.endDay)||m.startDay&&v.day<m.startDay||m.endDay&&v.day>m.endDay)fail('La sesión debe estar dentro del periodo asignado.');
      const fields={name:needed(v.name,100),day:v.day,start:v.start,end:v.end,topics:topics(v.topics)};
      if(l&&!l.cancelled&&(hasEnded(l,now)||d.closed?.includes(l.id)||d.attendance.some(x=>x.lesson===l.id))&&(l.day!==fields.day||l.start!==fields.start||l.end!==fields.end))fail('No se puede cambiar el horario de una sesión con asistencia registrada.');
      if(l)Object.assign(l,fields);
      else m.lessons.push({id:randomUUID(),...fields});
    }
  }
  return 'Contenido actualizado.';
}
const permissions={
  admin:new Set(['module-save','module-delete','lesson-save','lesson-delete','template-save','template-delete','module-teachers','module-weights','classroom-save','classroom-enroll','course-offering','course-save','catalog-status','offering-dates','offering-reactivate','module-template-save','module-template-session-save','module-template-session-status','module-template-assign','module-instance-dates','module-instance-status','module-template-schedule','module-instance-weights','lesson-status','course-session-save','calendar-plan','calendar-cancel','period-save','pass-mark','student-semester','enrollment-add','enrollment-finalize']),
  teacher:new Set(['teacher-session-save','attendance','attendance-correct','feedback','assign','score','quiz-create','base','bonus','publish-template','attendance-close',...managementActions]),
  student:new Set(['read','deliver','quiz-answer','quiz-start'])
};
function shuffled(items){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=randomInt(i+1);[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
export function apply(d,user,students,a,v,now=new Date()){
  if(!permissions[user.role]?.has(a))fail('Tu cuenta no tiene permiso para esta acción.',403);
  if(user.role==='admin')return manage(d,a,v,students,now);
  const all=lessons(d),l=all.find(x=>x.id===v.lesson),m=d.modules.find(x=>x.id===v.module);
  if(a==='teacher-session-save'){const offer=d.modules.find(x=>x.id===l?.module),session=offer?.lessons.find(x=>x.id===v.lesson);if(user.role!=='teacher'||!offer||!session||!canTeach(offer,user.id))fail('No tienes asignada esta sesión.',403);if(['inactive','closed'].includes(offeringStatus(d,offer,now))||session.cancelled)fail('La sesión no admite cambios.',409);session.name=needed(v.name,100);session.topics=v.topics==='[]'?[]:topics(v.topics);return 'Contenido de clase actualizado.';}
  if(user.role==='teacher'){
    // Resolve the target from the action itself, not an unrelated module supplied by the client.
    const expected=managementActions.has(a)?d.modules.find(x=>x.id===evaluation(d,v.id)?.module):['attendance','attendance-close','attendance-correct','feedback'].includes(a)?d.modules.find(x=>x.id===l?.module):['score','publish-template'].includes(a)?d.modules.find(x=>x.id===(a==='score'?d.assignments:d.templates||[]).find(x=>x.id===v.id)?.module):m;
    if(!expected||!canTeach(expected,user.id))fail('No tienes asignado este curso y salón.',403);
    const phase=offeringStatus(d,expected,now);
    const item=managementActions.has(a)||a==='score'?evaluation(d,v.id):a==='publish-template'?d.templates.find(x=>x.id===v.id):null;
    const targetLesson=['attendance','attendance-close','attendance-correct','feedback','quiz-create'].includes(a)?l:null;
    if(targetLesson?.cancelled)fail('La sesión está cancelada.',409);
    const instance=item?evaluationInstance(expected,item):expected.moduleAssignments?.find(x=>x.id===(targetLesson?.moduleInstance||(a==='assign'?v.instance:undefined)));
    if(a==='assign'&&v.instance&&!instance)fail('Módulo asignado inválido.');
    if(instance){const p=offeringStatus(d,instance,now);if(p!=='active'&&!(p==='grace'&&['score','bonus','attendance-close','attendance-correct'].includes(a)))fail('El módulo no admite esta operación.',409);}
    if(phase!=='active'&&!(phase==='grace'&&['score','bonus','attendance-close','attendance-correct'].includes(a)))fail('La asignación está '+({inactive:'desactivada',scheduled:'programada',grace:'en periodo de ajustes',closed:'cerrada'}[phase])+'.',409);
    const target=a==='attendance'?text(v.code,40).toUpperCase():v.student;
    if(target&&!enrolled(d,expected,target))fail('El estudiante no está matriculado en este curso.',403);
    students=offeringStudents(d,expected,students);
  }
  if(user.role==='student'){
    const target=a==='read'?all.find(x=>x.id===v.id):evaluation(d,v.id);
    if(!target||!enrolled(d,d.modules.find(x=>x.id===target.module),user.id))fail('No estás matriculado en este curso y salón.',403);
    if(a==='read'&&target.cancelled)fail('La sesión está cancelada.',409);
    const offer=d.modules.find(x=>x.id===target.module),instance=a==='read'?offer.moduleAssignments?.find(x=>x.id===target.moduleInstance):evaluationInstance(offer,target);
    if(instance&&offeringStatus(d,instance,now)!=='active')fail('El módulo no admite nuevas operaciones.',409);
    if(offeringStatus(d,offer,now)!=='active')fail('El curso no admite nuevas entregas.',409);
  }
  const student=students.find(s=>s.id===v.student);
  const k=recordKey(v.id,user.id),sk=recordKey(v.id,student?.id),mk=recordKey(m?.id,student?.id);
  if(managementActions.has(a)){
    const item=evaluation(d,v.id);
    if(!item)fail('La evaluación no existe.',404);
    if(a==='quiz-reopen'){
      if(!d.quizzes.includes(item)||!student)fail('Selecciona un quiz y estudiante válidos.');
      if(d.scores[sk])fail('El estudiante ya tiene una nota; no se borrará su historial.',409);
      const deadline=needed(v.deadline,30);
      if(!day(deadline.slice(0,10))||deadline[10]!=='T'||!time(deadline.slice(11))||new Date(deadline+'-05:00')<=now)fail('Selecciona una fecha futura de Colombia.');
      item.exceptions??={};item.exceptions[student.id]={deadline};
      return 'Quiz habilitado para el estudiante seleccionado.';
    }
    if(a==='evaluation-deadline'){
      const deadline=needed(v.deadline,30);
      if(!day(deadline.slice(0,10))||deadline[10]!=='T'||!time(deadline.slice(11))||new Date(deadline+'-05:00')<=now)fail('Selecciona una fecha futura de Colombia.');
      if(d.quizzes.includes(item))item.startDeadline=deadline;else item.deadline=deadline;
      return 'Plazo actualizado.';
    }
    if(a==='evaluation-unpublish'){item.unpublished=true;delete item.exceptions;return 'Evaluación despublicada.';}
    if(a==='evaluation-republish'){delete item.unpublished;return 'Evaluación publicada nuevamente.';}
    if(hasHistory(d,item.id))fail('La evaluación tiene entregas o calificaciones y no se puede editar ni eliminar.',409);
    if(a==='evaluation-delete'){remove(d.quizzes.includes(item)?d.quizzes:d.assignments,item.id);return 'Evaluación eliminada.';}
    const title=needed(v.title,100);
    if(d.quizzes.includes(item)){
      // Only the title is editable; the generated questions remain unchanged.
      item.title=title;
    }else{
      const description=needed(v.description);
      item.title=title;item.description=description;
    }
    return 'Evaluación actualizada.';
  }
  switch(a){
    case 'attendance':{
      const s=students.find(x=>x.id===text(v.code,40).toUpperCase());
      const current=bogota(now);
      if(!s||!l)fail('Verifica el código y la sesión.');
      if(current.day!==l.day||now<new Date(`${l.day}T${l.start}:00-05:00`)||hasEnded(l,now)||d.closed?.includes(l.id))fail('La asistencia solo se registra durante el horario de la sesión.');
      if(d.attendance.some(r=>r.lesson===l.id&&r.student===s.id))fail('Este estudiante ya tiene asistencia registrada.',409);
      const status=now-new Date(`${l.day}T${l.start}:00-05:00`)<=15*60*1000?'A tiempo':'Llegada tarde';
      d.attendance.push({lesson:l.id,student:s.id,time:current.time,status,recordedAt:now.toISOString(),teacher:user.id});
      return `Asistencia de ${s.name}: ${status}.`;
    }
    case 'attendance-correct':{
      if(!student||!l||!hasEnded(l,now)||!['A tiempo','Llegada tarde','Inasistencia','Justificada'].includes(v.status))fail('Selecciona una sesión terminada, estudiante y estado válido.');
      const room=d.classrooms?.find(r=>r.id===d.modules.find(m=>m.id===l.module)?.classroomId);
      const enrollmentDate=enrollment(d,d.modules.find(m=>m.id===l.module),student.id)?.at||room?.enrolledAt?.[student.id]||student.created;
      if(enrollmentDate&&new Date(enrollmentDate)>new Date(l.day+'T'+l.end+':00-05:00'))fail('El estudiante no estaba matriculado en esa sesión.',409);
      const reason=needed(v.reason),previous=d.attendance.find(r=>r.lesson===l.id&&r.student===student.id);
      const record={lesson:l.id,student:student.id,status:v.status,time:previous?.time||null,teacher:user.id,recordedAt:now.toISOString(),history:[...(previous?.history||[]),{previous:previous?.status||'Inasistencia',next:v.status,reason,teacher:user.id,at:now.toISOString()}]};
      if(previous)Object.assign(previous,record);else d.attendance.push(record);return 'Asistencia corregida con historial.';
    }
    case 'attendance-close':{
      if(!l||!hasEnded(l,now))fail('Solo puedes cerrar la asistencia después de terminar la sesión.');
      d.closed??=[];if(d.closed.includes(l.id))fail('La asistencia ya está cerrada.',409);
      d.attendance=missing({...d,modules:d.modules.map(m=>({...m,lessons:m.lessons.filter(x=>x.id===l.id)}))},students,now);
      d.closed.push(l.id);return 'Asistencia cerrada. Se registraron las inasistencias.';
    }
    case 'publish-template':{
      const t=d.templates?.find(x=>x.id===v.id);
      if(!t||t.inactive)fail('Selecciona una evaluación activa del banco.',404);
      if(d.assignments.some(x=>x.template===t.id))fail('Esta evaluación ya fue publicada.',409);
      const deadline=text(v.deadline,30);
      if(deadline&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(deadline)||!day(deadline.slice(0,10))||!time(deadline.slice(11))||new Date(deadline+'-05:00')<=now))fail('El plazo debe ser una fecha futura de Colombia.');
      d.assignments.push({...t,id:randomUUID(),template:t.id,publishedAt:now.toISOString(),teacher:user.id,deadline});
      return `${t.type} publicado para los estudiantes.`;
    }
    case 'feedback':{
      const note=text(v.note);
      if(!student||!l||!reasons[v.kind]?.includes?.(v.reason)||(v.reason==='Otro'&&!note))fail('Selecciona el estudiante, la sesión y un motivo válido.');
      d.feedback.push({student:student.id,lesson:l.id,kind:v.kind,reason:v.reason,note});
      return 'Carita registrada.';
    }
    case 'assign':
      if(!m||v.type!=='Actividad')fail('Selecciona el módulo y el tipo de evaluación.');
      {const deadline=text(v.deadline,30);if(deadline&&(!day(deadline.slice(0,10))||deadline[10]!=='T'||!time(deadline.slice(11))||new Date(deadline+'-05:00')<=now))fail('Selecciona un plazo futuro de Colombia.');
      d.assignments.push({id:randomUUID(),module:m.id,moduleInstance:v.instance||undefined,type:v.type,title:needed(v.title,100),description:needed(v.description),deadline,publishedAt:now.toISOString(),teacher:user.id});}
      return 'Evaluación publicada.';
    case 'score':
      if(!student||!d.assignments.some(x=>x.id===v.id))fail('La evaluación o el estudiante no existe.',404);
      {const previous=d.scores[sk];d.scores[sk]={value:number(v.score,0,100),comment:text(v.comment),history:[...(previous?.history||[]),...(previous?[{value:previous.value,comment:previous.comment,teacher:user.id,replacedAt:now.toISOString()}]:[])],teacher:user.id,updatedAt:now.toISOString()};}
      return 'Calificación guardada.';
    case 'read':
      if(!all.some(x=>x.id===v.id))fail('La sesión no existe.',404);
      d.read[recordKey(user.id,v.id)]=true;
      return 'Clase marcada como revisada.';
    case 'deliver':
      const assignment=d.assignments.find(x=>x.id===v.id);
      if(!assignment)fail('La evaluación no existe.',404);
      if(assignment.unpublished)fail('Esta evaluación está despublicada.',409);
      if(assignment.deadline&&now>new Date(assignment.deadline+'-05:00'))fail('El plazo de entrega terminó.',409);
      if(d.submissions[k]||d.scores[k])fail('Esta evaluación ya tiene un registro.',409);
      d.submissions[k]={text:needed(v.text),date:new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeZone:'America/Bogota'}).format(new Date())};
      return 'Entrega registrada.';
    case 'quiz-create':{
      if(!m||!Array.isArray(v.topic)||v.topic.length>600)fail('Selecciona los temas del quiz.');
      const selected=[...new Set(v.topic)];
      const session=m.lessons.find(l=>l.id===v.lesson);
      if(!session||!selected.length||selected.some(key=>typeof key!=='string'||key.split('/')[0]!==session.id))fail('Selecciona temas de una sola sesión.');
      const startDeadline=needed(v.deadline,30);
      if(!day(startDeadline.slice(0,10))||startDeadline[10]!=='T'||!time(startDeadline.slice(11))||new Date(startDeadline+'-05:00')<=now)fail('Selecciona un plazo futuro de Colombia.');
      const bank=selected.flatMap(key=>{
        if(typeof key!=='string')fail('Tema inválido.');
        const [id,index]=key.split('/');
        const topic=m.lessons.find(l=>l.id===id)?.topics.find((_,i)=>String(i)===index);
        if(!topic)fail('Uno de los temas ya no está disponible.');
        return topic.q;
      });
      const count=number(v.count,1,bank.length);
      if(!Number.isInteger(count))fail('Ingresa un número entero.');
      const questions=shuffled(bank).slice(0,count).map(([text,answer,...wrong])=>{
        const options=shuffled([answer,...wrong]);
        return {text,options,correct:options.indexOf(answer)};
      });
      d.quizzes.push({id:randomUUID(),title:needed(v.title,100),module:m.id,lessonIds:[session.id],lesson:session.id,startDeadline,questions});
      return 'Quiz publicado.';
    }
    case 'quiz-start':{
      const q=d.quizzes.find(x=>x.id===v.id);
      if(!q)fail('Quiz inexistente.',404);
      if(d.scores[k]||!quizStartAllowed(q,user.id,now))fail('El quiz no está disponible.',409);
      q.starts??={};q.starts[user.id]??=now.toISOString();return 'Quiz iniciado.';
    }
    case 'quiz-answer':{
      const q=d.quizzes.find(x=>x.id===v.id);
      if(!q)fail('El quiz no existe.',404);
      if(q.unpublished&&!q.exceptions?.[user.id])fail('Este quiz está despublicado.',409);
      if(q.startDeadline&&!q.starts?.[user.id])fail('Debes iniciar el quiz dentro del plazo.',409);
      if(d.scores[k])fail('El quiz ya fue respondido.',409);
      const answers=q.questions.map((_,i)=>number(v['answer-'+i],0,2));
      if(!answers.every(Number.isInteger))fail('Selecciona una opción por pregunta.');
      const correct=q.questions.filter((item,i)=>item.correct===answers[i]).length;
      d.scores[k]={value:Math.round(correct/q.questions.length*10000)/100,correct,answers,startedAt:q.starts?.[user.id],submittedAt:now.toISOString()};
      return 'Quiz calificado.';
    }
    case 'base':
    case 'bonus':
      if(!student||!m)fail('Selecciona un estudiante y un módulo.');
      if(a==='base')fail('La nota del módulo se calcula automáticamente.',403);
      else{
        try{d.bonuses[mk]=addBonus(d.bonuses[mk]?.entries??d.bonuses[mk],number(v.points,0,10),needed(v.reason),user.id,now);}catch(e){fail(e.message);}
      }
      return 'Nota del módulo actualizada.';
  }
}
