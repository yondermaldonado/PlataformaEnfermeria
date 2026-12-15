// V8: matriculas por oferta, intentos, prerrequisitos y cruces de horarios.
import {calculateGrade,defaultWeights} from './academic-rules-v6.js';
import {addDays,nextClassDay} from './academic-calendar.js';
export const v8=d=>d.universityVersion===8;
export const enrollment=(d,m,id)=>d.enrollments?.find(x=>x.offering===m?.id&&x.student===id);
export const gradeKey=(a,b)=>a+'/'+b;
export function courseResult(d,m,id,closed){
 const reg=enrollment(d,m,id);
 if(reg?.result)return reg.result;
 const items=[...d.assignments,...d.quizzes.map(q=>({...q,type:'Quiz'}))].filter(x=>x.module===m.id&&(!x.unpublished||x.exceptions?.[id]||d.scores[gradeKey(x.id,id)]||d.submissions[gradeKey(x.id,id)]));
 const score=calculateGrade(items.map(x=>({type:x.type,score:d.scores[gradeKey(x.id,id)]?.value??null})),m.weights||defaultWeights,d.bonuses[gradeKey(m.id,id)]?.points||0);
 const minimum=m.passMark??d.passMark??70;
 return {grade:score.final,minimum,status:!closed?'En curso':score.final==null?'Pendiente':score.final>=minimum?'Aprobado':'Reprobado'};
}
export function academicProgress(d,id,isClosed){
 const attempts=(d.enrollments||[]).filter(x=>x.student===id).map(x=>{const m=d.modules.find(m=>m.id===x.offering);return m?{...x,course:m.courseId,period:m.periodId,name:m.name,room:d.classrooms.find(r=>r.id===m.classroomId)?.name,...courseResult(d,m,id,isClosed(m))}:null}).filter(Boolean);
 const approved=new Set(attempts.filter(x=>x.status==='Aprobado').map(x=>x.course));
 const semester=d.studentProgress?.[id]?.semester||1;
 const courses=(d.courses||[]).filter(c=>!c.inactive&&Boolean(c.demo)===Boolean(d.demoStudents?.some(s=>s.id===id))).map(c=>{
  const history=attempts.filter(a=>a.course===c.id),missing=(c.prerequisites||[]).filter(p=>!approved.has(p));
  return {id:c.id,name:c.name,semester:c.semester||1,missing:missing.map(p=>d.courses.find(x=>x.id===p)?.name||p),status:approved.has(c.id)?'Aprobado':history.some(a=>a.status==='En curso')?'En curso':missing.length?'Bloqueado':history.some(a=>a.status==='Pendiente')?'Pendiente de cierre':history.some(a=>a.status==='Reprobado')?'Por repetir':(c.semester||1)>semester?'Semestre futuro':'Disponible'};
 });
 return {semester,attempts,courses,completed:courses.length>0&&courses.every(c=>c.status==='Aprobado')};
}
export function overlapping(a,b){return !a.cancelled&&!b.cancelled&&a.day===b.day&&a.start<b.end&&b.start<a.end;}
export function conflict(d,m,student){
 const ids=new Set(student?[student]:(d.enrollments||[]).filter(x=>x.offering===m.id).map(x=>x.student));
 for(const other of d.modules){
  if(other.id===m.id||other.inactive||Boolean(other.demo)!==Boolean(m.demo))continue;
  const sameRoom=m.classroomId===other.classroomId;
  const sameTeacher=m.teacherIds?.some(t=>other.teacherIds?.includes(t));
  const sameStudent=(d.enrollments||[]).some(x=>x.offering===other.id&&ids.has(x.student));
  if((sameRoom||sameTeacher||sameStudent)&&m.lessons.some(a=>other.lessons.some(b=>overlapping(a,b))))return other.name+' ('+(sameRoom?'salón':sameTeacher?'docente':'estudiante')+')';
 }
 return null;
}
export function validatePrerequisites(d,id,semester,prerequisites){
 if(!Array.isArray(prerequisites)||new Set(prerequisites).size!==prerequisites.length)return false;
 return prerequisites.every(p=>{const c=d.courses.find(x=>x.id===p);return c&&p!==id&&!c.inactive&&(c.semester||1)<semester;});
}
export function migrateUniversity(d,students){
 if(v8(d))return false;
 d.universityVersion=8;d.passMark??=70;d.periods??=[{id:'legacy-period',name:'Periodo histórico',legacy:true}];d.enrollments??=[];d.studentProgress??={};
 for(const c of d.courses||[]){c.semester??=1;c.prerequisites??=[];}
 for(const m of d.modules){m.periodId??='legacy-period';m.passMark??=d.passMark;for(const id of d.classrooms.find(r=>r.id===m.classroomId)?.students||[]){
  if(!enrollment(d,m,id))d.enrollments.push({offering:m.id,student:id,at:d.classrooms.find(r=>r.id===m.classroomId)?.enrolledAt?.[id]||students.find(s=>s.id===id)?.created||null,legacy:true});
 }}
 for(const s of students)d.studentProgress[s.id]??={semester:1};
 return true;
}
// Fictitious records are separate from authenticated accounts; only academic testing.
export function seedUniversity(d){
 if(d.demoSeedV8)return false;
 d.demoSeedV8=true;d.demoStudents??=[];
 const names=['Medicina 1','Anatomía','Ética y Valores','Medicina 2','Farmacología','Nutrición','Medicina 3','Urgencias','Salud comunitaria'];
 d.periods.push({id:'demo-period-v8',name:'2027-1 · DEMO',startDay:'2027-01-12',endDay:'2027-06-30',demo:true});
 for(let i=0;i<9;i++){
  const id='demo-course-'+(i+1),semester=Math.floor(i/3)+1;
  const curriculum=Array.from({length:3},(_,j)=>({id:id+'-m'+(j+1),name:'Módulo '+(j+1),number:j+1,sessions:Array.from({length:3},(_,k)=>({id:id+'-m'+(j+1)+'-s'+(k+1),name:'Sesión '+(k+1),topics:[]}))}));
  d.courses.push({id,name:names[i]+' · DEMO',desc:'Curso ficticio para pruebas. No corresponde a un plan oficial.',semester,prerequisites:i===3?['demo-course-1']:i===6?['demo-course-4']:[],curriculum,demo:true});
 }
 for(let i=1;i<=3;i++){
  const room={id:'demo-room-'+i,name:'Grupo DEMO semestre '+i,students:[],demo:true};d.classrooms.push(room);
  for(let j=1;j<=4;j++){const id='DEMO-ENF-'+i+j;d.demoStudents.push({id,name:'Estudiante de prueba '+i+'-'+j,created:'2026-12-01T00:00:00Z',demo:true});d.studentProgress[id]={semester:i};room.students.push(id);}
  for(const c of d.courses.filter(c=>c.demo&&c.semester===i)){
   const id=c.id+'-offer',m={id,courseId:c.id,classroomId:room.id,periodId:'demo-period-v8',name:c.name,desc:c.desc,demo:true,icon:'✚',calendarMode:'automatic',calendarBlocked:[],teacherIds:[],lessons:[],moduleAssignments:c.curriculum.map(x=>({...JSON.parse(JSON.stringify(x)),id:id+'-m'+x.number,sourceId:x.id}))};m.passMark=d.passMark;
   const idx=d.courses.filter(x=>x.demo&&x.semester===i).findIndex(x=>x.id===c.id),weekDay=[1,3,6][idx];
   m.weeklySchedule={[weekDay]:{start:'08:00',end:'10:00'}};m.calendarStartTime='08:00';m.calendarEndTime='10:00';m.calendarAnchor=nextClassDay('2027-01-12',[],m.weeklySchedule);
   let cursor=m.calendarAnchor;
   for(const module of m.moduleAssignments)for(const session of module.sessions){const day=nextClassDay(cursor,[],m.weeklySchedule);cursor=addDays(day,1);m.lessons.push({id:session.id+'-class',moduleInstance:module.id,sessionTemplate:session.id,name:session.name,topics:[],day,start:'08:00',end:'10:00'});}
   m.startDay=m.lessons[0].day;m.endDay=m.lessons.at(-1).day;
   d.modules.push(m);
   for(const student of room.students)if(!c.prerequisites.length)d.enrollments.push({offering:id,student,at:'2026-12-01T00:00:00Z'});
  }
 }
 // Sample historical attempts: one failed, one passed. Not real grades.
 const c=d.courses.find(x=>x.id==='demo-course-1');
 const m={id:'demo-history-med1',courseId:c.id,classroomId:'demo-room-1',periodId:'demo-period-history',name:c.name,desc:c.desc,demo:true,teacherIds:[],lessons:[],startDay:'2026-06-01',endDay:'2026-06-30',calendarMode:'legacy',moduleAssignments:[]};
 d.periods.push({id:'demo-period-history',name:'2026-2 · DEMO histórico',demo:true});d.modules.push(m);
 for(const [id,grade] of [['DEMO-ENF-21',55],['DEMO-ENF-22',85],['DEMO-ENF-23',90],['DEMO-ENF-24',80],['DEMO-ENF-31',90],['DEMO-ENF-32',80],['DEMO-ENF-33',75],['DEMO-ENF-34',85]])d.enrollments.push({offering:m.id,student:id,at:'2026-06-01T00:00:00Z',result:{grade,minimum:70,status:grade>=70?'Aprobado':'Reprobado'}});
 for(const id of ['DEMO-ENF-22','DEMO-ENF-23','DEMO-ENF-24'])d.enrollments.push({offering:'demo-course-4-offer',student:id,at:'2026-12-01T00:00:00Z'});
 const c2=d.courses.find(x=>x.id==='demo-course-4');
 const history2={...m,id:'demo-history-med2',courseId:c2.id,classroomId:'demo-room-2',name:c2.name,desc:c2.desc};
 d.modules.push(history2);
 for(const [id,grade] of [['DEMO-ENF-31',60],['DEMO-ENF-32',80],['DEMO-ENF-33',75],['DEMO-ENF-34',85]])d.enrollments.push({offering:history2.id,student:id,at:'2026-06-01T00:00:00Z',result:{grade,minimum:70,status:grade>=70?'Aprobado':'Reprobado'}});
 for(const id of ['DEMO-ENF-32','DEMO-ENF-33','DEMO-ENF-34'])d.enrollments.push({offering:'demo-course-7-offer',student:id,at:'2026-12-01T00:00:00Z'});
 return true;
}
