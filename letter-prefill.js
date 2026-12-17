(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ElevateLetterPrefill = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const text = value => typeof value === "string" ? value.trim() : "";

  function resumeName(resume) {
    return text(resume?.fullName) || text(resume?.personal?.fullName) || text(resume?.personalInfo?.fullName) || text(resume?.name);
  }

  function factualPoints(resume) {
    const points = [];
    const summary = text(resume?.summary) || text(resume?.personal?.summary) || text(resume?.personalInfo?.summary);
    if (summary) points.push(summary);
    const skills = Array.isArray(resume?.skills) ? resume.skills.map(text).filter(Boolean) : [];
    if (skills.length) points.push(`Skills: ${skills.slice(0, 8).join(", ")}`);
    return points;
  }

  function build(job, resume) {
    const hasJob = job && typeof job === "object";
    const hasResume = resume && typeof resume === "object";
    return {
      name: hasResume ? resumeName(resume) : "",
      organisation: hasJob ? text(job.company) : "",
      role: hasJob ? text(job.title) : "",
      points: hasResume ? factualPoints(resume).join(", ") : "",
      hasJob: Boolean(hasJob && (text(job.title) || text(job.company))),
      hasResume: Boolean(hasResume && (resumeName(resume) || factualPoints(resume).length))
    };
  }

  function uniqueResumes(current, saved) {
    const list = [];
    const seen = new Set();
    [current, ...(Array.isArray(saved) ? saved : [])].forEach(resume => {
      if (!resume || typeof resume !== "object") return;
      const key = text(resume.id) || text(resume.serverId) || JSON.stringify([resumeName(resume), text(resume.jobTitle)]);
      if (seen.has(key)) return;
      seen.add(key);
      list.push(resume);
    });
    return list;
  }

  return { build, factualPoints, resumeName, uniqueResumes };
});
