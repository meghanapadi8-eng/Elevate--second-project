const assert = require('node:assert/strict');
const learning = require('../js/learning-resources.js');

const result = learning.recommend({
  careerResult: { skills: ['Git & version control', 'Cloud basics (AWS/Azure)', 'Programming fundamentals (JS/Python)'] },
  profileSkills: ['Git'],
  resumeSkills: []
});
assert.deepEqual(result.gaps, ['Cloud basics (AWS/Azure)', 'Programming fundamentals (JS/Python)']);
assert.deepEqual(result.recommendations.map(item => item.id), ['azure-fundamentals', 'mdn-javascript']);
assert.equal(result.unsupported.length, 0);
assert.match(result.recommendations[0].reason, /Cloud basics/);

const unknown = learning.recommend({ careerResult: { skills: ['Specialist domain skill'] } });
assert.deepEqual(unknown.recommendations, []);
assert.deepEqual(unknown.unsupported, ['Specialist domain skill']);

const duplicate = learning.recommend({ careerResult: { skills: ['Python', 'Python for data analysis', 'python'] } });
assert.equal(duplicate.recommendations.length, 1);
assert.equal(duplicate.recommendations[0].provider, 'Python Software Foundation');

for (const resource of learning.catalog) {
  assert.equal(learning.isSafeUrl(resource.url), true, resource.url);
  assert.match(resource.url, /^https:\/\//);
  assert.ok(resource.provider && resource.level && resource.cost && resource.topics);
}
assert.equal(learning.isSafeUrl('javascript:alert(1)'), false);
assert.equal(learning.isSafeUrl('https://example.com/course'), false);

console.log('learning resource tests passed');
