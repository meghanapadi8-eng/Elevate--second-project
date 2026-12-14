const assert=require("node:assert/strict");const tailoring=require("../keyword-tailoring.js");
const result=tailoring.compare({summary:"Frontend developer building JavaScript products",skills:["React"]},"Build React and JavaScript applications. React experience, SQL, and AWS are required.");
assert(result.matched.includes("React"));assert(result.matched.includes("JavaScript"));assert(result.missing.includes("SQL"));assert(result.missing.includes("AWS"));
const duplicate=tailoring.addSkill(["React","SQL"],"sql");assert.equal(duplicate.added,false);assert.deepEqual(duplicate.skills,["React","SQL"]);
const added=tailoring.addSkill(duplicate.skills,"AWS");assert.equal(added.added,true);assert.deepEqual(added.skills,["React","SQL","AWS"]);
assert.deepEqual(tailoring.compare({},""),{keywords:[],matched:[],missing:[],coverage:0});console.log("keyword tailoring tests passed");
