// Reglas puras de V6; aún no conectadas a la API. Las notas históricas no se modifican.
export const defaultWeights=Object.freeze({activities:20,exams:40,projects:40});
export function validateWeights(weights){
  const keys=Object.keys(defaultWeights);
  if(!weights||keys.some(k=>typeof weights[k]!=='number'||!Number.isFinite(weights[k])||weights[k]<0||weights[k]>100)||Math.abs(keys.reduce((s,k)=>s+weights[k],0)-100)>1e-8)throw Error('Las ponderaciones deben sumar 100%.');
  return Object.fromEntries(keys.map(k=>[k,weights[k]]));
}
export function calculateGrade(evaluations,weights=defaultWeights,bonus=0){
  weights=validateWeights(weights);
  if(!Number.isFinite(bonus)||bonus<0||bonus>10)throw Error('Máximo 10 puntos adicionales.');
  const categories={activities:[],exams:[],projects:[]};
  for(const item of evaluations){
    const key=({'Actividad':'activities','Quiz':'activities','Examen':'exams','Proyecto':'projects'})[item.type];
    if(!key)throw Error('Tipo de evaluación desconocido.');
    if(item.score!==null&&item.score!==undefined&&(!Number.isFinite(item.score)||item.score<0||item.score>100))throw Error('Nota inválida.');
    categories[key].push(item.score??null);
  }
  const means={};let base=0;let complete=true;
  for(const [key,values] of Object.entries(categories)){
    means[key]=values.length&&values.every(v=>v!==null)?values.reduce((a,b)=>a+b,0)/values.length:null;
    if(weights[key]>0){if(means[key]===null)complete=false;else base+=means[key]*weights[key]/100;}
  }
  return {means,base:complete?Math.round(base*100)/100:null,final:complete?Math.round(Math.min(100,base+bonus)*100)/100:null};
}
export function addBonus(previous,points,reason,teacher,now=new Date()){
  const history=Array.isArray(previous)?previous:previous?[{...previous,legacy:true}]:[];
  if(!Number.isFinite(points)||points<=0||typeof reason!=='string'||!reason.trim()||!teacher)throw Error('Puntos, motivo y docente requeridos.');
  const total=Math.round((history.reduce((sum,x)=>sum+x.points,0)+points)*100)/100;
  if(total>10)throw Error('El límite acumulado es 10 puntos por curso.');
  return {points:total,entries:[...history,{points,reason:reason.trim(),teacher,at:now.toISOString()}]};
}
export function quizStartAllowed(quiz,student,now=new Date()){
  const exception=quiz.exceptions?.[student];
  if(quiz.unpublished&&!exception)return false;
  const deadline=exception?.deadline??quiz.startDeadline;
  return !deadline||now<=new Date(deadline+'-05:00');
}
