import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const cdpPort = Number(process.env.ELEVATE_CDP_PORT || 9223);
const appUrl = 'http://127.0.0.1:8080/resume-builder.html';
const apiUrl = 'http://127.0.0.1:8000';
const artifactDir = path.resolve('.test-artifacts', `resume-e2e-${Date.now()}`);
await mkdir(artifactDir, { recursive: true });

async function waitFor(fn, message, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await fn();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(message);
}

const version = await waitFor(async () => {
  try { return await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json(); } catch { return null; }
}, 'Edge DevTools endpoint did not start');

const socket = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
let sequence = 0;
const pending = new Map();
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (!message.id || !pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++sequence;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const attached = await send('Target.attachToTarget', { targetId, flatten: true });
const sessionId = attached.sessionId;
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Network.clearBrowserCache', {}, sessionId);
await send('Storage.clearDataForOrigin', { origin: 'http://127.0.0.1:8080', storageTypes: 'all' }, sessionId);
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: artifactDir, eventsEnabled: true });

const evaluate = async expression => {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || 'Browser evaluation failed');
  return result.result.value;
};
const navigate = async url => {
  await send('Page.navigate', { url }, sessionId);
  await waitFor(() => evaluate('document.readyState === "complete"'), `Page did not load: ${url}`);
};

const email = `resume-e2e-${Date.now()}@example.com`;
const registrationResponse = await fetch(`${apiUrl}/auth/register`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Resume Test Candidate', email, password: 'temporary-test-password-123' })
});
if (!registrationResponse.ok) throw new Error(`Registration failed: ${registrationResponse.status}`);
const registration = await registrationResponse.json();
const authHeaders = { Authorization: `Bearer ${registration.token}` };

const testResume = {
  id: `e2e_${Date.now()}`,
  fullName: 'Resume Test Candidate', jobTitle: 'Salesforce Administrator', email,
  phone: '+91 90000 00000', location: 'Visakhapatnam',
  linkedin: 'linkedin.com/in/test-candidate', website: 'github.com/test-candidate', summary: '',
  experience: [{ role: 'Salesforce Administrator Intern', company: 'Example Learning Lab', start: '2025', end: 'Present', desc: 'Configured test workflows and documented user requirements.' }],
  education: [{ degree: 'Bachelor of Arts', school: 'Example Open University', start: '2022', end: '2025' }],
  skills: ['Salesforce', 'CRM', 'Flow Builder', 'Reports', 'Data Management', 'HTML'],
  projects: [{ name: 'Salesforce CRM Practice Project', link: 'github.com/test-candidate/crm-project', desc: 'Built a practice CRM configuration using sample records.' }],
  template: 'modern', targetJobDescription: 'Salesforce Administrator role requiring CRM, Flow Builder, reports, dashboards and data management.',
  sectionOrder: ['summary', 'experience', 'education', 'skills', 'projects'],
  sectionVisibility: { summary: true, experience: true, education: true, skills: true, projects: true }
};

const results = {};
try {
  await navigate(appUrl);
  await evaluate(`localStorage.setItem('elevate_auth_token', ${JSON.stringify(registration.token)}); localStorage.setItem('elevate_auth_user', ${JSON.stringify(JSON.stringify(registration.user))}); localStorage.setItem('elevate_resume_data', ${JSON.stringify(JSON.stringify(testResume))}); location.reload(); true`);
  await waitFor(() => evaluate('document.readyState === "complete" && document.querySelector("#resumePaper")?.textContent.includes("Resume Test Candidate")'), 'Resume preview did not render');

  results.livePreview = await evaluate(`({
    name: document.querySelector('#resumePaper .rz-name')?.textContent,
    role: document.querySelector('#resumePaper .rz-title')?.textContent,
    template: document.querySelector('#resumePaper')?.className,
    skills: document.querySelectorAll('#resumePaper .rz-skill-row span').length,
    score: document.querySelector('#atsScoreValue')?.textContent || ''
  })`);

  await evaluate(`document.querySelector('[data-ai-summary]').click(); true`);
  try {
    results.aiSummary = await waitFor(() => evaluate(`(() => { const value=document.querySelector('#summary')?.value?.trim(); return value ? value : ''; })()`), 'AI summary was not generated', 50000);
  } catch {
    results.aiSummary = false;
    results.aiError = await evaluate(`document.querySelector('.builder-toast')?.textContent?.trim() || 'AI summary unavailable'`);
  }
  results.scoreAfterSummary = await evaluate(`document.querySelector('#atsScoreValue')?.textContent || ''`);

  await evaluate(`document.querySelector('[data-tpl="executive"]').click(); true`);
  results.templateAfterSwitch = await waitFor(() => evaluate(`document.querySelector('#resumePaper')?.classList.contains('executive') ? document.querySelector('#resumePaper').className : ''`), 'Executive template did not apply');

  await new Promise(resolve => setTimeout(resolve, 1200));
  const resumesResponse = await fetch(`${apiUrl}/resumes`, { headers: authHeaders });
  const resumes = await resumesResponse.json();
  results.cloudSaved = resumesResponse.ok && resumes.resumes?.some(item => item.data?.fullName === testResume.fullName && item.data?.template === 'executive');

  await navigate('http://127.0.0.1:8080/dashboard.html');
  await waitFor(() => evaluate(`document.querySelector('#savedResumes')?.textContent === '1'`), 'Dashboard did not show the cloud-saved resume');
  results.dashboard = await evaluate(`({
    completion: document.querySelector('#completionScore')?.textContent,
    ats: document.querySelector('#atsScore')?.textContent,
    savedResumes: document.querySelector('#savedResumes')?.textContent,
    resumeListed: document.querySelector('#resumeList')?.textContent.includes('Resume Test Candidate')
  })`);
  if (results.dashboard.ats !== `${results.scoreAfterSummary}/100`) throw new Error(`Dashboard ATS ${results.dashboard.ats} did not match builder ATS ${results.scoreAfterSummary}/100`);
  await navigate(appUrl);
  await waitFor(() => evaluate(`document.querySelector('#resumePaper')?.classList.contains('executive')`), 'Resume Builder did not restore the saved template');

  await evaluate(`document.querySelector('#downloadDocxBtn').click(); document.querySelector('#downloadTextBtn').click(); true`);
  results.downloadFiles = await waitFor(async () => {
    const files = await readdir(artifactDir);
    return files.some(file => file.endsWith('.docx')) && files.some(file => file.endsWith('.txt')) ? files : null;
  }, 'DOCX and text downloads did not complete');

  const pdf = await send('Page.printToPDF', { printBackground: true, paperWidth: 8.27, paperHeight: 11.69, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 }, sessionId);
  const pdfPath = path.join(artifactDir, 'resume-test-executive.pdf');
  await writeFile(pdfPath, Buffer.from(pdf.data, 'base64'));
  results.pdf = { path: pdfPath, bytes: Buffer.byteLength(pdf.data, 'base64'), template: await evaluate(`document.querySelector('#resumePaper').className`) };

  results.pageErrors = await evaluate(`window.__e2eErrors || []`);
} finally {
  await fetch(`${apiUrl}/auth/account`, { method: 'DELETE', headers: authHeaders }).catch(() => {});
  await send('Target.closeTarget', { targetId }).catch(() => {});
  socket.close();
}

console.log(JSON.stringify({ artifactDir, results }, null, 2));
