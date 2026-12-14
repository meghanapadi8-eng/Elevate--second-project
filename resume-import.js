(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ElevateResumeImport = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_FILE_SIZE = 5 * 1024 * 1024;
  const SECTION = /^(professional\s+)?(summary|profile|objective|experience|employment|work experience|education|skills|technical skills|projects?|certifications?)\s*:?​?$/i;
  const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
  const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/;
  const LINKEDIN = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w%-]+\/?/i;
  const URL = /(?:https?:\/\/|www\.)[^\s<>]+/i;

  function clean(value) { return String(value || "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim(); }
  function sectionName(line) {
    const match = clean(line).match(SECTION);
    if (!match) return "";
    const name = match[2].toLowerCase();
    if (["profile", "objective"].includes(name)) return "summary";
    if (["employment", "work experience"].includes(name)) return "experience";
    if (name === "technical skills") return "skills";
    if (name.startsWith("project")) return "projects";
    return name;
  }
  function splitSections(lines) {
    const sections = { header: [] };
    let current = "header";
    lines.forEach(line => {
      const next = sectionName(line);
      if (next) { current = next; sections[current] ||= []; }
      else if (clean(line)) (sections[current] ||= []).push(clean(line));
    });
    return sections;
  }
  function parseEntries(lines, kind) {
    if (!lines?.length) return [];
    const groups = [];
    let group = [];
    lines.forEach(line => {
      if (/^[•*\-–—]\s+/.test(line) || (!group.length || group.length < 4)) group.push(line);
      else { groups.push(group); group = [line]; }
    });
    if (group.length) groups.push(group);
    return groups.slice(0, 12).map(parts => {
      const title = clean(parts[0]);
      const second = clean(parts[1]);
      const dates = parts.find(p => /(?:19|20)\d{2}|present|current/i.test(p)) || "";
      const description = parts.filter(p => p !== parts[0] && p !== parts[1] && p !== dates).join("\n").replace(/^[•*\-–—]\s*/gm, "");
      if (kind === "education") return { degree: title, school: second, start: "", end: clean(dates) };
      if (kind === "projects") return { name: title, link: parts.find(p => URL.test(p)) || "", desc: clean(description || second) };
      return { role: title, company: second, start: "", end: clean(dates), desc: clean(description) };
    }).filter(entry => Object.values(entry).some(Boolean));
  }
  function extractFromText(text) {
    const lines = String(text || "").replace(/\r/g, "").split("\n").map(clean).filter(Boolean);
    if (!lines.length) throw new Error("No readable text was found in this file.");
    const sections = splitSections(lines);
    const header = sections.header || [];
    const allText = lines.join("\n");
    const email = allText.match(EMAIL)?.[0] || "";
    const phone = allText.match(PHONE)?.[0] || "";
    const linkedin = allText.match(LINKEDIN)?.[0] || "";
    const urls = lines.flatMap(line => line.match(new RegExp(URL.source, "ig")) || []);
    const website = urls.find(url => !/linkedin\.com/i.test(url)) || "";
    const identity = header.filter(line => !EMAIL.test(line) && !PHONE.test(line) && !URL.test(line));
    const skillsText = (sections.skills || []).join(", ");
    const skills = [...new Set(skillsText.split(/[,;|•·\n]/).map(clean).filter(item => item && item.length <= 50))].slice(0, 40);
    return {
      fullName: identity[0] || "",
      jobTitle: identity[1] || "",
      email, phone,
      location: identity[2] || "",
      linkedin, website,
      summary: (sections.summary || []).join(" "),
      experience: parseEntries(sections.experience, "experience"),
      education: parseEntries(sections.education, "education"),
      skills,
      projects: parseEntries(sections.projects, "projects")
    };
  }
  function validateFile(file) {
    if (!file) throw new Error("Choose a resume file to import.");
    if (file.size > MAX_FILE_SIZE) throw new Error("That file is larger than 5 MB.");
    const ext = file.name.toLowerCase().split(".").pop();
    if (!["json", "pdf", "docx"].includes(ext)) throw new Error("Choose a PDF, DOCX, or Elevate JSON file.");
    return ext;
  }
  async function parseFile(file, dependencies) {
    const ext = validateFile(file);
    if (ext === "json") {
      const parsed = JSON.parse(await file.text());
      const resume = parsed.resume || parsed;
      if (!resume || typeof resume !== "object" || Array.isArray(resume)) throw new Error("This is not a valid Elevate resume file.");
      return { data: resume, source: "Elevate JSON" };
    }
    const buffer = await file.arrayBuffer();
    if (ext === "docx") {
      if (!dependencies?.mammoth) throw new Error("DOCX import is unavailable. Check your connection and try again.");
      const result = await dependencies.mammoth.extractRawText({ arrayBuffer: buffer });
      return { data: extractFromText(result.value), source: "DOCX", warnings: result.messages || [] };
    }
    if (!dependencies?.pdfjsLib) throw new Error("PDF import is unavailable. Check your connection and try again.");
    try {
      const pdf = await dependencies.pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
      const pages = [];
      for (let pageNumber = 1; pageNumber <= Math.min(pdf.numPages, 20); pageNumber++) {
        const content = await (await pdf.getPage(pageNumber)).getTextContent();
        pages.push(content.items.map(item => item.str).join("\n"));
      }
      return { data: extractFromText(pages.join("\n")), source: "PDF", warnings: pdf.numPages > 20 ? ["Only the first 20 pages were read."] : [] };
    } catch (error) {
      if (/password/i.test(error?.name || "") || /password|encrypted/i.test(error?.message || "")) throw new Error("Password-protected PDFs cannot be imported. Remove the password and try again.");
      throw new Error("This PDF could not be read. If it is a scan, copy its text into the editor instead.");
    }
  }
  return { MAX_FILE_SIZE, extractFromText, parseFile, validateFile };
});
