const $=s=>document.querySelector(s);
let googleEnabled=false;
let data,user,requests=[],modules=[],lessons=[],students=[],page='inicio',detail='',lessonChoice='',registering=false,weekOffset=0;
const teacherView=()=>user?.role==='teacher';
const adminView=()=>user?.role==='admin';
const roleName={admin:'Administración',teacher:'Docente',student:'Estudiante'};
const grade=(base,bonus)=>base==null?null:Math.min(100,Math.round((base+bonus)*100)/100);
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=d=>new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const moduleName=id=>e(modules.find(m=>m.id===id)?.name);
const rosterFor=id=>students.filter(s=>!data.rosters||data.rosters[id]?.includes(s.id));
const quizAvailable=q=>q.canStart===true;
const person=id=>students.find(s=>s.id===id)?.name??'';
const btn=(label,target,id='',secondary=false)=>`<button class="btn ${secondary?'secondary':''}" data-page="${target}" data-id="${e(id)}">${label}</button>`;
const panel=(title,content)=>`<section class="panel"><h2>${title}</h2>${content}</section>`;
const empty=message=>`<p class="empty">${message}</p>`;
const select=(name,items,label)=>`<label>${label}<select name="${name}" required>${items.map(([id,text])=>`<option value="${e(id)}">${e(text)}</option>`).join('')}</select></label>`;
const mod=()=>select('module',modules.map(m=>[m.id,m.name]),'Curso');
const instanceSelect=(m,selected='')=>`<label>Módulo asignado<select name="instance"><option value="">General del curso</option>${(m?.moduleAssignments||[]).filter(x=>!x.inactive).map(x=>`<option value="${e(x.id)}" ${x.id===selected?'selected':''}>${e(x.name)}</option>`).join('')}</select></label>`;
const evaluationState=a=>{const m=modules.find(x=>x.id===a.module),i=m?.moduleAssignments?.find(x=>x.id===(a.moduleInstance||m.lessons.find(l=>l.id===a.lesson)?.moduleInstance));return m?.phase==='active'&&(!i||i.phase==='active');};
const student=()=>select('student',students.map(s=>[s.id,`${s.name} · ${s.id}`]),'Estudiante');
const session=()=>select('lesson',lessons.map(l=>[l.id,`${date(l.day)} · ${l.name}`]),'Clase');
const input=(name,label,type='text',attrs='')=>`<label>${label}<input name="${name}" type="${type}" ${attrs} required></label>`;
const area=(name,label,required=true)=>`<label>${label}<textarea name="${name}" maxlength="4000" ${required?'required':''}></textarea></label>`;
const submit=label=>`<div><button class="btn">${label}</button></div>`;
const form=(action,body)=>`<form data-action="${action}">${body}</form>`;
const title=(heading,desc)=>`<header class="title"><h1>${heading}</h1><p>${desc}</p></header>`;
const brand=`<div class="brand"><img src="logo.png" alt="Logo IETDH Medical Duarte"><div>IETDH Medical Duarte<small>Aula de Enfermería</small></div></div>`;
const pulse=`<svg class="heartbeat" viewBox="0 0 430 125" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" d="M0 69h91l16-16 17 16h35l19-43 23 88 27-112 22 67h47l16-15 16 15h101"/><path fill="none" stroke="currentColor" opacity=".25" d="M0 20h430M0 44h430M0 93h430M0 118h430"/></svg>`;
const iconPaths={"inicio": "M3 10l9-7 9 7v10H3z M9 20v-7h6v7", "cursos": "M4 4h7a4 4 0 0 1 4 4v13a4 4 0 0 0-4-4H4z M15 8a4 4 0 0 1 4-4h1v13h-1a4 4 0 0 0-4 4", "calendario": "M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18", "asistencia": "M4 4h16v16H4z M7 12l3 3 7-7", "evaluacion": "M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3 M12 17h.01 M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18", "actividad": "M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5", "examen": "M4 20l4-1L20 7l-4-4L4 15z M13 6l4 4", "proyecto": "M3 7h7l2 2h9v11H3z", "notas": "M4 20h16 M7 16V9 M12 16V4 M17 16v-5", "caritas": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M8 10h.01 M16 10h.01 M8 14q4 5 8 0", "skills": "M12 3l9 9-9 9-9-9z M8 12l3 3 5-6", "perfil": "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M4 21v-2a8 8 0 0 1 16 0v2", "cuentas": "M8 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M2 21v-2a6 6 0 0 1 12 0v2 M17 4a4 4 0 0 1 0 7 M17 14a5 5 0 0 1 5 5v2", "contenido": "M3 5h18v5H3z M3 14h8v7H3z M15 14h6v7h-6z", "banco": "M4 5h16v16H4z M7 3h10 M8 10h8 M8 15h8"};
const glyph=id=>`<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[id]||iconPaths.perfil}"/></svg>`;
const metrics=items=>`<section class="summary-grid" aria-label="Resumen académico">${items.map(([id,label,value,route])=>`<button class="summary-tile" data-page="${route}"><span class="metric-icon">${glyph(id)}</span><span class="metric-label">${label}</span><strong>${value}</strong><span class="metric-link">Ver detalle →</span></button>`).join('')}</section>`;
const navigation=[
  ['inicio','⌂','Inicio'],['cursos','▤','Cursos'],['calendario','▦','Calendario'],['asistencia','✓','Asistencias'],
  ['actividad','▧','Actividades'],['examen','✎','Exámenes'],['proyecto','▱','Proyectos'],
  ['notas','▥','Notas del curso'],['caritas','☺','Puntos de clase'],['skills','◇','Skills'],['perfil','◯','Mi perfil']
];
let managementOpen=false,courseId='',fullData=null;
const phaseNames={active:'En desarrollo',scheduled:'Programado',grace:'Ajuste de notas',closed:'Finalizado',inactive:'Desactivado'};
const coursePages=['cursos','clase','calendario','asistencia','actividad','evaluacion','examen','proyecto','notas','caritas','skills','grupo'];
const visibleNav=()=>adminView()
  ?[['inicio','▤','Solicitudes'+(requests.some(r=>r.status==='pending')?' ('+requests.filter(r=>r.status==='pending').length+')':'')],['cuentas','◉','Estudiantes y docentes'],['gestion','▧','Gestión general'],...(managementOpen?[['catalogo','▤','↳ Cursos'],['salones','▤','↳ Salones'],['asignaciones','▤','↳ Asignaciones'],['contenido','▧','↳ Planificación'],['cancelaciones','▦','↳ Cancelaciones'],['periodos','▦','↳ Periodos'],['matriculas','◉','↳ Matrículas y avance']]:[]),['banco','✎','Banco de evaluaciones'],['perfil','◯','Mi perfil']]
  :courseId?[['inicio','⌂','Menú principal'],['cursos','▤','Resumen del curso'],...navigation.filter(([id])=>!['inicio','cursos','perfil'].includes(id)&&(id!=='skills'||!teacherView())),...(teacherView()?[['grupo','◉','Estudiantes']]:[])]:navigation.filter(([id])=>['inicio','cursos','calendario','perfil'].includes(id)).concat(teacherView()?[]:[['progreso','▤','Progreso académico']]);
const notification=message=>{const n=$('#notice');n.textContent=message;clearTimeout(notification.timer);notification.timer=setTimeout(()=>n.textContent='',4200);};

const readCount=(s,m)=>m.lessons.filter(l=>data.read[`${s}/${l.id}`]).length;
const statusColor={'A tiempo':'green','Llegada tarde':'orange','Inasistencia':'red','Justificada':'blue'};
function attendanceRow(l,s){
  const record=data.attendance.find(r=>r.student===s&&r.lesson===l.id);
  const status=record?record.status:l.cancelled?'Cancelada':'Pendiente';
  return {status,time:record?.time||'—'};
}
function ended(l){
  return new Date()>new Date(`${l.day}T${l.end}:00-05:00`);
}
function table(headers,rows){
  return `<div class="table"><table><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
}
function login(){
  const link=(intent,label)=>`<a class="btn google-link" href="/auth/google?intent=${intent}">${label}</a>`;
  return `<div class="login"><section class="login-side login-visual">${brand}<div><span class="eyebrow">Fundación IETDH Medical Duarte</span><h1>Aula de Enfermería</h1><p>Consulta las clases y sigue el avance académico del programa.</p></div>${pulse}</section>
    <main class="login-form"><h2>Bienvenido al Aula de Enfermería</h2>
      <section class="auth-option"><h3>¿Ya tienes acceso?</h3><p>Ingresa con la cuenta de Google aprobada por administración.</p>${link('login','Iniciar sesión con Google')}</section>
      <section class="auth-option"><h3>¿Aún no tienes acceso?</h3><p>${registering?'Elige el rol que necesitas. Administración revisará tu solicitud.':'Solicita acceso al curso para que administración revise tu cuenta.'}</p>
        ${registering?`<div class="stack">${link('student','Solicitar como estudiante con Google')}${link('teacher','Solicitar como docente con Google')}</div>`:'<button class="btn secondary" id="toggle-registration">Solicitar acceso al curso</button>'}
      </section>
      ${googleEnabled?'':'<p class="auth-status">El acceso con Google aún no está configurado en este servidor.</p>'}
    </main></div>`;
}
function dashboard(){
  if(teacherView())return teacherDashboard();
  const own=data.feedback,rows=lessons.map(l=>attendanceRow(l,user.id));
  const evals=[...data.assignments,...data.quizzes].filter(a=>!a.unpublished);
  const pending=evals.filter(a=>!data.submissions[a.id+'/'+user.id]&&!data.scores[a.id+'/'+user.id]).length;
  const finalGrades=modules.map(m=>grade(data.bases[m.id+'/'+user.id],data.bonuses[m.id+'/'+user.id]?.points||0)).filter(x=>x!==null);
  const avg=finalGrades.length?(finalGrades.reduce((a,b)=>a+b,0)/finalGrades.length).toFixed(1):'—';
  const next=lessons.filter(l=>!ended(l));
  return `<header class="student-greeting"><h1>Hola, ${e(user.name.split(' ')[0])} 👋</h1><div class="row"><div><p>Promedio de módulos calificados</p><strong class="big-score">${avg}</strong></div>${btn('Ver calificaciones','notas','',true)}</div></header>
  ${metrics([['cursos','Módulos',modules.length,'cursos'],['actividad','Evaluaciones sin entregar o calificar',pending,'actividad'],['asistencia','Asistencias a tiempo',rows.filter(r=>r.status==='A tiempo').length,'asistencia'],['notas','Promedio / 100',avg,'notas']])}${upcomingWork()}<div class="home-grid"><div class="stack">${panel('Asistencias',`<div class="attendance-metrics"><strong class="good">✓ ${rows.filter(r=>r.status==='A tiempo').length}</strong><strong class="late">◷ ${rows.filter(r=>r.status==='Llegada tarde').length}</strong><strong class="bad">✕ ${rows.filter(r=>r.status==='Inasistencia').length}</strong></div>${btn('Ver asistencias','asistencia','',true)}`)}${panel('Puntos de clase',`<div class="attendance-metrics"><strong class="good">☺ ${own.filter(r=>r.kind==='happy').length}</strong><strong class="bad">☹ ${own.filter(r=>r.kind==='sad').length}</strong></div>${btn('Ver historial','caritas','',true)}`)}${panel('Mi código',`<strong>${e(user.id)}</strong><p>Muéstralo al docente para registrar tu asistencia.</p>`)}</div><div class="stack">${panel('Evaluaciones pendientes',`<strong class="big-score">${pending}</strong><div class="stack">${btn('Actividades y quices','actividad','',true)}${btn('Exámenes','examen','',true)}${btn('Proyectos','proyecto','',true)}</div>`)}${panel('Progreso académico',`<strong>${modules.reduce((n,m)=>n+readCount(user.id,m),0)} / ${lessons.length} sesiones revisadas</strong><progress value="${modules.reduce((n,m)=>n+readCount(user.id,m),0)}" max="${Math.max(1,lessons.length)}"></progress>${btn('Ver skills','skills','',true)}`)}</div><div class="stack">${panel('Próximas sesiones',next.length?next.slice(0,3).map(classRow).join(''):empty('No hay sesiones próximas.')+btn('Ver calendario','calendario','',true))}${panel('Cursos matriculados',modules.map(m=>`<div class="row listrow"><strong>${e(m.name)}</strong>${btn('Abrir','cursos',m.id,true)}</div>`).join('')||empty('No hay módulos.'))}</div></div>`;
}
function upcomingWork(){
  const now=new Date();
  const upcoming=data.assignments.filter(a=>!a.unpublished&&a.deadline&&!data.submissions[scoreKey(a.id,user.id)]&&!data.scores[scoreKey(a.id,user.id)]&&new Date(a.deadline+'-05:00')>=now).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  return panel('Próximas entregas',upcoming.length?upcoming.slice(0,5).map(a=>`<div class="row listrow"><div><strong>${e(a.title)}</strong><p>${moduleName(a.module)} · ${e(a.deadline.replace('T',' '))} (Colombia)</p></div>${btn('Abrir',a.type==='Proyecto'?'proyecto':a.type==='Examen'?'examen':'actividad',a.id,true)}</div>`).join(''):empty('No tienes entregas próximas con fecha límite registrada.'));
}
function classRow(l){
  return `<div class="row listrow"><div><strong>${e(l.name)}</strong><p>${date(l.day)} · ${l.start} a ${l.end}${l.cancelled?' · Cancelada':''}</p></div>${btn('Ver clase','clase',l.id,true)}</div>`;
}
function courses(){
  const m=modules.find(item=>item.id===detail);
  if(m){
    const groups=m.moduleAssignments||[],grouped=new Set(groups.map(x=>x.id));
    const legacy=lessons.filter(l=>!grouped.has(l.moduleInstance));
    return `<header class="course-hero"><div><span class="eyebrow">Programa de enfermería</span><h1>${e(m.name)}</h1><p>${e(m.desc)}</p><p>${e(m.classroomName||'')} · ${m.lessons.length} sesiones</p></div><span class="pill blue">${e(phaseNames[m.phase]||'En desarrollo')}</span></header>`+
      `<div class="course-shortcuts">${[['actividad','Actividades y quices'],['examen','Exámenes'],['proyecto','Proyectos'],['notas','Calificaciones'],['asistencia','Asistencias']].map(([p,label])=>btn(label,p,'',true)).join('')}</div>`+
      groups.map(g=>panel(e(g.name),lessons.filter(l=>l.moduleInstance===g.id).map(classRow).join('')||empty('No hay sesiones programadas.'))).join('')+
      (legacy.length||!groups.length?panel('Sesiones del curso',legacy.map(classRow).join('')||empty('No hay sesiones programadas.')):'');
  }
  const card=m=>{const k=scoreKey(m.id,user.id),n=readCount(user.id,m),total=m.lessons.length,score=grade(data.bases[k],data.bonuses[k]?.points||0);return `<article class="course-tile" data-course-search="${e((m.name+' '+(m.classroomName||'')).toLowerCase())}"><div class="course-tile-top"><span class="course-symbol">${glyph('cursos')}</span><span class="pill ${m.phase==='closed'?'green':'blue'}">${e(phaseNames[m.phase]||'En desarrollo')}</span></div><h2>${e(m.name)}</h2><p>${e(m.classroomName||'')} · ${total} sesiones</p><p>${e(m.desc)}</p>${teacherView()?'':m.phase==='closed'?'<strong>Nota definitiva: '+(score??'Pendiente')+'</strong>':`<div class="course-progress"><span>Progreso de lectura</span><strong>${total?Math.round(n/total*100):0}%</strong><progress value="${n}" max="${Math.max(1,total)}"></progress></div>`}<div>${btn('Abrir curso','cursos',m.id)}</div></article>`;};
  const section=(label,items)=>items.length?`<section class="course-section"><h2>${label}</h2><div class="course-grid">${items.map(card).join('')}</div></section>`:'';
  return title(teacherView()?'Cursos asignados':'Mis cursos','Selecciona un curso para consultar sus actividades, notas y sesiones.')+`<label class="course-search">Buscar curso<input id="course-search" type="search" placeholder="Nombre del curso o salón"></label>`+
    section('Cursos en desarrollo',modules.filter(m=>!['closed','inactive','scheduled'].includes(m.phase)))+section('Próximos cursos',modules.filter(m=>m.phase==='scheduled'))+section('Historial de cursos',modules.filter(m=>['closed','inactive'].includes(m.phase)))+(!modules.length?empty('Todavía no tienes cursos asignados.'):'');
}
function lessonView(){
  if(teacherView())return teacherLesson();
  const l=lessons.find(x=>x.id===detail);
  if(!l)return courses();
  if(l.cancelled)return btn('Volver al curso','cursos',l.module,true)+title(e(l.name),'Sesión cancelada. El historial se conserva.');
  return `<div>${btn('Volver al módulo','cursos',l.module,true)}</div>`+title(e(l.name),`${moduleName(l.module)} · ${date(l.day)} · ${l.start} a ${l.end}`)+l.topics.map(t=>panel(e(t.name),`<p>${e(t.text)}</p>`)).join('')+
    (teacherView()?`<div>${btn('Tomar asistencia','asistencia',l.id)}</div>`:data.read[user.id+'/'+l.id]?'<div><span class="pill green">Clase revisada</span></div>':`<div>${form('read',submit('Marcar clase como revisada'))}</div>`);
}
function attendance(){
  const l=lessons.find(x=>x.id===lessonChoice)||lessons[0];
  const badge=status=>`<span class="pill ${statusColor[status]||''}">${status}</span>`;
  const legend=`<div class="row">${badge('A tiempo')} ${badge('Llegada tarde')} ${badge('Inasistencia')}</div>`;
  if(!teacherView())return title('Mis asistencias',`Tu código de estudiante es ${user.id}.`)+panel('Historial',table(['Clase','Fecha','Hora registrada','Estado'],lessons.map(x=>{const r=attendanceRow(x,user.id);return [e(x.name),date(x.day),r.time,badge(r.status)];})));
  if(!l)return title('Asistencias','Todavía no hay sesiones programadas.');
  return title('Asistencias','Registra la llegada de cada estudiante con su código.')+
    panel('Seleccionar clase',`<div class="stack">${session()}<p>Horario de ${l.start} a ${l.end} · Los primeros 15 minutos se consideran a tiempo.</p>${legend}</div>`.replace('name="lesson"','id="attendance-lesson" name="lesson"'))+
    panel('Registrar llegada',l.cancelled?empty('Sesión cancelada.'):data.closed?.includes(l.id)?empty('Asistencia cerrada.'):form('attendance',`<div class="grid">${input('code','Código del estudiante','text','placeholder="ENF-…" maxlength="40"')}<p>Se registra automáticamente la hora oficial de Colombia. Las correcciones posteriores requieren justificación.</p></div>`+submit('Guardar asistencia')))+
    (!l.cancelled&&ended(l)&&!data.closed?.includes(l.id)?panel('Finalizar sesión',form('attendance-close',hidden('lesson',l.id)+submit('Cerrar asistencia y guardar inasistencias'))):'')+
    panel('Registro del grupo',table(['Estudiante','Código','Hora','Estado'],rosterFor(l.module).map(s=>{const r=attendanceRow(l,s.id);return [e(s.name),e(s.id),e(r.time),badge(r.status)];})))+(!l.cancelled&&ended(l)?panel('Corregir asistencia',`<details><summary>Registrar corrección justificada</summary>${form('attendance-correct',hidden('lesson',l.id)+select('student',rosterFor(l.module).map(s=>[s.id,s.name]),'Estudiante')+select('status',['A tiempo','Llegada tarde','Inasistencia','Justificada'].map(x=>[x,x]),'Nuevo estado')+area('reason','Motivo de la corrección')+submit('Guardar corrección'))}</details>`):'');
}


function feedback(){
  const rows=data.feedback.filter(f=>teacherView()||f.student===user.id).slice().reverse();
  return title('Puntos de clase','Consulta los reconocimientos y las observaciones de cada clase.')+
    (teacherView()?panel('Asignar carita',form('feedback',`<div class="grid">${student()}${session()}${select('kind',[['happy','☺ Feliz'],['sad','☹ Triste']],'Tipo')}</div><label>Motivo<select name="reason" id="reasons" required></select></label>${area('note','Detalle de la observación',false)}${submit('Guardar carita')}`)):'')+
    panel('Historial',rows.length?rows.map(f=>`<div class="listrow"><span class="pill ${f.kind==='happy'?'green':'red'}">${f.kind==='happy'?'☺ Feliz':'☹ Triste'}</span> <strong>${e(f.reason)}</strong><p>${teacherView()?e(person(f.student))+' · ':''}${e(lessons.find(l=>l.id===f.lesson)?.name)}</p>${f.note?`<p>${e(f.note)}</p>`:''}</div>`).join(''):empty('Todavía no hay observaciones.'));
}
const reasons={happy:['Participación en clase','Realización de una actividad','Trabajo en equipo','Puntualidad','Otro'],sad:['Mal comportamiento','Falta de respeto','Uso de distractores','Otro']};
const scoreKey=(id,s)=>`${id}/${s}`;
const publicationBadge=a=>`<span class="pill ${a.unpublished?'orange':'green'}">${a.unpublished?'Despublicado':'Publicado'}</span>`;
function publicationControls(a,isQuiz=false){
  if(!teacherView())return '';
  const history=a.hasStarted||[data.scores,data.submissions].some(map=>Object.keys(map).some(k=>k.startsWith(a.id+'/')));
  const id=hidden('id',a.id);
  return panel('Gestionar publicación',`<details><summary>Opciones de publicación y edición</summary><div class="stack">${publicationBadge(a)}<p>${a.unpublished?'No admite nuevas respuestas. Los registros existentes se conservan.':'Disponible para los estudiantes.'}</p>${form(a.unpublished?'evaluation-republish':'evaluation-unpublish',id+submit(a.unpublished?'Volver a publicar':'Despublicar'))}${form('evaluation-deadline',id+input('deadline','Nuevo plazo (hora Colombia)','datetime-local')+submit('Actualizar plazo'))}${history?empty('Tiene historial académico: no se puede editar ni eliminar.'): `<details><summary>Editar ${isQuiz?'título del quiz':'evaluación'}</summary>${form('evaluation-edit',id+input('title','Título','text',`maxlength="100" value="${e(a.title)}"`)+(isQuiz?'':`<label>Descripción<textarea name="description" maxlength="4000" required>${e(a.description)}</textarea></label>`)+submit('Guardar cambios'))}</details>${form('evaluation-delete',id+'<div><button class="btn secondary">Eliminar evaluación</button></div>')}`}</div></details>`);
}
function evalView(type){
  const items=data.assignments.filter(a=>a.type===type);
  const a=items.find(x=>x.id===detail);
  const route=type==='Actividad'?'actividad':type==='Proyecto'?'proyecto':'examen';
  if(a){
    return `<div>${btn('Volver al listado',route,'',true)}</div>`+title(e(a.title),moduleName(a.module))+
      publicationControls(a)+panel('Instrucciones',`<div class="row"><span class="pill blue">${e(a.difficulty||a.type)}</span>${a.deadline?`<small>Entrega hasta: ${e(a.deadline.replace('T',' '))} (Colombia)</small>`:''}</div><p class="preserve">${e(a.description)}</p>`)+
      (teacherView()?panel('Entregas y calificación',rosterFor(a.module).map(s=>{
        const k=scoreKey(a.id,s.id),delivery=data.submissions[k],score=data.scores[k];
        return `<details class="answer-card"><summary>${e(s.name)} · ${score?score.value+' / 100':delivery?'Entregada':'Pendiente'}</summary><section class="stack">${delivery?`<p>${e(delivery.text)}</p><small>Entregado el ${e(delivery.date)}</small>`:empty('Sin entrega registrada.')}${form('score',`<input type="hidden" name="student" value="${s.id}">${input('score','Nota sobre 100','number',`min="0" max="100" step="0.01" value="${score?.value??''}"`)}${area('comment','Comentario del docente',false)}${score?.comment?`<p>Comentario actual: ${e(score.comment)}</p>`:''}${submit('Guardar nota')}`)}</section></details>`;
      }).join('')):(()=>{
        const k=scoreKey(a.id,user.id),delivery=data.submissions[k],score=data.scores[k];
        return panel('Mi entrega',delivery?`<p>${e(delivery.text)}</p><small>Entregado el ${e(delivery.date)}</small>`:score?empty('Calificada por el docente.'):a.unpublished?empty('Esta evaluación está despublicada.'):!evaluationState(a)||a.deadline&&new Date(a.deadline+'-05:00')<new Date()?empty('La evaluación está cerrada para nuevas entregas.'):form('deliver',area('text','Escribe tu respuesta o pega el enlace a tu evidencia')+submit('Enviar entrega')))+(score?panel('Calificación',`<span class="pill green">${score.value} / 100</span>${score.comment?`<p>${e(score.comment)}</p>`:''}`):'');
      })());
  }
  return title(type==='Actividad'?'Actividades':type==='Proyecto'?'Proyectos':'Exámenes',teacherView()?'Selecciona una evaluación y registra las calificaciones.':'Revisa las evaluaciones asignadas y el estado de tus entregas.')+(type==='Actividad'?`<nav class="detail-tabs" aria-label="Tipos de actividades">${btn('Actividades','actividad')}${btn('Quices','evaluacion','',true)}</nav>`:'')+
    (teacherView()&&type==='Actividad'?panel('Nueva actividad',`<details><summary>Crear actividad</summary>${form('assign',`<input type="hidden" name="type" value="${type}"><div class="grid">${mod()}${instanceSelect(modules[0])}${input('title','Título','text','maxlength="100"')}<label>Fecha límite (opcional, Colombia)<input type="datetime-local" name="deadline"></label></div>${area('description','Descripción e instrucciones')}${submit('Publicar')}`)}</details>`):'')+
    (teacherView()&&type!=='Actividad'?launchBank(type):'')+
    panel(teacherView()?'Evaluaciones':'Evaluaciones disponibles e historial',items.length?'<div class="evaluation-grid">'+items.map(a=>{const k=scoreKey(a.id,user.id);const score=data.scores[k];return `<article class="evaluation-card"><div><strong>${e(a.title)}</strong> ${a.unpublished||teacherView()?publicationBadge(a):''}<p>${moduleName(a.module)}${a.difficulty?' · '+e(a.difficulty):''}${teacherView()?'':score?' · '+score.value+'/100':data.submissions[k]?' · Entregada':' · Pendiente'}</p></div>${!teacherView()&&score?`<strong class="quiz-score">${score.value} / 100</strong>`:''}${a.deadline?`<small>Entrega hasta ${e(a.deadline.replace('T',' '))} (Colombia)</small>`:''}${btn('Abrir',route,a.id,true)}</article>`;}).join('')+'</div>':empty('Todavía no hay evaluaciones de este tipo.'));
}
function quiz(){
  const q=data.quizzes.find(x=>x.id===detail);
  if(q){
    const score=data.scores[scoreKey(q.id,user.id)];
    return `<div>${btn('← Volver a quices','evaluacion','',true)}</div>`+title(e(q.title),moduleName(q.module))+
      publicationControls(q,true)+(teacherView()?panel('Reapertura individual',`<details><summary>Habilitar para un estudiante</summary>${form('quiz-reopen',hidden('id',q.id)+select('student',rosterFor(q.module).filter(s=>!data.scores[scoreKey(q.id,s.id)]).map(s=>[s.id,s.name]),'Estudiante')+input('deadline','Nuevo plazo para iniciar','datetime-local')+submit('Habilitar quiz'))}</details>`):'')+(teacherView()?panel('Resultados del grupo',table(['Estudiante','Nota sobre 100'],rosterFor(q.module).map(s=>[e(s.name),data.scores[scoreKey(q.id,s.id)]?.value??'Pendiente'])))
      :score?panel('Resultado',`<div class="quiz-result"><strong class="grade-total">${score.value} / 100</strong><p>${score.correct} de ${q.questions.length} respuestas correctas.</p>${score.submittedAt?`<small>Resuelto: ${e(new Date(score.submittedAt).toLocaleString('es-CO',{timeZone:'America/Bogota'}))}</small>`:''}</div>${q.review?`<div class="quiz-strip" aria-label="Resultado por pregunta">${q.review.map((r,i)=>`<span class="${r.correct?'correct':'incorrect'}" title="Pregunta ${i+1}: ${r.correct?'Correcta':'Incorrecta'}">${i+1}</span>`).join('')}</div>`:''}`)+(Array.isArray(score.answers)?panel('Mis respuestas',q.questions.map((item,i)=>`<article class="answer-card"><div class="row"><strong>${i+1}. ${e(item.text)}</strong>${q.review?.[i]?`<span class="pill ${q.review[i].correct?'green':'red'}">${q.review[i].correct?'Correcta':'Incorrecta'}</span>`:''}</div><p>Tu respuesta: ${e(item.options[score.answers[i]])}</p></article>`).join('')):'')
      :!q.started?panel('Disponibilidad',`<p>${q.startDeadline?'Tienes hasta '+e(q.startDeadline.replace('T',' '))+' (Colombia) para iniciar el quiz.':'Sin fecha límite registrada.'}</p>`+(quizAvailable(q)?form('quiz-start',hidden('id',q.id)+submit('Iniciar quiz')):empty('El quiz está cerrado.'))):!q.canResume?empty('El quiz ya no admite respuestas.'):panel('Preguntas',form('quiz-answer',q.questions.map((item,i)=>`<fieldset><legend>${i+1}. ${e(item.text)}</legend><div class="stack">${item.options.map((option,j)=>`<label class="option"><input type="radio" name="answer-${i}" value="${j}" required>${e(option)}</label>`).join('')}</div></fieldset>`).join('')+submit('Enviar respuestas'))));
  }
  return title('Quices',teacherView()?'Elige una sesión y sus temas para publicar preguntas.':'Responde los quices publicados y consulta tus resultados.')+`<nav class="detail-tabs" aria-label="Tipos de actividades">${btn('Actividades','actividad','',true)}${btn('Quices','evaluacion')}</nav>`+
    (teacherView()?panel('Nuevo quiz',`<details><summary>Crear quiz</summary>${form('quiz-create',input('title','Título','text','maxlength="100"')+mod()+`<div id="topic-options" class="stack"></div>${input('deadline','Fecha y hora límite para iniciar (Colombia)','datetime-local')+input('count','Cantidad de preguntas','number','min="1" step="1"')}<p id="question-limit"></p>${submit('Publicar quiz')}`)}</details>`):'')+
    panel(teacherView()?'Quices':'Quices disponibles e historial',data.quizzes.length?'<div class="evaluation-grid">'+data.quizzes.map(q=>`<article class="evaluation-card"><div><strong>${e(q.title)}</strong> ${q.unpublished||teacherView()?publicationBadge(q):''}<p>${moduleName(q.module)} · ${(q.questionCount??q.questions.length)} preguntas${!teacherView()&&data.scores[scoreKey(q.id,user.id)]?' · Resuelto':''}</p></div>${!teacherView()&&data.scores[scoreKey(q.id,user.id)]?`<strong class="quiz-score">${data.scores[scoreKey(q.id,user.id)].value} / 100</strong>`:''}${!teacherView()&&q.startDeadline?`<small>Tienes hasta ${e(q.startDeadline.replace('T',' '))} (Colombia) para iniciar el quiz.</small>`:''}${teacherView()||q.canResume||quizAvailable(q)||data.scores[scoreKey(q.id,user.id)]?btn(teacherView()?'Gestionar quiz':data.scores[scoreKey(q.id,user.id)]?'Ver resultado':q.canResume?'Continuar':'Abrir quiz','evaluacion',q.id,true):'<span class="pill red">Cerrado</span>'}</article>`).join('')+'</div>':empty('Todavía no hay quices publicados.'));
}
function grades(){
  if(!teacherView()&&courseId&&modules[0]){
    const m=modules[0],k=scoreKey(m.id,user.id),bonus=data.bonuses[k]?.points||0,weights=m.weights||{activities:20,exams:40,projects:40};
    const all=[...data.assignments,...data.quizzes.map(q=>({...q,type:'Quiz'}))];
    const sections=[['Actividades y quices',weights.activities,['Actividad','Quiz']],['Exámenes',weights.exams,['Examen']],['Proyectos',weights.projects,['Proyecto']]];
    const round=n=>Math.round(n*100)/100;
    let accumulated=0;
    const blocks=sections.map(([name,weight,types])=>{
      const items=all.filter(a=>types.includes(a.type)),share=items.length?weight/items.length:0;
      const total=items.reduce((n,a)=>n+(data.scores[scoreKey(a.id,user.id)]?.value??0)*share/100,0);accumulated+=total;
      return panel(name+' · '+weight+'%',`<p class="grade-total">Acumulado: ${round(total)} / ${weight}</p>`+(items.length?table(['Evaluación','Peso','Nota','Aporte'],items.map(a=>{const n=data.scores[scoreKey(a.id,user.id)]?.value;return [e(a.title),round(share)+'%',n??'Pendiente',n==null?'—':round(n*share/100)];})):empty('No hay evaluaciones publicadas.')));
    });
    return title('Notas del curso','Consulta el aporte de cada categoría y tu nota definitiva.')+panel('Resumen',`<div class="grade-total">Nota acumulada: ${round(Math.min(100,accumulated+bonus))} / 100</div><p>Nota definitiva: ${grade(data.bases[k],bonus)??'Pendiente'} · Puntos adicionales: ${bonus} / 10</p>`)+blocks.join('')+(m.moduleAssignments?.length?panel('Notas por módulo',table(['Módulo','Nota calculada'],m.moduleAssignments.map(i=>[e(i.name),data.moduleGrades?.[scoreKey(i.id,user.id)]?.base??'Pendiente']))):'')+panel('Puntos adicionales',(data.bonuses[k]?.entries||(data.bonuses[k]?[data.bonuses[k]]:[])).map(b=>`<p>+${b.points} · ${e(b.reason)}</p>`).join('')||empty('Sin registros adicionales.'));
  }
  const ids=teacherView()?students:[user];
  const evaluations=[...data.assignments,...data.quizzes.map(q=>({...q,type:'Quiz'}))];
  const rows=ids.flatMap(s=>modules.map(m=>{
    const k=scoreKey(m.id,s.id),base=data.bases[k],bonus=data.bonuses[k]?.points??0;
    return [...(teacherView()?[e(s.name)]:[]),e(m.name),base??'Pendiente',bonus,grade(base,bonus)??'Pendiente'];
  }));
  return title('Notas del curso','Consulta la nota calculada automáticamente y los puntos adicionales por módulo.')+
    (teacherView()?panel('Puntos adicionales acumulables',form('bonus',`<div class="grid">${student()}${mod()}${input('points','Puntos adicionales (máximo acumulado 10)','number','min="0.01" max="10" step="0.01"')}</div>${area('reason','Motivo')}${submit('Guardar puntos')}`)):'')+
    (!teacherView()?panel('Rendimiento por módulo',modules.map(m=>{const k=scoreKey(m.id,user.id),v=grade(data.bases[k],data.bonuses[k]?.points??0);return `<div class="grade-item"><div class="row"><strong>${e(m.name)}</strong><span>${v===null?'Pendiente':v+' / 100'}</span></div>${v===null?'':`<progress aria-label="Nota de ${e(m.name)}" value="${v}" max="100"></progress>`}</div>`;}).join('')||empty('No hay módulos.')):'')+panel('Resumen por módulo',table([...(teacherView()?['Estudiante']:[]),'Módulo','Nota base','Puntos adicionales','Nota final'],rows))+
    panel('Historial de puntos adicionales',Object.entries(data.bonuses).filter(([k])=>teacherView()||k.endsWith('/'+user.id)).map(([k,b])=>{const [m,s]=k.split('/');return `<div class="listrow"><strong>${moduleName(m)}${teacherView()?' · '+e(person(s)):''} · +${b.points}</strong><p>${e(b.entries?.map(x=>`${x.points}: ${x.reason}`).join(' · ')||b.reason)}</p></div>`;}).join('')||empty('No hay puntos adicionales registrados.'))+
    panel('Detalle por evaluación',table([...(teacherView()?['Estudiante']:[]),'Evaluación','Tipo','Nota sobre 100'],evaluations.flatMap(a=>ids.map(s=>[...(teacherView()?[e(s.name)]:[]),e(a.title),a.type,data.scores[scoreKey(a.id,s.id)]?.value??'Pendiente']))));
}
function skills(){
  return title('Skills de enfermería','El progreso se calcula con las clases que marcas como revisadas.')+
    panel('Mis competencias',`<label>Buscar competencia<input id="skill-search" type="search" placeholder="Ej. bioseguridad"></label><div id="skill-list">${modules.map(m=>{
      const n=readCount(user.id,m),percent=m.lessons.length?Math.round(n/m.lessons.length*100):0;
      return `<article class="listrow stack" data-skill="${e(m.name.toLowerCase())}"><div class="row"><strong>${e(m.name)}</strong>${btn('Ver módulo','cursos',m.id,true)}</div><label>${percent}% · ${n} de ${m.lessons.length} clases revisadas<progress value="${n}" max="${Math.max(1,m.lessons.length)}"></progress></label></article>`;
    }).join('')}<p id="skill-empty" hidden>No se encontraron competencias.</p></div>`);
}
function render(){
  if(!user){$('#app').innerHTML=login();return;}
  const content={inicio:adminView()?adminDashboard:dashboard,contenido:adminContent,gestion:managementHome,cancelaciones:calendarCancelView,periodos:periodCatalog,matriculas:enrollmentView,progreso:studentProgressView,catalogo:courseCatalog,salones:classroomCatalog,asignaciones:offeringCatalog,cuentas:adminAccounts,banco:adminBank,grupo:groupView,cursos:courses,clase:lessonView,calendario:()=>title('Calendario de clases','Horarios de clase en Colombia.')+weeklyCalendar(),asistencia:attendance,caritas:feedback,evaluacion:quiz,actividad:()=>evalView('Actividad'),examen:()=>evalView('Examen'),proyecto:()=>evalView('Proyecto'),notas:grades,skills,perfil:()=>title('Mi perfil','Datos de tu cuenta del curso.')+panel(e(user.name),`<p>${e(user.email)}</p><p>${roleName[user.role]+(user.role==='student'?' · '+e(user.id):'')}</p>`)};
  const active=page==='clase'?'cursos':page==='evaluacion'?'actividad':page;
  $('#app').innerHTML=`<div class="shell ${teacherView()?'teacher-shell':adminView()?'admin-shell':'student-shell'}"><a class="skip-link" href="#main">Ir al contenido</a><aside class="sidebar"><div class="sidebar-head">${brand}<button type="button" class="menu-toggle" id="menu-toggle" aria-expanded="false" aria-controls="main-nav">☰ Menú</button></div><div class="nav-heading">Espacio académico</div><nav id="main-nav" aria-label="Navegación principal">${visibleNav().map(([id,icon,label])=>`<button class="nav ${id===active?'active':''}" ${id===active?'aria-current="page"':''} data-page="${id}" ${id==='cursos'&&courseId?`data-id="${e(courseId)}"`:''}><span aria-hidden="true">${glyph(id)}</span>${label}</button>`).join('')}</nav><footer><small>Fundación IETDH Medical Duarte</small></footer></aside><div><header class="top"><strong class="portal-name">${teacherView()?'Portal Docentes':adminView()?'Portal Administración':'Portal Estudiantes'}</strong><button class="btn secondary" id="refresh-state" title="Actualizar información">↻ Actualizar</button><div class="profile"><span class="avatar" aria-hidden="true">${e(user.name.split(/\s+/).slice(0,2).map(n=>n[0]).join(''))}</span><div><strong>${e(user.name)}</strong><small>${roleName[user.role]+(user.role==='student'?' · '+e(user.id):'')}</small></div></div><button class="btn secondary" id="logout">Cerrar sesión</button></header><main id="main" tabindex="-1">${courseId&&!adminView()?`<div class="course-context"><div>${btn('← Todos los cursos','cursos','',true)}<strong>${moduleName(courseId)}</strong><span class="pill blue">${e(phaseNames[modules[0]?.phase]||'En desarrollo')}</span></div></div>`:''}${(content[page]||dashboard)()}</main></div></div>`;
  if($('#attendance-lesson'))$('#attendance-lesson').value=lessonChoice;
  if($('#reasons'))updateReasons();
  if($('#topic-options'))updateTopics();
  addTableFilters();
}
function addTableFilters(){
  document.querySelectorAll('#main .table').forEach(wrapper=>{
    const rows=[...wrapper.querySelectorAll('tbody tr')];
    if(rows.length<5)return;
    const tools=document.createElement('div');tools.className='table-tools';
    tools.innerHTML='<label>Buscar en esta tabla<input type="search" placeholder="Escribe para filtrar…"></label><small aria-live="polite"></small>';
    wrapper.before(tools);
    const search=tools.querySelector('input'),count=tools.querySelector('small');
    const normalize=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const filter=()=>{const term=normalize(search.value.trim());let visible=0;rows.forEach(row=>{row.hidden=!normalize(row.textContent).includes(term);if(!row.hidden)visible++;});count.textContent=`${visible} de ${rows.length} registros`;};
    search.addEventListener('input',filter);filter();
  });
}
function updateReasons(){
  const f=$('[data-action=feedback]');
  $('#reasons').innerHTML=reasons[f.elements.kind.value].map(r=>`<option>${r}</option>`).join('');
}
function updateTopics(){
  const f=$('[data-action=quiz-create]');
  const m=modules.find(m=>m.id===f.elements.module.value);
  $('#topic-options').innerHTML=(m?.lessons||[]).map(l=>`<fieldset><legend>${date(l.day)} · ${e(l.name)}</legend>${l.topics.map((t,i)=>`<label class="option"><input type="checkbox" name="topic" value="${l.id}/${i}">${e(t.name)} (${t.q.length})</label>`).join('')}</fieldset>`).join('');
  f.elements.count.value='';
  updateLimit();
}
function bank(f){
  return new FormData(f).getAll('topic').flatMap(value=>{
    const [id,index]=value.split('/');
    return lessons.find(l=>l.id===id&&l.module===f.elements.module.value)?.topics[index]?.q||[];
  });
}
function updateLimit(){
  const f=$('[data-action=quiz-create]'),limit=bank(f).length;
  f.elements.count.max=limit;
  f.elements.count.disabled=!limit;
  f.querySelector('button').disabled=!limit;
  $('#question-limit').textContent=limit?`Máximo disponible: ${limit} preguntas.`:'Selecciona uno o más temas de una sola sesión.';
}



function weekDays(){
  const monday=new Date(today()+'T12:00:00Z');
  monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7)+weekOffset*7);
  return Array.from({length:7},(_,i)=>{
    const day=new Date(monday);
    day.setUTCDate(day.getUTCDate()+i);
    return day.toISOString().slice(0,10);
  });
}
function weeklyCalendar(){
  const days=weekDays(),weekLessons=lessons.filter(l=>days.includes(l.day));
  const first=Math.min(7,...weekLessons.map(l=>Number(l.start.slice(0,2)))),last=Math.max(20,...weekLessons.map(l=>Number(l.end.slice(0,2))));
  const hours=Array.from({length:last-first+1},(_,i)=>String(first+i).padStart(2,'0'));
  return `<section class="panel agenda"><div class="row"><h2>Horario semanal</h2><div class="row"><button class="btn secondary" aria-label="Semana anterior" data-week="-1">‹</button><button class="btn secondary" data-week="0">Hoy</button><button class="btn secondary" aria-label="Semana siguiente" data-week="1">›</button></div></div><p>${date(days[0])} al ${date(days[6])} · Hora de Colombia</p><div class="mobile-agenda">${days.map(d=>`<section class="agenda-day ${d===today()?'current':''}"><h3>${date(d)}${d===today()?' · Hoy':''}</h3>${weekLessons.filter(l=>l.day===d).map(classRow).join('')||empty('Sin clases programadas.')}</section>`).join('')}</div><div class="calendar-scroll"><table class="calendar-grid"><thead><tr><th>Hora</th>${days.map(d=>`<th class="${d===today()?'calendar-today':''}">${new Intl.DateTimeFormat('es-CO',{weekday:'short',day:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'))}</th>`).join('')}</tr></thead><tbody>${hours.map(h=>`<tr><th>${h}:00</th>${days.map(d=>`<td>${weekLessons.filter(l=>l.day===d&&l.start.slice(0,2)===h).map(l=>`<button class="slot" data-page="clase" data-id="${e(l.id)}"><small>${l.start}–${l.end}</small><strong>${e(l.name)}</strong></button>`).join('')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}
function teacherDashboard(){
  return `<section class="teacher-heading"><span class="eyebrow">Programa de Enfermería</span><h1>Portal docente</h1><p>Consulta el horario y abre una sesión para gestionar tu grupo.</p></section>
    ${metrics([['cursos','Módulos asignados',modules.length,'cursos'],['cuentas','Estudiantes',students.length,'grupo'],['calendario','Clases esta semana',lessons.filter(l=>weekDays().includes(l.day)).length,'calendario'],['actividad','Evaluaciones publicadas',[...data.assignments,...data.quizzes].filter(a=>!a.unpublished).length,'actividad']])}<div class="teacher-home">${weeklyCalendar()}${panel('Cursos asignados',moduleCards())}</div>`;
}
function moduleCards(){
  return modules.map(m=>{
    const dates=m.lessons.map(l=>l.day).sort();
    return `<article class="module-row"><span class="module-mark">${m.icon}</span><div><h3>${e(m.name)}</h3><p>${e(m.desc)}</p></div><div class="module-info"><span>${m.lessons.length} sesiones</span>${dates.length?`<small>${date(dates[0])} – ${date(dates.at(-1))}</small>`:''}</div>${btn('Abrir módulo','cursos',m.id,true)}</article>`;
  }).join('')||empty('Todavía no hay módulos publicados.');
}
function teacherCourses(){
  const m=modules.find(x=>x.id===detail);
  return m?`<div>${btn('Módulos del curso','cursos','',true)}</div>`+title(e(m.name),e(m.desc))+panel('Sesiones programadas',lessons.filter(l=>l.module===m.id).map(classRow).join('')||empty('Todavía no hay sesiones.'))
    :title('Módulos del curso','Abre un módulo para consultar sus sesiones y materiales.')+panel('Enfermería',moduleCards());
}
function teacherLesson(){
  const l=lessons.find(x=>x.id===detail);
  if(!l)return teacherCourses();
  if(l.cancelled)return btn('Volver al curso','cursos',l.module,true)+title(e(l.name),'Sesión cancelada. El historial se conserva.');
  const rows=rosterFor(l.module).map(s=>{
    const record=attendanceRow(l,s.id);
    const points=data.feedback.filter(r=>r.lesson===l.id&&r.student===s.id);
    return [e(s.name),e(s.id),`<span class="pill ${statusColor[record.status]||''}">${record.status}</span>`,record.time,
      `<span class="pill green">☺ ${points.filter(p=>p.kind==='happy').length}</span> <span class="pill red">☹ ${points.filter(p=>p.kind==='sad').length}</span>`,
      `<button class="btn secondary" data-feedback="${e(s.id)}">Asignar carita</button>`];
  });
  return `<div>${btn('Volver al módulo','cursos',l.module,true)}</div>`+
  title(e(l.name),`${moduleName(l.module)} · ${date(l.day)} · ${l.start} a ${l.end}`)+
  `<div class="row">${btn('Tomar asistencia','asistencia',l.id)}<button class="btn secondary" id="open-material">Ver contenido</button></div>`+
  panel('Contenido y actividades de clase',`<details><summary>Organizar esta clase</summary>${form('teacher-session-save',hidden('lesson',l.id)+filled('name','Título de la clase',l.name,'text','maxlength="100"')+'<div id="topics-editor" class="stack">'+l.topics.map(t=>topicRow({...t,q:(t.q||[]).filter(Boolean)})).join('')+'</div><button type="button" class="btn secondary" data-editor="topic-add">Añadir contenido o preguntas</button>'+submit('Guardar contenido'))}</details>`)+panel('Estudiantes de la sesión',rows.length?`<label>Buscar estudiante<input id="roster-search" type="search" placeholder="Nombre o código"></label><div id="roster">${table(['Estudiante','Código','Asistencia','Hora','Puntos de clase','Acción'],rows)}</div>`:empty('Todavía no hay estudiantes aprobados.'))+
  `<section id="session-material" class="stack" hidden>${l.topics.map(t=>panel(e(t.name),`<p class="preserve">${e(t.text)}</p>`)).join('')}</section>`+
  `<dialog class="drawer" id="feedback-dialog"><div class="row"><h2>Asignar carita</h2><button class="btn secondary" id="close-feedback">Cerrar</button></div><p id="feedback-person"></p>${feedbackForm(`<input type="hidden" name="student"><input type="hidden" name="lesson" value="${e(l.id)}">`)}</dialog>`;
}
function feedbackForm(fields){
  return form('feedback',fields+select('kind',[['happy','☺ Feliz'],['sad','☹ Triste']],'Tipo')+
    '<label>Motivo<select name="reason" id="reasons" required></select></label>'+area('note','Detalle de la observación',false)+submit('Guardar carita'));
}
function groupView(){
  return title('Estudiantes del curso','Listado de estudiantes con acceso aprobado.')+panel('Grupo de Enfermería',
    students.length?`<label>Buscar estudiante<input id="roster-search" type="search" placeholder="Nombre o código"></label><div id="roster">${table(['Estudiante','Código'],students.map(s=>[e(s.name),e(s.id)]))}</div>`:empty('Todavía no hay estudiantes aprobados.'));
}
const statusName={pending:'Pendiente',approved:'Aprobada',rejected:'Rechazada'};
function adminDashboard(){
  const pending=requests.filter(r=>r.status==='pending');
  return title('Solicitudes de acceso','Revisa las solicitudes del curso de Enfermería y confirma el rol antes de dar acceso.')+
    metrics([['inicio','Solicitudes pendientes',pending.length,'inicio'],['cuentas','Estudiantes aprobados',requests.filter(r=>r.status==='approved'&&r.role==='student').length,'cuentas'],['perfil','Docentes aprobados',requests.filter(r=>r.status==='approved'&&r.role==='teacher').length,'cuentas'],['contenido','Módulos',modules.length,'contenido']])+panel('Bandeja de administración',`<div class="row"><p>${pending.length} solicitudes pendientes</p><button class="btn secondary" id="refresh-requests">Actualizar bandeja</button></div>`+
    (pending.map(r=>`<article class="listrow request"><div><h3>${e(r.name)}</h3><p>${e(r.email)} · Solicita acceso como ${roleName[r.requested_role]}</p></div>${form('review',`<input type="hidden" name="id" value="${e(r.id)}">
      ${select('role',[[r.requested_role,roleName[r.requested_role]], ...Object.entries(roleName).filter(([k])=>k!=='admin'&&k!==r.requested_role)],'Rol que se asignará')}
      <div class="row"><button class="btn" name="status" value="approved">Aprobar</button><button class="btn danger" name="status" value="rejected">Rechazar</button></div>`)}</article>`).join('')||empty('No hay solicitudes pendientes.')))+
    panel('Historial de decisiones',requests.some(r=>r.status!=='pending')?table(['Nombre','Correo','Rol','Estado'],requests.filter(r=>r.status!=='pending').map(r=>[e(r.name),e(r.email),roleName[r.role],statusName[r.status]])):empty('Todavía no hay solicitudes revisadas.'));
}
const filled=(n,label,value='',type='text',attrs='')=>input(n,label,type,`value="${e(value)}" ${attrs}`);
function topicRow(t={name:'',text:'',q:[]}){
  return `<fieldset class="stack topic-editor"><legend>Tema</legend>${filled('topic-name','Nombre',t.name,'text','maxlength="100"')}
    <label>Contenido<textarea name="topic-text" maxlength="4000" required>${e(t.text)}</textarea></label>
    <div class="questions stack">${t.q.map(questionRow).join('')}</div>
    <div class="row"><button type="button" class="btn secondary" data-editor="question-add">Agregar pregunta</button><button type="button" class="btn danger" data-editor="topic-remove">Quitar tema</button></div></fieldset>`;
}
function questionRow(q=['','','','']){
  const labels=['Enunciado','Respuesta correcta','Primera opción incorrecta','Segunda opción incorrecta'];
  return `<fieldset class="question-editor"><legend>Pregunta de selección única</legend><div class="grid">${q.map((v,i)=>filled('q'+i,labels[i],v,'text','maxlength="220"')).join('')}</div><button type="button" class="btn danger" data-editor="question-remove">Quitar pregunta</button></fieldset>`;
}
const hidden=(name,value)=>`<input type="hidden" name="${name}" value="${e(value)}">`;
function managementHome(){
  return title('Gestión general','Selecciona el área que deseas administrar.')+
  '<div class="grid">'+[['catalogo','Cursos','Catálogo independiente de salones.'],['salones','Salones','Grupos y matrículas.'],['asignaciones','Asignaciones','Relaciona cursos, salones y fechas.'],['contenido','Planificación','Calendario automático y profesores.'],['cancelaciones','Cancelaciones','Posponer clases de un curso o de toda la institución.'],['periodos','Periodos','Calendario institucional y nota mínima.'],['matriculas','Matrículas y avance','Inscripción individual, intentos y semestres.']].map(([id,name,desc])=>panel(name,'<p>'+desc+'</p>'+btn('Administrar',id))).join('')+'</div>';
}
function catalogStatus(kind,item){
  return form('catalog-status',hidden('kind',kind)+hidden('id',item.id)+hidden('status',item.inactive?'active':'inactive')+submit(item.inactive?'Reactivar':'Desactivar'));
}
function courseCatalog(){
  const list=data.courses||[],[id,moduleId,sessionId]=detail.split('/'),c=list.find(x=>x.id===id),m=c?.curriculum?.find(x=>x.id===moduleId),l=m?.sessions.find(x=>x.id===sessionId);
  if(c&&m&&sessionId)return btn('← Volver al módulo','catalogo',c.id+'/'+m.id,true)+title(l?'Editar sesión':'Nueva sesión',e(c.name)+' · '+e(m.name))+panel('Sesión y contenido opcional',form('course-session-save',hidden('course',c.id)+hidden('instance',m.id)+hidden('id',l?.id||'')+filled('name','Nombre de la sesión',l?.name,'text','maxlength="100"')+'<div id="topics-editor" class="stack">'+(l?.topics||[]).map(topicRow).join('')+'</div><button type="button" class="btn secondary" data-editor="topic-add">Agregar tema</button>'+submit('Guardar sesión')));
  if(c&&m)return btn('← Volver al curso','catalogo',c.id,true)+title(e(m.name),e(c.name)+' · Las sesiones no tienen fechas propias.')+(!c.inactive?btn('Añadir sesión','catalogo',c.id+'/'+m.id+'/nueva'):'')+panel('Sesiones del módulo',table(['Orden','Sesión','Acción'],m.sessions.map((l,i)=>[i+1,e(l.name),btn('Editar contenido','catalogo',c.id+'/'+m.id+'/'+l.id,true)])));
  if(id==='nuevo'||c)return btn('← Todos los cursos','catalogo','',true)+title(c?'Administrar curso':'Nuevo curso','El curso contiene módulos numerados y se asigna a salones posteriormente.')+panel('Información',form('course-save',hidden('id',c?.id||'')+filled('name','Nombre',c?.name,'text','maxlength="100"')+filled('desc','Descripción',c?.desc,'text','maxlength="500"')+input('moduleCount','Cantidad de módulos','number',`min="${c?.curriculum?.length||1}" max="100" step="1" value="${c?.curriculum?.length||1}"`)+`<label>Semestre<select name="semester">${[1,2,3].map(n=>`<option value="${n}" ${n===(c?.semester||1)?'selected':''}>Semestre ${n}</option>`).join('')}</select></label>`+(!c?input('sessionsPerModule','Sesiones por módulo','number','min="1" max="100" value="3"'):'')+`<fieldset><legend>Prerrequisitos (de semestres anteriores)</legend>${list.filter(x=>x.id!==c?.id&&!x.inactive&&Boolean(x.demo)===Boolean(c?.demo)).map(x=>`<label class="option"><input type="checkbox" name="prerequisites" value="${e(x.id)}" ${(c?.prerequisites||[]).includes(x.id)?'checked':''}>${e(x.name)} · Sem. ${x.semester||1}</label>`).join('')||'<p>No hay cursos previos.</p>'}</fieldset>`+submit('Guardar curso')))+(c?panel('Módulos del curso',`<div class="course-grid">${(c.curriculum||[]).map(m=>`<article class="course-tile"><h3>${e(m.name)}</h3><p>${m.sessions.length} sesiones</p>${btn('Administrar sesiones','catalogo',c.id+'/'+m.id,true)}</article>`).join('')}</div>`):'');
  return title('Cursos','Crea cursos con sus módulos y contenido.')+btn('Nuevo curso','catalogo','nuevo')+panel('Cursos registrados',table(['Nombre','Semestre','Módulos','Estado','Acciones'],list.map(c=>[e(c.name),c.semester||1,c.curriculum?.length||0,c.inactive?'Inactivo':'Activo',btn('Administrar','catalogo',c.id,true)+catalogStatus('course',c)])));
}
function classroomCatalog(){
  const list=data.classrooms||[],r=list.find(x=>x.id===detail);
  if(detail==='nuevo'||r)return btn('Volver','salones','',true)+title(r?'Administrar salón':'Nuevo salón','Datos y matrículas del salón.')+panel('Información',form('classroom-save',hidden('id',r?.id||'')+filled('name','Nombre',r?.name,'text','maxlength="100"')+submit('Guardar salón')))+(r?panel('Cursos y estudiantes',btn('Gestionar matrículas individuales','matriculas','',true)+table(['Curso','Matriculados'],modules.filter(m=>m.classroomId===r.id).map(m=>[e(m.name),(data.enrollments||[]).filter(x=>x.offering===m.id).length]))):'');
  return title('Salones','Consulta y administra los grupos.')+btn('Nuevo salón','salones','nuevo')+panel('Salones registrados',table(['Nombre','Estudiantes','Estado','Acciones'],list.map(r=>[e(r.name),new Set((data.enrollments||[]).filter(x=>modules.some(m=>m.id===x.offering&&m.classroomId===r.id)).map(x=>x.student)).size,r.inactive?'Inactivo':'Activo',btn('Administrar','salones',r.id,true)+catalogStatus('classroom',r)])));
}
function offeringCatalog(){
  const check=(name,items)=>items.filter(x=>!x.inactive).map(x=>`<label class="option"><input type="checkbox" name="${name}" value="${e(x.id)}">${e(x.name)}</label>`).join('');
  if(detail==='nuevo')return btn('Volver','asignaciones','',true)+title('Nueva asignación','Cada curso seleccionado se asociará a cada salón seleccionado.')+panel('Cursos y salones',form('course-offering',select('period',(data.periods||[]).map(p=>[p.id,p.name]),'Periodo académico')+'<div class="grid"><fieldset><legend>Cursos</legend>'+check('courses',data.courses||[])+'</fieldset><fieldset><legend>Salones</legend>'+check('classrooms',data.classrooms||[])+'</fieldset></div>'+submit('Crear asociaciones')));
  return title('Asignaciones','Gestiona las ofertas académicas por salón.')+btn('Nueva asignación','asignaciones','nuevo')+panel('Asignaciones existentes',table(['Curso','Salón','Periodo','Inicio','Fin','Acción'],modules.map(m=>[e(m.name),e(data.classrooms?.find(r=>r.id===m.classroomId)?.name),e(data.periods?.find(p=>p.id===m.periodId)?.name||'Histórico'),e(m.startDay||'Sin definir'),e(m.endDay||'Sin definir'),btn('Configurar','contenido',m.id,true)])));
}
function weeklyScheduleForm(m){
 const names=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
 const schedule=m.weeklySchedule||Object.fromEntries([1,2,3,4,5].map(i=>[i,{start:m.calendarStartTime||'14:00',end:m.calendarEndTime||'17:00'}]));
 return '<div class="stack"><h3>Horario semanal</h3>'+[1,2,3,4,5,6,0].map(i=>`<div class="grid"><label class="option"><input type="checkbox" name="weekDay" value="${i}" ${schedule[i]?'checked':''}>${names[i]}</label>${filled('start-'+i,'Inicio',schedule[i]?.start||'14:00','time')}${filled('end-'+i,'Fin',schedule[i]?.end||'17:00','time')}</div>`).join('')+`<label class="option"><input type="checkbox" name="allowHolidays" ${m.allowHolidays?'checked':''}>Permitir festivos</label></div>`;
}
function periodCatalog(){
 const items=data.periods||[],p=items.find(x=>x.id===detail);
 return title('Periodos académicos','Gestiona las generaciones y la nota mínima.')+panel('Nota mínima de aprobación',form('pass-mark',input('minimum','Nota mínima sobre 100','number',`min="0" max="100" step="0.01" value="${data.passMark??70}"`)+submit('Guardar regla')))+panel(p?'Editar periodo':'Nuevo periodo',form('period-save',hidden('id',p?.id||'')+filled('name','Nombre',p?.name,'text','maxlength="100"')+'<div class="grid">'+filled('startDay','Inicio',p?.startDay||today(),'date')+filled('endDay','Fin',p?.endDay||today(),'date')+'</div>'+submit('Guardar periodo')))+panel('Periodos',table(['Nombre','Inicio','Fin','Acción'],items.map(x=>[e(x.name),e(x.startDay||'—'),e(x.endDay||'—'),btn('Editar','periodos',x.id,true)])));
}
function progressBody(p){
 if(!p)return empty('No hay información académica.');
 return panel('Progreso académico',`<p><strong>Semestre ${p.semester}</strong> · ${p.completed?'Programa completado':'Programa en desarrollo'}</p>`+[1,2,3].map(n=>`<h3>Semestre ${n}</h3>`+table(['Curso','Estado','Prerrequisitos pendientes'],p.courses.filter(c=>c.semester===n).map(c=>[e(c.name),e(c.status),e(c.missing.join(', ')||'—')]))).join(''))+panel('Historial de intentos',table(['Curso','Salón','Nota','Estado'],p.attempts.map(a=>[e(a.name),e(a.room||'—'),a.grade??'Pendiente',e(a.status)])));
}
function studentProgressView(){return title('Mi progreso académico','Consulta los cursos aprobados, pendientes y bloqueados.')+progressBody(data.academicProgress);}
function enrollmentView(){
 const s=students.find(x=>x.id===detail),p=s&&data.academicProgress?.[s.id];
 if(s&&p){
  const available=modules.filter(m=>Boolean(m.demo)===Boolean(s.demo)&&!['closed','inactive','grace'].includes(m.phase)&&p.courses.some(c=>c.id===m.courseId&&['Disponible','Por repetir'].includes(c.status)));
  return btn('← Estudiantes','matriculas','',true)+title(e(s.name),e(s.id)+(s.demo?' · DEMO sin cuenta de acceso':''))+(p.semester<3?panel('Avanzar semestre',form('student-semester',hidden('student',s.id)+hidden('semester',p.semester+1)+submit('Avanzar a semestre '+(p.semester+1)))):'')+panel('Matricular curso',available.length?form('enrollment-add',hidden('student',s.id)+select('module',available.map(m=>[m.id,m.name+' · '+(m.classroomName||'')+' · '+(data.periods.find(p=>p.id===m.periodId)?.name||'')]),'Oferta disponible')+submit('Matricular')):empty('No hay ofertas elegibles disponibles.'))+progressBody(p)+panel('Cerrar intentos',p.attempts.filter(a=>!a.result&&['Aprobado','Reprobado'].includes(a.status)).map(a=>form('enrollment-finalize',hidden('student',s.id)+hidden('module',a.offering)+submit('Confirmar resultado: '+a.name))).join('')||empty('Sin intentos para cerrar.'));
 }
 return title('Matrículas y avance','Cada estudiante se matricula de manera individual; las repeticiones conservan sus notas anteriores.')+panel('Estudiantes',table(['Nombre','Código','Semestre','Acción'],students.map(s=>[e(s.name)+(s.demo?' · DEMO':''),e(s.id),data.academicProgress?.[s.id]?.semester||1,btn('Administrar','matriculas',s.id,true)])));
}
function assignedModules(m){
  const items=m.moduleAssignments||[];
  return panel('Módulos del curso',btn('Administrar contenido del curso','catalogo',m.courseId,true)+items.map(i=>`<details class="module-detail"><summary>${e(i.name)} · ${i.sessions?.length||0} sesiones</summary>${form('module-instance-weights',hidden('module',m.id)+hidden('instance',i.id)+`<div class="grid">${input('activities','Actividades y quices (%)','number',`min="0" max="100" step="0.01" value="${i.weights?.activities??m.weights?.activities??20}"`)}${input('exams','Exámenes (%)','number',`min="0" max="100" step="0.01" value="${i.weights?.exams??m.weights?.exams??40}"`)}${input('projects','Proyectos (%)','number',`min="0" max="100" step="0.01" value="${i.weights?.projects??m.weights?.projects??40}"`)}</div>`+submit('Guardar ponderaciones'))}</details>`).join(''));
}
function calendarCancelView(){
 const courses=(data.courses||[]).filter(c=>!c.inactive);
 const fields=input('day','Fecha que se cancela','date',`min="${today()}"`)+area('reason','Motivo de la cancelación');
 return title('Cancelaciones de clases','Las sesiones pasan al siguiente día lectivo y las siguientes se desplazan automáticamente.')+panel('Cancelar un curso',form('calendar-cancel',hidden('scope','course')+select('course',courses.map(c=>[c.id,c.name]),'Curso (todos sus salones)')+fields+submit('Posponer clases del curso')))+panel('Cancelar todos los cursos',form('calendar-cancel',hidden('scope','all')+select('demoScope',[['real','Cursos reales'],['demo','Solo demostración']],'Conjunto de cursos')+fields+submit('Posponer todas las clases del día')))+panel('Historial de cancelaciones',table(['Fecha','Alcance','Asignaciones','Motivo'],[...(data.calendarHistory||[])].reverse().map(h=>[e(h.day),h.scope==='all'?'Todos los cursos':'Curso seleccionado',h.offerings.length,e(h.reason)])));
}
function adminContent(){
  const [moduleId,lessonId]=detail.split('/');
  const m=modules.find(m=>m.id===moduleId);
  const l=m?.lessons.find(l=>l.id===lessonId);
  if(m&&lessonId&&!lessonId.startsWith('@')){
    return `<div>${btn('Volver al módulo','contenido',m.id,true)}</div>`+title(l?'Editar sesión':'Crear sesión',e(m.name))+
      panel('Horario y material',form('lesson-save',hidden('module',m.id)+hidden('lesson',l?.id||'')+
      filled('name','Nombre de la sesión',l?.name,'text','maxlength="100"')+
      `<p>Fecha asignada automáticamente: ${e(l?.day||'Sin programar')} · ${e(l?.start||'')}–${e(l?.end||'')}</p><div id="topics-editor" class="stack">${(l?.topics||[]).map(topicRow).join('')}</div><div><button type="button" class="btn secondary" data-editor="topic-add">Agregar tema</button></div>`+submit('Guardar sesión')))+
      (l?btn('Gestionar cancelaciones','cancelaciones','',true):'');
  }
  if(m){
    const tab=lessonId||'@info',nav=[['@info','Información'],['@profesor','Profesor'],['@notas','Ponderaciones'],['@modulos','Módulos'],['@sesiones','Sesiones']];
    const views={
      '@info':()=>panel('Información de la asignación',form('module-save',hidden('module',m.id)+filled('name','Nombre visible',m.name,'text','maxlength="100"')+filled('desc','Descripción',m.desc,'text','maxlength="500"')+submit('Guardar información')))+panel('Calendario lectivo',`<p>Primera sesión: ${e(m.startDay||'Sin programar')} · Última sesión: ${e(m.endDay||'Sin programar')}</p>${m.calendarMode==='legacy'?'<p>Se conservó el calendario anterior. Genera el calendario de clases pendientes para utilizar la nueva planificación.</p>':''}`+form('calendar-plan',hidden('module',m.id)+'<div class="grid">'+filled('day',m.startDay?'Fecha de inicio de clases pendientes':'Fecha de la primera sesión',m.startDay&&m.startDay>=today()?m.startDay:today(),'date')+'</div>'+weeklyScheduleForm(m)+'<p>Una sesión por día seleccionado. El final se calcula automáticamente.</p>'+submit('Generar calendario')))+panel('Estado',form(m.inactive?'offering-reactivate':'module-delete',hidden('module',m.id)+submit(m.inactive?'Reactivar asignación':'Desactivar asignación'))),
      '@profesor':()=>teacherAssignment(m),
      '@notas':()=>panel('Ponderaciones',form('module-weights',hidden('module',m.id)+`<div class="grid">${input('activities','Actividades y quices (%)','number',`min="0" max="100" step="0.01" value="${m.weights?.activities??20}"`)}${input('exams','Exámenes (%)','number',`min="0" max="100" step="0.01" value="${m.weights?.exams??40}"`)}${input('projects','Proyectos (%)','number',`min="0" max="100" step="0.01" value="${m.weights?.projects??40}"`)}</div>`+submit('Guardar ponderaciones')))+panel('Nota mínima de aprobación',form('pass-mark',hidden('module',m.id)+input('minimum','Nota mínima sobre 100','number',`min="0" max="100" step="0.01" value="${m.passMark??data.passMark??70}"`)+submit('Guardar nota mínima'))),
      '@modulos':()=>assignedModules(m),
      '@sesiones':()=>panel('Sesiones',btn('Añadir sesiones al curso','catalogo',m.courseId,true)+lessons.filter(l=>l.module===m.id).map(l=>`<div class="row listrow"><div><strong>${e(l.name)}</strong><p>${e(m.moduleAssignments?.find(i=>i.id===l.moduleInstance)?.name||'')} · ${date(l.day)} · ${l.start}–${l.end}${l.cancelled?' · Cancelada':''}</p></div>${btn('Editar sesión','contenido',m.id+'/'+l.id,true)}</div>`).join(''))
    };
    return btn('← Todas las asignaciones','contenido','',true)+title(e(m.name),e(m.classroomName||'')+' · '+e(phaseNames[m.phase]||'Asignado'))+'<nav class="detail-tabs" aria-label="Configuración">'+nav.map(([id,label])=>btn(label,'contenido',m.id+'/'+id,id!==tab)).join('')+'</nav>'+ (views[tab]||views['@info'])();
  }
  return title('Contenido del curso','Publica los módulos, sesiones, temas y bancos de preguntas de Enfermería.')+
    panel('Módulos publicados',modules.map(m=>`<div class="row listrow"><strong>${e(m.name)} · ${e(data.classrooms?.find(r=>r.id===m.classroomId)?.name||'')}</strong>${btn('Administrar módulo','contenido',m.id,true)}</div>`).join('')||empty('Aún no hay módulos.'))+
    btn('Gestionar asignaciones','asignaciones','',true);
}
const difficulties=['Básica','Intermedia','Avanzada'];
function adminAccounts(){
  return title('Estudiantes y docentes','Registra cuentas usando el correo real de Google y administra el acceso.')+
  panel('Registrar cuenta',form('accounts',`<div class="grid">${input('name','Nombre completo')}${input('email','Correo de Google','email')}${select('role',[['student','Estudiante'],['teacher','Docente']],'Rol')}</div>`+submit('Registrar cuenta')))+
  panel('Usuarios registrados',table(['Nombre','Correo','Rol','Código','Estado','Acción'],requests.map(r=>[e(r.name),e(r.email),roleName[r.status==='pending'?r.requested_role:r.role],e(r.id),statusName[r.status],r.status==='pending'?btn('Revisar','inicio','',true):form('account-status',hidden('id',r.id)+hidden('status',r.status==='approved'?'rejected':'approved')+submit(r.status==='approved'?'Desactivar':'Reactivar'))])));
}
function adminBank(){
  return title('Banco de evaluaciones','Crea exámenes y proyectos por módulo. Solo el docente los publica.')+
  panel('Nueva evaluación',form('template-save',`<div class="grid">${mod()}<div id="bank-instance">${instanceSelect(modules[0])}</div>${select('type',[['Examen','Examen'],['Proyecto','Proyecto']],'Tipo')}${select('difficulty',difficulties.map(x=>[x,x]),'Dificultad')}</div>`+input('title','Título','text','maxlength="100"')+area('description','Enunciado, instrucciones y criterios de evaluación')+submit('Guardar en el banco')))+
  panel('Evaluaciones del banco',(data.templates||[]).filter(t=>!t.inactive).map(t=>`<article class="listrow"><div class="row"><strong>${e(t.title)}</strong><span class="pill blue">${e(t.type)} · ${e(t.difficulty)}</span></div><p>${moduleName(t.module)}</p><details><summary>Ver instrucciones</summary><p class="preserve">${e(t.description)}</p></details>${form('template-delete',hidden('id',t.id)+submit('Retirar del banco'))}</article>`).join('')||empty('Todavía no hay evaluaciones.'));
}
function launchBank(type){
  const candidates=(data.templates||[]).filter(t=>!t.inactive&&t.type===type&&!data.assignments.some(a=>a.template===t.id));
  return panel('Lanzamiento de '+type.toLowerCase()+'s',`<div class="grid"><label>Módulo<select id="bank-module"><option value="">Todos</option>${modules.map(m=>`<option value="${e(m.id)}">${e(m.name)}</option>`).join('')}</select></label><label>Dificultad<select id="bank-difficulty"><option value="">Todas</option>${difficulties.map(d=>`<option>${d}</option>`).join('')}</select></label></div>`+candidates.map(t=>`<article class="listrow stack" data-template data-module="${e(t.module)}" data-difficulty="${e(t.difficulty)}"><div class="row"><strong>${e(t.title)}</strong><span class="pill blue">${e(t.difficulty)}</span></div><p>${moduleName(t.module)}</p><details><summary>Ver enunciado</summary><p class="preserve">${e(t.description)}</p></details>${form('publish-template',hidden('id',t.id)+'<label>Fecha límite (opcional, hora de Colombia)<input type="datetime-local" name="deadline"></label>'+submit('Lanzar '+type.toLowerCase()))}</article>`).join('')+(!candidates.length?empty('No hay evaluaciones disponibles. Solicita al administrador que cree nuevas.'):''));
}
function teacherAssignment(m){
  const teachers=requests.filter(r=>r.role==='teacher'&&r.status==='approved');
  return panel('Profesor responsable del curso y salón',form('module-teachers',hidden('module',m.id)+teachers.map(t=>`<label class="option"><input type="radio" name="teachers" value="${e(t.id)}" ${m.teacherIds?.includes(t.id)?'checked':''}>${e(t.name)}</label>`).join('')+(!teachers.length?empty('Registra un docente primero.'):'')+submit('Guardar asignación')));
}
function receive(result){
  if(user?.id!==result.user?.id)courseId='';
  user=result.user;
  if(typeof result.googleEnabled==='boolean')googleEnabled=result.googleEnabled;
  fullData=result.data;
  requests=result.requests||[];
  scopeCourse();
}
function scopeCourse(){
  data=fullData;
  if(!adminView()&&courseId){
    const m=data?.modules.find(x=>x.id===courseId);
    if(!m)courseId='';
    else{
      const assignments=data.assignments.filter(x=>x.module===courseId),quices=data.quizzes.filter(x=>x.module===courseId),ls=new Set(m.lessons.map(l=>l.id)),ev=new Set([...assignments,...quices].map(x=>x.id));
      const filter=(map,ids)=>Object.fromEntries(Object.entries(map||{}).filter(([k])=>ids.has(k.split('/')[0])));
      data={...data,modules:[m],assignments,quizzes:quices,templates:data.templates.filter(x=>x.module===courseId),attendance:data.attendance.filter(x=>ls.has(x.lesson)),feedback:data.feedback.filter(x=>ls.has(x.lesson)),scores:filter(data.scores,ev),submissions:filter(data.submissions,ev),bases:filter(data.bases,new Set([courseId])),bonuses:filter(data.bonuses,new Set([courseId])),students:data.students.filter(s=>!data.rosters||data.rosters[courseId]?.includes(s.id))};
    }
  }
  modules=data?.modules||[];
  students=data?.students||[];
  lessons=modules.flatMap(m=>m.lessons.map(l=>({...l,module:m.id}))).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start));
  if(!lessons.some(l=>l.id===lessonChoice))lessonChoice=(lessons.find(l=>!ended(l))||lessons[0])?.id||'';
}
async function api(path,values){
  const response=await fetch('/api/'+path,values===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
  const result=await response.json();
  if(!response.ok){
    if(response.status===401&&user){receive({user:null});render();}
    throw new Error(result.message);
  }
  return result;
}
function go(target,id){
  if(target==='gestion'){managementOpen=!managementOpen;}
  else if(['catalogo','salones','asignaciones','contenido','cancelaciones','periodos','matriculas'].includes(target))managementOpen=true;
  if(!adminView()){
    if(target==='inicio'||target==='perfil'||target==='progreso'||target==='cursos'&&!id){courseId='';}
    else if(target==='cursos'&&fullData?.modules.some(m=>m.id===id))courseId=id;
    else if(id&&coursePages.includes(target)){
      const m=fullData?.modules.find(m=>m.lessons.some(l=>l.id===id));
      const ev=[...(fullData?.assignments||[]),...(fullData?.quizzes||[])].find(x=>x.id===id);
      if(m||ev)courseId=m?.id||ev.module;
    }
    if(courseId&&target==='cursos'&&id)id=courseId;
    if(courseId&&target==='cursos'&&!id)id=courseId;
    if(!courseId&&['actividad','evaluacion','examen','proyecto','notas','asistencia','caritas','skills','grupo'].includes(target)){target='cursos';id='';}
    scopeCourse();
  }
  page=target;detail=id||'';editing=false;
  if(target==='asistencia'&&id)lessonChoice=id;
  render();window.scrollTo(0,0);
}
let editing=false;
document.addEventListener('input',event=>{if(event.target.closest('form'))editing=true;});
document.addEventListener('change',event=>{if(event.target.closest('form'))editing=true;});
document.addEventListener('click',async event=>{
  const b=event.target.closest('button');
  if(!b)return;
  if(b.id==='menu-toggle'){const open=b.closest('.sidebar').classList.toggle('menu-open');b.setAttribute('aria-expanded',String(open));return;}
  if(b.dataset.page&&user){try{receive(await api('state'));}catch(error){notification(error.message);}if(user)go(b.dataset.page,b.dataset.id);return;}
  if(b.id==='toggle-registration'){registering=!registering;render();}
  if(b.id==='refresh-state'){try{receive(await api('state'));render();notification('Información actualizada.');}catch(error){notification(error.message);}return;}
  if(b.id==='logout'||b.id==='refresh-requests'){
    try{
      receive(await api(b.id==='logout'?'logout':'state',b.id==='logout'?{}:undefined));
      go('inicio');
    }catch(error){notification(error.message);}
  }
  if(b.dataset.week!==undefined){weekOffset=Number(b.dataset.week)===0?0:weekOffset+Number(b.dataset.week);render();}
  if(b.id==='open-material'){
    const content=$('#session-material');
    content.hidden=!content.hidden;
    b.textContent=content.hidden?'Ver contenido':'Ocultar contenido';
    if(!content.hidden)content.scrollIntoView({block:'nearest'});
  }
  if(b.dataset.feedback){
    const dialog=$('#feedback-dialog');
    dialog.querySelector('form').reset();
    dialog.querySelector('[name=student]').value=b.dataset.feedback;
    $('#feedback-person').textContent=students.find(s=>s.id===b.dataset.feedback)?.name;
    updateReasons();
    dialog.showModal();
  }
  if(b.id==='close-feedback')$('#feedback-dialog').close();
  switch(b.dataset.editor){
    case 'topic-add': $('#topics-editor').insertAdjacentHTML('beforeend',topicRow());break;
    case 'topic-remove': if(document.querySelectorAll('.topic-editor').length>1)b.closest('.topic-editor').remove();else notification('Debe quedar al menos un tema.');break;
    case 'question-add': b.closest('.topic-editor').querySelector('.questions').insertAdjacentHTML('beforeend',questionRow());break;
    case 'question-remove': b.closest('.question-editor').remove();break;
  }
});
document.addEventListener('change',event=>{
  const target=event.target;
  if(target.id==='bank-difficulty'||target.id==='bank-module'){document.querySelectorAll('[data-template]').forEach(row=>{const difficulty=$('#bank-difficulty').value,module=$('#bank-module').value;row.hidden=!!(difficulty&&row.dataset.difficulty!==difficulty||module&&row.dataset.module!==module);});}
  if(target.id==='attendance-lesson'){lessonChoice=target.value;render();}
  const action=target.form?.dataset.action;
  if(action==='feedback'&&target.name==='kind')updateReasons();
  if(action==='quiz-create'&&target.name==='module')updateTopics();
  if(action==='template-save'&&target.name==='module'&&$('#bank-instance'))$('#bank-instance').innerHTML=instanceSelect(modules.find(m=>m.id===target.value));
  if(action==='quiz-create'&&target.name==='topic'){if(target.checked){const id=target.value.split('/')[0];target.form.querySelectorAll('[name=topic]').forEach(x=>{if(x.value.split('/')[0]!==id)x.checked=false;});}updateLimit();}
});
document.addEventListener('input',event=>{
  const term=event.target.value.trim().toLowerCase();
  if(event.target.id==='course-search')document.querySelectorAll('[data-course-search]').forEach(x=>x.hidden=!x.dataset.courseSearch.includes(term));
  if(event.target.id==='roster-search')document.querySelectorAll('#roster tbody tr').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(term));
  if(event.target.id==='skill-search'){
    let matches=0;
    document.querySelectorAll('[data-skill]').forEach(a=>{a.hidden=!a.dataset.skill.includes(term);if(!a.hidden)matches++;});
    $('#skill-empty').hidden=matches>0;
  }
});
document.addEventListener('submit',async event=>{
  const f=event.target,action=f.dataset.action;
  if(!action)return;
  event.preventDefault();
  if(action==='calendar-cancel'&&!window.confirm('¿Posponer las clases seleccionadas y desplazar todas las sesiones siguientes?'))return;
  if(action==='calendar-plan'&&!window.confirm('¿Generar el calendario de sesiones pendientes? Las sesiones iniciadas conservarán sus fechas.'))return;
  if(action==='evaluation-unpublish'&&!window.confirm('¿Despublicar? Se conservarán las respuestas y notas existentes.'))return;
  if(action==='module-delete'&&!window.confirm('¿Desactivar esta asignación? Se conservará el historial.'))return;
  if(action!=='module-delete'&&action.endsWith('-delete')&&!window.confirm('¿Eliminar este contenido del curso?'))return;
  const fields=new FormData(f,event.submitter);
  const values={...Object.fromEntries(fields),action};
  if(action==='attendance')values.lesson=lessonChoice;
  if(['score','read','deliver','quiz-answer'].includes(action))values.id=detail;
  if(action==='quiz-create'){values.topic=fields.getAll('topic');values.lesson=values.topic[0]?.split('/')[0];}
  if(action==='module-teachers')values.teachers=fields.getAll('teachers');
  if(action==='course-save')values.prerequisites=fields.getAll('prerequisites');
  if(action==='calendar-plan'){values.schedule={};for(const i of fields.getAll('weekDay'))values.schedule[i]={start:fields.get('start-'+i),end:fields.get('end-'+i)};}
  if(action==='course-offering'){values.courses=fields.getAll('courses');values.classrooms=fields.getAll('classrooms');}
  if(['lesson-save','course-session-save','teacher-session-save'].includes(action))values.topics=JSON.stringify([...f.querySelectorAll('.topic-editor')].map(t=>({
    name:t.querySelector('[name=topic-name]').value,text:t.querySelector('[name=topic-text]').value,
    q:[...t.querySelectorAll('.question-editor')].map(q=>[0,1,2,3].map(i=>q.querySelector('[name=q'+i+']').value))
  })));
  const buttons=[...f.querySelectorAll('button[type=submit],button:not([type])')];
  buttons.forEach(b=>b.disabled=true);
  try{
    const result=await api(['review','accounts','account-status'].includes(action)?action:'action',values);
    receive(result);editing=false;
    if(action==='evaluation-delete')go(page);
    else if(action==='course-save')go('catalogo',values.id||'');
    else if(action==='course-session-save')go('catalogo',values.course+'/'+values.instance);
    else if(action==='classroom-save')go('salones');
    else if(action==='course-offering')go('asignaciones');
    else if(action==='module-delete'||action==='module-save'&&!values.module)go('contenido');
    else if(action.startsWith('lesson-'))go('contenido',values.module+'/@sesiones');
    else render();
    if(action==='attendance')$('[name=code]')?.focus();
    if(result.message)notification(result.message);
  }catch(error){notification(error.message);buttons.forEach(b=>b.disabled=false);}
});
try{receive(await api('state'));}catch(error){notification(error.message);}
render();
const authStatus=new URLSearchParams(location.search).get('auth');
const authMessage={
  pending:'Tu solicitud está en la bandeja de administración. Podrás entrar después de que la aprueben.',
  rejected:'Tu solicitud fue rechazada por administración.',
  unregistered:'Esta cuenta no tiene acceso. Selecciona Solicitar acceso al curso.',
  invalid:'No se pudo verificar la cuenta. Usa Gmail o una cuenta institucional de Google Workspace.',
  cancelled:'Cancelaste el ingreso con Google.',
  unavailable:'El ingreso con Google está pendiente de configuración.',
  error:'El intento de inicio de sesión venció. Vuelve a seleccionar tu cuenta.'
};
if(Object.hasOwn(authMessage,authStatus)){
  notification(authMessage[authStatus]);
  const status=document.createElement('p');
  status.setAttribute('role','status');
  status.textContent=authMessage[authStatus];
  $('.login-form')?.append(status);
  history.replaceState(null,'',location.pathname);
}

// Actualización compartida: no reemplazar formularios en edición ni ventanas abiertas.
setInterval(async()=>{if(!user||document.hidden||editing||document.querySelector('dialog[open]')||document.activeElement?.closest('form'))return;try{const before=JSON.stringify([data,requests]),uid=user.id;const result=await api('state');if(user?.id!==uid||editing||document.activeElement?.closest('form')||before!==JSON.stringify([data,requests]))return;receive(result);if(!user||before!==JSON.stringify([data,requests]))render();}catch{ /* la actualización manual sigue disponible */ }},45000);
