// Calendario nacional de Colombia: Ley 51/1983 y Ley 2578/2026.
const iso=d=>d.toISOString().slice(0,10);
export function addDays(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return iso(d);}
export const weekday=day=>new Date(day+'T12:00:00Z').getUTCDay();
const monday=day=>addDays(day,(8-weekday(day))%7);
function easter(y){
 const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;
 return iso(new Date(Date.UTC(y,Math.floor(n/31)-1,n%31+1,12)));
}
export function holidays(year){
 const fixed=['01-01','05-01','07-20','08-07','12-08','12-25'];
 const moved=['01-06','03-19','06-29','08-15','10-12','11-01','11-11'];
 if(year>=2026)moved.push('07-09');
 const p=easter(year);
 return new Set([...fixed.map(x=>year+'-'+x),...moved.map(x=>monday(year+'-'+x)),addDays(p,-3),addDays(p,-2),... [39,60,68].map(n=>monday(addDays(p,n)))]);
}
export function isClassDay(day,blocked=[],schedule=null,allowHolidays=false){
 return (schedule?Boolean(schedule[weekday(day)]):![0,6].includes(weekday(day)))&&(allowHolidays||!holidays(Number(day.slice(0,4))).has(day))&&!blocked.includes(day);
}
export function nextClassDay(day,blocked=[],schedule=null,allowHolidays=false){
 let result=day;for(let i=0;i<3700;i++,result=addDays(result,1))if(isClassDay(result,blocked,schedule,allowHolidays))return result;
 throw Error('No hay días lectivos disponibles.');
}
export function scheduleDates(first,count,blocked=[]){
 const dates=[];let day=first;
 for(let i=0;i<count;i++){day=nextClassDay(day,blocked);dates.push(day);day=addDays(day,1);}
 return dates;
}
