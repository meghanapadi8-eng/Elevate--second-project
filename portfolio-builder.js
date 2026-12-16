(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ElevatePortfolio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const text = value => String(value == null ? '' : value).trim();
  const escapeHtml = value => text(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  function safeUrl(value) {
    try { const url = new URL(text(value)); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; }
    catch (_) { return ''; }
  }
  function derive(profile, resume) {
    profile = profile || {}; resume = resume || {};
    return {
      name: text(resume.fullName) || 'Your name',
      headline: text(profile.headline) || text(resume.jobTitle) || 'Professional portfolio',
      location: text(profile.location) || text(resume.location),
      bio: text(profile.bio) || text(resume.summary),
      email: text(resume.email), phone: text(profile.phone) || text(resume.phone),
      linkedin: safeUrl(text(profile.linkedin) || text(resume.linkedin)),
      website: safeUrl(text(profile.website) || text(resume.website)),
      skills: [...new Set([...(profile.skills || []), ...(resume.skills || [])].map(text).filter(Boolean))],
      experience: (resume.experience || []).map(item => ({ role:text(item.role), company:text(item.company), start:text(item.start), end:text(item.end), desc:text(item.desc) })).filter(item => item.role || item.company || item.desc),
      projects: (resume.projects || []).map(item => ({ name:text(item.name), desc:text(item.desc), link:safeUrl(item.link) })).filter(item => item.name || item.desc)
    };
  }
  function renderHtml(model, visible) {
    visible = visible || { about:true, skills:true, experience:true, projects:true, contact:true };
    const lines = value => escapeHtml(value).replace(/\r?\n/g, '<br>');
    const sections = [];
    if (visible.about && model.bio) sections.push(`<section><h2>About</h2><p>${lines(model.bio)}</p></section>`);
    if (visible.skills && model.skills.length) sections.push(`<section><h2>Skills</h2><ul class="chips">${model.skills.map(skill => `<li>${escapeHtml(skill)}</li>`).join('')}</ul></section>`);
    if (visible.experience && model.experience.length) sections.push(`<section><h2>Experience</h2>${model.experience.map(item => `<article><h3>${escapeHtml(item.role || 'Experience')}${item.company ? ` · ${escapeHtml(item.company)}` : ''}</h3>${item.start || item.end ? `<small>${escapeHtml(item.start)}${item.start && item.end ? ' – ' : ''}${escapeHtml(item.end)}</small>` : ''}${item.desc ? `<p>${lines(item.desc)}</p>` : ''}</article>`).join('')}</section>`);
    if (visible.projects && model.projects.length) sections.push(`<section><h2>Projects</h2>${model.projects.map(item => `<article><h3>${escapeHtml(item.name || 'Project')}</h3>${item.desc ? `<p>${lines(item.desc)}</p>` : ''}${item.link ? `<a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer">View project</a>` : ''}</article>`).join('')}</section>`);
    const contacts = [model.email ? `<a href="mailto:${escapeHtml(model.email)}">${escapeHtml(model.email)}</a>` : '', model.phone ? `<span>${escapeHtml(model.phone)}</span>` : '', model.linkedin ? `<a href="${escapeHtml(model.linkedin)}">LinkedIn</a>` : '', model.website ? `<a href="${escapeHtml(model.website)}">Website</a>` : ''].filter(Boolean);
    if (visible.contact && contacts.length) sections.push(`<section><h2>Contact</h2><div class="contact">${contacts.join('')}</div></section>`);
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(model.name)} — Portfolio</title><style>:root{color-scheme:light dark}*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,sans-serif;line-height:1.65;background:#f7f7fc;color:#20233a}main{max-width:860px;margin:auto;padding:64px 24px}header{padding-bottom:32px;border-bottom:2px solid #6866e9}h1{font-size:clamp(2.3rem,7vw,4.5rem);line-height:1;margin:0}header p{font-size:1.15rem;color:#565b73}.meta{font-size:.9rem}.meta span+span:before{content:' · '}section{margin-top:42px}h2{font-size:.85rem;text-transform:uppercase;letter-spacing:.12em;color:#5653d6}article{padding:16px 0;border-bottom:1px solid #dfe1eb}h3{margin:0 0 5px;font-size:1.05rem}p{white-space:normal}.chips{display:flex;flex-wrap:wrap;gap:8px;padding:0;list-style:none}.chips li{background:#e9e8ff;padding:7px 11px;border-radius:999px;color:#29276b}.contact{display:flex;flex-wrap:wrap;gap:14px}a{color:#4542c7}@media(prefers-color-scheme:dark){body{background:#151623;color:#f3f3fa}header p,h2{color:#b6b5ef}.chips li{background:#29284f;color:#efefff}article{border-color:#34364a}a{color:#aaa8ff}}</style></head><body><main><header><h1>${escapeHtml(model.name)}</h1><p>${escapeHtml(model.headline)}</p>${model.location ? `<div class="meta"><span>${escapeHtml(model.location)}</span></div>` : ''}</header>${sections.join('')}</main></body></html>`;
  }
  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; } catch (_) { return fallback; } }
  function init() {
    const preview = document.getElementById('portfolioPreview'); if (!preview) return;
    const model = derive(read('elevate_profile_cache', {}), read('elevate_resume_data', {}));
    const controls = [...document.querySelectorAll('[data-section]')];
    const visible = () => Object.fromEntries(controls.map(control => [control.dataset.section, control.checked]));
    function render() {
      const doc = preview.contentDocument; doc.open(); doc.write(renderHtml(model, visible())); doc.close();
      document.getElementById('portfolioEmpty').hidden = !!(model.bio || model.skills.length || model.experience.length || model.projects.length);
    }
    controls.forEach(control => control.addEventListener('change', render));
    document.getElementById('downloadPortfolio').addEventListener('click', () => {
      const blob = new Blob([renderHtml(model, visible())], { type:'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = `${(model.name === 'Your name' ? 'elevate' : model.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'elevate'}-portfolio.html`;
      document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    render();
  }
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', init);
  return { derive, renderHtml, safeUrl, escapeHtml };
});
