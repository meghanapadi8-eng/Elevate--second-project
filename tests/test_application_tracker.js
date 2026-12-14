const assert=require('node:assert/strict');
const tracker=require('../application-tracker-utils.js');
const apps=[{title:'Engineer',status:'Applied',appliedAt:new Date(2026,11,1).getTime(),followUpDate:'2026-12-14'},{title:'Designer',status:'Rejected',followUpDate:'2026-12-15'},{title:'Lead',status:'Offer',offerDate:'2026-12-20'}];
const reminders=tracker.reminders(apps,new Date(2026,11,15));
assert.equal(reminders.length,1);assert.equal(reminders[0].overdue,true);assert.equal(reminders[0].app.title,'Engineer');
assert.deepEqual(tracker.calendarEvents(apps).map(event=>event.type),['Applied','Follow-up','Follow-up','Offer']);
assert.equal(tracker.moveStatus('Applied',1),'Interview');assert.equal(tracker.moveStatus('Rejected',1),'Rejected');assert.equal(tracker.moveStatus('Applied',-1),'Applied');
console.log('application tracker tests passed');
