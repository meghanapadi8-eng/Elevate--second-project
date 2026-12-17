(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ElevateLearningResources = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CATALOG = Object.freeze([
    {
      id: 'mdn-javascript', patterns: [/programming.*(?:js|javascript)/i, /javascript/i, /frontend/i],
      title: 'Dynamic scripting with JavaScript', provider: 'MDN Web Docs', level: 'Beginner', cost: 'Free learning material',
      url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting',
      topics: 'JavaScript fundamentals and browser scripting'
    },
    {
      id: 'python-tutorial', patterns: [/python/i],
      title: 'The Python Tutorial', provider: 'Python Software Foundation', level: 'Beginner with programming basics', cost: 'Free documentation',
      url: 'https://docs.python.org/3/tutorial/index.html',
      topics: 'Python language concepts and practical examples'
    },
    {
      id: 'git-book', patterns: [/git/i, /version control/i],
      title: 'Pro Git book', provider: 'Git', level: 'Beginner to intermediate', cost: 'Free online book',
      url: 'https://git-scm.com/book/en/v2',
      topics: 'Git basics, branching, remotes, and collaboration'
    },
    {
      id: 'azure-fundamentals', patterns: [/cloud/i, /azure/i, /aws/i],
      title: 'Azure Fundamentals learning path', provider: 'Microsoft Learn', level: 'Beginner', cost: 'Free learning material',
      url: 'https://learn.microsoft.com/en-us/training/paths/microsoft-azure-fundamentals-describe-cloud-concepts/',
      topics: 'Cloud concepts, service models, and shared responsibility'
    },
    {
      id: 'figma-beginners', patterns: [/figma/i, /prototyp/i],
      title: 'Figma Design for beginners', provider: 'Figma Learn', level: 'Beginner', cost: 'Free course; free Starter plan supported',
      url: 'https://help.figma.com/hc/en-us/sections/30880632542743',
      topics: 'Figma basics, components, auto layout, and prototyping'
    },
    {
      id: 'material-design', patterns: [/ui\/?ux/i, /typography/i, /colou?r theory/i, /design systems?/i],
      title: 'Material Design foundations', provider: 'Google Material Design', level: 'Beginner to intermediate', cost: 'Free documentation',
      url: 'https://m3.material.io/foundations',
      topics: 'Accessible interface, color, typography, and system foundations'
    },
    {
      id: 'hubspot-marketing', patterns: [/digital marketing/i, /marketing/i],
      title: 'Digital Marketing course', provider: 'HubSpot Academy', level: 'Beginner', cost: 'Free course',
      url: 'https://academy.hubspot.com/courses/digital-marketing',
      topics: 'Digital strategy, content, SEO, email, and social media'
    },
    {
      id: 'pmi-kickoff', patterns: [/project management/i],
      title: 'KICKOFF project management course', provider: 'Project Management Institute', level: 'Beginner', cost: 'Free course',
      url: 'https://www.pmi.org/kickoff',
      topics: 'Project setup, agile and predictive approaches, and practical templates'
    },
    {
      id: 'postgresql-tutorial', patterns: [/sql/i, /database/i],
      title: 'PostgreSQL tutorial', provider: 'PostgreSQL Global Development Group', level: 'Beginner', cost: 'Free documentation',
      url: 'https://www.postgresql.org/docs/current/tutorial.html',
      topics: 'Relational concepts and hands-on SQL queries'
    },
    {
      id: 'excel-help', patterns: [/excel/i, /spreadsheet/i],
      title: 'Excel help & learning', provider: 'Microsoft Support', level: 'Beginner to intermediate', cost: 'Free learning material',
      url: 'https://support.microsoft.com/en-us/excel',
      topics: 'Formulas, data analysis, formatting, and PivotTables'
    },
    {
      id: 'tableau-learning', patterns: [/data visuali[sz]ation/i],
      title: 'Learn Tableau for free', provider: 'Tableau', level: 'Beginner', cost: 'Free training material',
      url: 'https://www.tableau.com/learn',
      topics: 'Data visualization, analytics, and step-by-step beginner videos'
    },
    {
      id: 'openstax-statistics', patterns: [/statistics/i, /statistical/i],
      title: 'Introductory Statistics 2e', provider: 'OpenStax at Rice University', level: 'Beginner', cost: 'Free web textbook and PDF',
      url: 'https://openstax.org/books/introductory-statistics-2e/pages/preface',
      topics: 'Descriptive statistics, probability, inference, and worked examples'
    }
  ]);

  const normalize = value => String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bjs\b/g, 'javascript')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  function isSafeUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && CATALOG.some(item => new URL(item.url).hostname === url.hostname);
    } catch {
      return false;
    }
  }

  function isKnownSkill(gap, knownSkills) {
    const target = normalize(gap);
    return knownSkills.some(value => {
      const known = normalize(value);
      const targetWords = target.split(' ');
      const knownWords = known.split(' ');
      return known && (known === target
        || (known.length >= 4 && target.includes(known))
        || (target.length >= 4 && known.includes(target))
        || (knownWords.length === 1 && known.length >= 3 && targetWords.includes(known)));
    });
  }

  function findResource(skill) {
    return CATALOG.find(item => item.patterns.some(pattern => pattern.test(String(skill || '')))) || null;
  }

  function recommend({ careerResult = {}, profileSkills = [], resumeSkills = [] } = {}) {
    const suggested = Array.isArray(careerResult.skills) ? careerResult.skills.filter(skill => typeof skill === 'string' && skill.trim()) : [];
    const known = [...(Array.isArray(profileSkills) ? profileSkills : []), ...(Array.isArray(resumeSkills) ? resumeSkills : [])];
    const seenSkills = new Set();
    const gaps = suggested.filter(skill => {
      const key = normalize(skill);
      if (!key || seenSkills.has(key) || isKnownSkill(skill, known)) return false;
      seenSkills.add(key);
      return true;
    });
    const recommendations = [];
    const unsupported = [];
    const usedResources = new Set();
    gaps.forEach(skill => {
      const resource = findResource(skill);
      if (!resource || !isSafeUrl(resource.url)) {
        unsupported.push(skill);
        return;
      }
      if (usedResources.has(resource.id)) return;
      usedResources.add(resource.id);
      recommendations.push({
        ...resource,
        skill,
        reason: `Suggested because your career result lists “${skill}” as a skill to build.`
      });
    });
    return { gaps, recommendations, unsupported };
  }

  return { catalog: CATALOG, normalize, isSafeUrl, findResource, recommend };
});
