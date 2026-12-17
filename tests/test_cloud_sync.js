const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const storage = new Map();
const context = {
  window: { ElevateAuth: { token: () => null, user: () => ({ id: 7 }) } },
  localStorage: {
    getItem: key => storage.has(key) ? storage.get(key) : null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  },
  document: {}, JSON, Object, Array, Set, Map
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('js/cloud-sync.js', 'utf8'), context);
const sync = context.window.ElevateCloudSync;

const cloudPreferred = sync.mergeKeyed(
  [{ jobKey: 'dev|acme', status: 'Applied' }, { jobKey: 'qa|acme' }],
  [{ jobKey: 'dev|acme', status: 'Interview' }],
  false
);
assert.equal(cloudPreferred.length, 2);
assert.equal(cloudPreferred.find(item => item.jobKey === 'dev|acme').status, 'Interview');

const localPreferred = sync.mergeKeyed(
  [{ jobKey: 'dev|acme', status: 'Applied' }],
  [{ jobKey: 'dev|acme', status: 'Interview' }],
  true
);
assert.equal(localPreferred[0].status, 'Applied');

assert.deepEqual(
  JSON.parse(JSON.stringify(sync.mergeObject({ headline: 'Local', location: '' }, { headline: 'Cloud', location: 'Pune' }, false))),
  { headline: 'Cloud', location: 'Pune' }
);
assert.deepEqual(
  JSON.parse(JSON.stringify(sync.mergeObject({ headline: 'Local', location: '' }, { headline: 'Cloud', location: 'Pune' }, true))),
  { headline: 'Local', location: 'Pune' }
);

sync.writeLocal({
  profile: { headline: 'Developer' },
  resumes: [{ id: 'resume-1', fullName: 'Asha' }],
  jobs: [{ id: 'job-1', title: 'Engineer' }],
  applications: [{ jobKey: 'job-1', status: 'Applied' }],
  career: { roles: ['Engineer'] },
  letters: [{ name: 'Engineer letter' }]
});
assert.equal(JSON.parse(storage.get('elevate_resume_data')).id, 'resume-1');
assert.equal(JSON.parse(storage.get('elevate_saved_resumes')).length, 1);
assert.equal(JSON.parse(storage.get('elevateApplications'))[0].status, 'Applied');
assert.equal(JSON.parse(storage.get('elevateCareerResult')).roles[0], 'Engineer');

const distinct = sync.mergeKeyed(
  [{ id: 'one', title: 'Engineer', company: 'Acme' }],
  [{ id: 'two', title: 'Engineer', company: 'Acme' }],
  false
);
assert.equal(distinct.length, 2, 'provider IDs keep otherwise similar jobs distinct');

console.log('cloud sync tests passed');
