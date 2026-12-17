const assert=require('node:assert/strict');const practice=require('../interview-practice.js');
const engineering=practice.generate({role:'Frontend Engineer',company:'Acme'});assert.equal(engineering.length,5);assert.match(engineering[0].question,/Frontend Engineer/);assert.match(engineering[1].question,/production issue/);
const generic=practice.generate({role:'Operations Coordinator'});assert.match(generic[1].question,/important responsibility/);
const complete={answer:'I would first clarify the goal and constraints, then explain the approach and validate the outcome with the team.',situation:'A release had an unexpected reliability issue.',task:'I was responsible for restoring service safely.',action:'I isolated the change, coordinated rollback, and added a regression test.',result:'Service recovered in 20 minutes and the added test prevented recurrence.'};
const feedback=practice.assess(complete);assert.equal(feedback.score,100);assert.equal(feedback.label,'Well structured');assert.match(feedback.method,/completeness rubric/);
const incomplete=practice.assess({answer:'I fixed it.'});assert.equal(incomplete.score,0);assert(incomplete.improvements.length>=5);
const serialized=practice.serialize(complete);assert.deepEqual(practice.parse(serialized),complete);assert.equal(practice.parse('legacy note').answer,'legacy note');

const fs=require('node:fs');const path=require('node:path');
const pageScript=fs.readFileSync(path.join(__dirname,'..','interview.js'),'utf8');
const coachScript=fs.readFileSync(path.join(__dirname,'..','interview-coach.js'),'utf8');
assert.match(pageScript,/interview-coach\.js/);assert.match(pageScript,/interview-coach\.css/);
assert.match(coachScript,/\/interview-coach\/question/);assert.match(coachScript,/\/interview-coach\/feedback/);
assert.match(coachScript,/elevate_interview_coach_progress_v2/);
assert.match(coachScript,/SpeechRecognition/);assert.match(coachScript,/speechSynthesis/);
assert.match(coachScript,/deliveryMetrics/);assert.match(coachScript,/Recent progress/);
assert.doesNotMatch(coachScript,/elevateApplications|elevate_applications/);
console.log('interview practice tests passed');
