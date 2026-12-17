const assert = require('node:assert/strict');
const gap = require('../career-gap.js');

const result = gap.analyze({
  profile: { preferences: { role: 'Frontend Developer' }, skills: ['JavaScript', 'Git'], bio: 'I collaborate with Git.' },
  resume: { skills: ['Cloud basics'], projects: [{ name: 'Dashboard', desc: 'Built an accessible dashboard using JavaScript.' }], experience: [] },
  career: { skills: ['Programming fundamentals (JS/Python)', 'Git & version control', 'Cloud basics (AWS/Azure)', 'Data structures & algorithms'] }
});
assert.equal(result.targetRole, 'Frontend Developer');
assert.equal(result.sources.target, 'Profile preference');
assert.deepEqual(result.items.map(item => item.status), ['evidenced', 'evidenced', 'missing-proof', 'missing-skill']);
assert.deepEqual(result.counts, { missingSkill: 1, missingProof: 1, evidenced: 2 });
assert.match(result.items[3].action, /add it only after/i);

const empty = gap.analyze({ profile: {}, resume: {}, career: {} });
assert.equal(empty.targetRole, '');
assert.deepEqual(empty.items, []);
console.log('career gap tests passed');
