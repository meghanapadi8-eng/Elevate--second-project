const assert = require('node:assert/strict');
const portfolio = require('../portfolio-builder.js');

assert.equal(portfolio.safeUrl('javascript:alert(1)'), '');
assert.equal(portfolio.safeUrl('data:text/html,bad'), '');
assert.equal(portfolio.safeUrl('https://example.com/work'), 'https://example.com/work');
const model = portfolio.derive(
  { headline: 'Engineer <script>', bio: 'Safe & sound', website: 'javascript:bad', skills: ['JavaScript'] },
  { fullName: 'A <B>', email: 'a@example.com', skills: ['JavaScript', 'CSS'], projects: [{ name: '<img src=x>', desc: 'Built it', link: 'https://example.com/project' }], experience: [] }
);
assert.deepEqual(model.skills, ['JavaScript', 'CSS']);
assert.equal(model.website, '');
const html = portfolio.renderHtml(model, { about:true, skills:true, experience:true, projects:true, contact:true });
assert.match(html, /A &lt;B&gt;/);
assert.match(html, /&lt;img src=x&gt;/);
assert.doesNotMatch(html, /javascript:/);
assert.doesNotMatch(html, /<script/i);
assert.match(html, /https:\/\/example.com\/project/);
const hidden = portfolio.renderHtml(model, { about:false, skills:false, experience:false, projects:false, contact:false });
assert.doesNotMatch(hidden, /<h2>Projects/);
console.log('portfolio builder tests passed');
