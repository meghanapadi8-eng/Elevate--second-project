const assert = require("node:assert/strict");
const prefill = require("../letter-prefill.js");

const resume = { id: "r1", fullName: "Asha Rao", jobTitle: "Engineer", summary: "Built accessible web products.", skills: ["JavaScript", "Accessibility"] };
const result = prefill.build({ title: "Frontend Engineer", company: "Acme" }, resume);
assert.deepEqual(result, {
  name: "Asha Rao",
  organisation: "Acme",
  role: "Frontend Engineer",
  points: "Built accessible web products., Skills: JavaScript, Accessibility",
  hasJob: true,
  hasResume: true
});
assert.equal(prefill.build(null, null).hasJob, false);
assert.equal(prefill.build(null, null).hasResume, false);
assert.deepEqual(prefill.uniqueResumes(resume, [resume, { id: "r2", fullName: "Second" }]).map(item => item.id), ["r1", "r2"]);
assert.equal(prefill.factualPoints({ skills: [] }).length, 0);
console.log("letter prefill tests passed");
