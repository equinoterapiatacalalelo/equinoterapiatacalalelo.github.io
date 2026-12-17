const formatter=new Intl.DateTimeFormat('en-US',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});

export function limaCalendar(now=new Date()){
 const parts=Object.fromEntries(formatter.formatToParts(now).map(p=>[p.type,Number(p.value)]));
 return {...parts,untilMidnight:(86400-parts.hour*3600-parts.minute*60-parts.second)*1000-now.getMilliseconds()};
}

export function equineAnniversary(birth,calendar){
 const [year,month,day]=birth.split('-').map(Number);
 const pending=calendar.month<month||(calendar.month===month&&calendar.day<day);
 return {age:calendar.year-year-Number(pending),birthday:calendar.month===month&&calendar.day===day};
}
