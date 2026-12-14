(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ElevateTracker=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const statuses=['Applied','Interview','Offer','Rejected'];
 const day=value=>{if(!value)return null;const date=typeof value==='number'?new Date(value):new Date(`${value}T00:00:00`);return Number.isNaN(date.getTime())?null:date};
 const dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
 function reminders(apps,now=new Date()){const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());const limit=new Date(today);limit.setDate(limit.getDate()+7);return apps.map(app=>({app,date:day(app.followUpDate)})).filter(item=>item.date&&item.app.status!=='Rejected'&&item.date<=limit).sort((a,b)=>a.date-b.date).map(item=>({...item,overdue:item.date<today,today:dateKey(item.date)===dateKey(today)}))}
 function calendarEvents(apps){return apps.flatMap(app=>{const events=[];const applied=day(app.appliedAt);const follow=day(app.followUpDate);const offer=day(app.offerDate);if(applied)events.push({date:applied,type:'Applied',app});if(follow)events.push({date:follow,type:'Follow-up',app});if(offer)events.push({date:offer,type:'Offer',app});return events}).sort((a,b)=>a.date-b.date)}
 function moveStatus(current,direction){const index=statuses.indexOf(current);if(index<0)return statuses[0];return statuses[Math.max(0,Math.min(statuses.length-1,index+direction))]}
 return {statuses,day,dateKey,reminders,calendarEvents,moveStatus};
});
