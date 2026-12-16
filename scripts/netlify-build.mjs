import { cpSync, copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publish = path.join(root, 'dist');

rmSync(publish, { recursive: true, force: true });
mkdirSync(publish, { recursive: true });

const descriptions = {
  'resume-builder.html': 'Build and export an ATS-friendly resume with guided sections, templates and live preview.',
  'career-advisor.html': 'Explore career directions and create a practical career plan with Elevate.',
  'job-search.html': 'Search relevant job opportunities by role and location and save promising matches.',
  'letter-generator.html': 'Draft professional cover letters and career correspondence using your own experience.',
  'copilot.html': 'Get focused AI assistance for career questions, applications and professional development.',
  'profile.html': 'Manage the profile, skills and preferences used across your Elevate career tools.',
  'dashboard.html': 'Review your resumes, applications and next career actions in one Elevate dashboard.',
  'login.html': 'Sign in to Elevate to synchronize your resumes, applications and career progress.',
  'reset-password.html': 'Choose a new password for your Elevate account.',
  'security.html': 'Review the current status of Elevate services.',
  'career-plan.html': 'Create a practical career plan with milestones and next steps in Elevate.',
  'career-gap.html': 'Compare suggested career skills with evidence in your existing Elevate profile and resume.',
  'portfolio-builder.html': 'Create and download a standalone professional portfolio from your Elevate profile and resume.'
};

function escapeAttribute(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function addDocumentMetadata(name, html) {
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1].replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').trim() || 'Elevate';
  const existingDescription = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i)?.[1];
  const description = existingDescription || descriptions[name] || 'Build a stronger career with Elevate resume, job search and career planning tools.';
  const pageUrl = `https://melevate.netlify.app/${name === 'index.html' ? '' : name}`;
  const tags = [
    existingDescription ? '' : `<meta name="description" content="${escapeAttribute(description)}">`,
    `<link rel="canonical" href="${pageUrl}">`,
    '<link rel="icon" href="favicon.svg" type="image/svg+xml">',
    '<link rel="manifest" href="manifest.webmanifest">',
    '<meta name="theme-color" content="#5b5bd6">',
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="Elevate">`,
    `<meta property="og:title" content="${escapeAttribute(title)}">`,
    `<meta property="og:description" content="${escapeAttribute(description)}">`,
    `<meta property="og:url" content="${pageUrl}">`,
    '<meta property="og:image" content="https://melevate.netlify.app/social-card.svg">',
    '<meta name="twitter:card" content="summary_large_image">'
  ].filter(Boolean).join('');
  return html.replace(/<\/head>/i, `${tags}</head>`);
}

for (const name of readdirSync(root)) {
  if (/\.(html|css|js|json|webmanifest|xml|txt|svg)$/i.test(name)) {
    copyFileSync(path.join(root, name), path.join(publish, name));
  }
}

for (const name of readdirSync(publish).filter((name) => name.endsWith('.html'))) {
  const target = path.join(publish, name);
  writeFileSync(target, addDocumentMetadata(name, readFileSync(target, 'utf8')));
}

cpSync(path.join(root, 'js'), path.join(publish, 'js'), { recursive: true });
