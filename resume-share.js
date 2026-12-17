(() => {
  "use strict";
  const root = document.getElementById("sharedResume");
  const text = (tag, value, className) => { const node = document.createElement(tag); node.textContent = value; if (className) node.className = className; return node; };
  const safeLink = value => {
    const raw = String(value || "").trim(); if (!raw) return null;
    try { const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); if (!["http:", "https:"].includes(url.protocol)) return null; return url.href; } catch (_) { return null; }
  };
  const bullets = value => String(value || "").split(/\n+/).map(line => line.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
  const heading = label => text("h2", label);
  function addEntry(section, title, date, description, link) {
    const article = document.createElement("div"); article.className = "entry";
    const head = document.createElement("div"); head.className = "entry-head";
    const strong = text("strong", title || "");
    if (link) { const anchor = document.createElement("a"); anchor.href = link; anchor.rel = "noopener noreferrer"; anchor.textContent = title || link; strong.replaceChildren(anchor); }
    head.append(strong); if (date) head.append(text("span", date, "date")); article.append(head);
    const items = bullets(description); if (items.length) { const list = document.createElement("ul"); items.forEach(item => list.append(text("li", item))); article.append(list); }
    section.append(article);
  }
  function render(resume) {
    root.replaceChildren();
    const header = document.createElement("div"); header.append(text("h1", resume.fullName || "Shared resume")); if (resume.jobTitle) header.append(text("p", resume.jobTitle, "role"));
    const contact = document.createElement("div"); contact.className = "contact";
    [resume.email, resume.phone, resume.location].filter(Boolean).forEach(value => contact.append(text("span", value)));
    [[resume.linkedin, "LinkedIn"], [resume.website, "Website"]].forEach(([value, label]) => { const href = safeLink(value); if (!href) return; const link = document.createElement("a"); link.href = href; link.rel = "noopener noreferrer"; link.textContent = `${label}: ${value}`; contact.append(link); });
    if (contact.childNodes.length) header.append(contact); root.append(header);
    for (const key of resume.sectionOrder) {
      const section = document.createElement("section"); section.append(heading(window.ElevateResumeExport.SECTION_LABELS[key]));
      if (key === "summary" && resume.summary) section.append(text("p", resume.summary));
      if (key === "experience") resume.experience.filter(item => item.role || item.company || item.desc).forEach(item => addEntry(section, [item.role, item.company].filter(Boolean).join(" | "), [item.start, item.end].filter(Boolean).join(" - "), item.desc));
      if (key === "education") resume.education.filter(item => item.degree || item.school).forEach(item => addEntry(section, [item.degree, item.school].filter(Boolean).join(" | "), [item.start, item.end].filter(Boolean).join(" - ")));
      if (key === "skills" && resume.skills.length) { const skills = document.createElement("div"); skills.className = "skills"; resume.skills.forEach(skill => skills.append(text("span", skill))); section.append(skills); }
      if (key === "projects") resume.projects.filter(item => item.name || item.desc).forEach(item => addEntry(section, item.name, "", item.desc, safeLink(item.link)));
      if (section.childNodes.length > 1) root.append(section);
    }
    document.title = `${resume.fullName || "Shared Resume"} | Elevate`;
  }
  try { render(window.ElevateResumeExport.decodeShare(location.hash)); }
  catch (error) { root.replaceChildren(text("p", error.message || "This resume link could not be opened.", "status error")); }
})();
