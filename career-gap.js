(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ElevateCareerGap = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const text = value => String(value == null ? '' : value).trim();
  const normalize = value => text(value).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9+#]+/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = value => normalize(value).split(' ').filter(token => token.length > 1);

  function skillMatches(skill, value) {
    const wanted = normalize(skill);
    const actual = normalize(value);
    if (!wanted || !actual) return false;
    if (actual === wanted || actual.includes(wanted) || wanted.includes(actual)) return true;
    const actualTokens = new Set(tokens(actual));
    const wantedTokens = tokens(wanted).filter(token => !['and', 'fundamentals', 'basics', 'for', 'version', 'control'].includes(token));
    const aliases = {
      programming: ['programming', 'javascript', 'python', 'typescript', 'coding'],
      js: ['js', 'javascript'], javascript: ['js', 'javascript'],
      cloud: ['cloud', 'aws', 'azure', 'gcp'],
      visualisation: ['visualisation', 'visualization'],
      project: ['project', 'projects']
    };
    return wantedTokens.some(token => (aliases[token] || [token]).some(alias => actualTokens.has(alias)));
  }

  function evidenceText(profile, resume) {
    return [
      profile && profile.bio,
      resume && resume.summary,
      ...((resume && resume.experience) || []).flatMap(item => [item.role, item.company, item.desc]),
      ...((resume && resume.projects) || []).flatMap(item => [item.name, item.desc])
    ].map(text).filter(Boolean).join(' ');
  }

  function analyze(input) {
    const profile = input && input.profile || {};
    const resume = input && input.resume || {};
    const career = input && input.career || {};
    const targetRole = text(profile.preferences && profile.preferences.role) || text(resume.jobTitle) || text((career.roles || [])[0]) || text(career.title);
    const required = [...new Set((career.skills || []).map(text).filter(Boolean))];
    const listed = [...(profile.skills || []), ...(resume.skills || [])].map(text).filter(Boolean);
    const proof = evidenceText(profile, resume);
    const items = required.map(skill => {
      const isListed = listed.some(value => skillMatches(skill, value));
      const hasProof = skillMatches(skill, proof);
      const status = !isListed ? 'missing-skill' : hasProof ? 'evidenced' : 'missing-proof';
      const action = status === 'missing-skill'
        ? `Validate whether ${skill} is required for ${targetRole || 'your target role'}, then learn it and add it only after you can demonstrate it.`
        : status === 'missing-proof'
          ? `Add a truthful project or experience example showing how you used ${skill}; include the task and result you actually achieved.`
          : `Keep the ${skill} example specific and current in your resume or portfolio.`;
      return { skill, status, action };
    });
    return {
      targetRole,
      sources: {
        target: text(profile.preferences && profile.preferences.role) ? 'Profile preference' : text(resume.jobTitle) ? 'Resume target' : targetRole ? 'Career assessment' : 'Not available',
        skills: required.length ? 'Career assessment' : 'Not available',
        evidence: proof ? 'Profile bio, resume summary, experience and projects' : 'No narrative evidence found'
      },
      items,
      counts: {
        missingSkill: items.filter(item => item.status === 'missing-skill').length,
        missingProof: items.filter(item => item.status === 'missing-proof').length,
        evidenced: items.filter(item => item.status === 'evidenced').length
      }
    };
  }

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; }
    catch (_) { return fallback; }
  }

  function init() {
    const output = document.getElementById('gapResults');
    if (!output) return;
    const result = analyze({
      profile: read('elevate_profile_cache', {}),
      resume: read('elevate_resume_data', {}),
      career: read('elevateCareerResult', {})
    });
    const role = document.getElementById('gapTargetRole');
    const source = document.getElementById('gapSource');
    role.textContent = result.targetRole || 'No target role yet';
    source.textContent = `Target: ${result.sources.target} · Skills: ${result.sources.skills}`;
    ['missingSkill', 'missingProof', 'evidenced'].forEach(key => {
      const node = document.getElementById(key + 'Count');
      if (node) node.textContent = String(result.counts[key]);
    });
    if (!result.targetRole || !result.items.length) {
      output.replaceChildren();
      const empty = document.createElement('div');
      empty.className = 'tool-empty';
      const title = document.createElement('h2'); title.textContent = 'Add career evidence to begin';
      const copy = document.createElement('p'); copy.textContent = 'Complete the Career Advisor and set a target role in your profile or resume. Elevate will then compare suggested skills with evidence you already provided.';
      const link = document.createElement('a'); link.className = 'btn btn-primary'; link.href = 'career-advisor.html'; link.textContent = 'Open Career Advisor';
      empty.append(title, copy, link); output.append(empty); return;
    }
    output.replaceChildren(...result.items.map(item => {
      const card = document.createElement('article'); card.className = `gap-card ${item.status}`;
      const badge = document.createElement('span'); badge.className = 'gap-status';
      badge.textContent = item.status === 'missing-skill' ? 'Skill not listed' : item.status === 'missing-proof' ? 'Proof not found' : 'Evidence found';
      const heading = document.createElement('h2'); heading.textContent = item.skill;
      const copy = document.createElement('p'); copy.textContent = item.action;
      card.append(badge, heading, copy); return card;
    }));
  }

  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', init);
  return { analyze, normalize, skillMatches, evidenceText };
});
