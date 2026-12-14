(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ElevateResumeExport = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SHARE_VERSION = 1;
  const MAX_SHARE_FRAGMENT = 18000;
  const SECTION_LABELS = { summary: "Professional Summary", experience: "Experience", education: "Education", skills: "Skills", projects: "Projects" };
  const SECTION_KEYS = Object.keys(SECTION_LABELS);

  function clean(value) { return String(value == null ? "" : value).replace(/\r\n?/g, "\n").trim(); }
  function lines(value) { return clean(value).split(/\n+/).map(line => line.replace(/^[-•*]\s*/, "").trim()).filter(Boolean); }
  function orderedSections(resume) {
    const incoming = Array.isArray(resume.sectionOrder) ? resume.sectionOrder.filter(key => SECTION_KEYS.includes(key)) : [];
    return [...new Set([...incoming, ...SECTION_KEYS])].filter(key => resume.sectionVisibility?.[key] !== false);
  }
  function safeResume(resume) {
    const list = (value, fields) => (Array.isArray(value) ? value : []).slice(0, 30).map(item => Object.fromEntries(fields.map(field => [field, clean(item?.[field]).slice(0, 4000)])));
    return {
      fullName: clean(resume.fullName).slice(0, 160), jobTitle: clean(resume.jobTitle).slice(0, 160),
      email: clean(resume.email).slice(0, 254), phone: clean(resume.phone).slice(0, 80), location: clean(resume.location).slice(0, 200),
      linkedin: clean(resume.linkedin).slice(0, 500), website: clean(resume.website).slice(0, 500), summary: clean(resume.summary).slice(0, 4000),
      experience: list(resume.experience, ["role", "company", "start", "end", "desc"]),
      education: list(resume.education, ["degree", "school", "start", "end"]),
      skills: (Array.isArray(resume.skills) ? resume.skills : []).slice(0, 100).map(clean).filter(Boolean).map(item => item.slice(0, 100)),
      projects: list(resume.projects, ["name", "link", "desc"]),
      sectionOrder: orderedSections(resume)
    };
  }
  function dateRange(item) { return [clean(item.start), clean(item.end)].filter(Boolean).join(" - "); }
  function sectionBlocks(input) {
    const resume = safeResume(input);
    return {
      summary: resume.summary ? [{ kind: "paragraph", text: resume.summary }] : [],
      experience: resume.experience.filter(item => item.role || item.company || item.desc).flatMap(item => [
        { kind: "entry", text: [item.role, item.company].filter(Boolean).join(" | "), date: dateRange(item) },
        ...lines(item.desc).map(text => ({ kind: "bullet", text }))
      ]),
      education: resume.education.filter(item => item.degree || item.school).map(item => ({ kind: "entry", text: [item.degree, item.school].filter(Boolean).join(" | "), date: dateRange(item) })),
      skills: resume.skills.length ? [{ kind: "paragraph", text: resume.skills.join(", ") }] : [],
      projects: resume.projects.filter(item => item.name || item.desc).flatMap(item => [
        { kind: "entry", text: [item.name, item.link].filter(Boolean).join(" | ") },
        ...lines(item.desc).map(text => ({ kind: "bullet", text }))
      ])
    };
  }
  function toPlainText(input) {
    const resume = safeResume(input), blocks = sectionBlocks(resume), output = [];
    if (resume.fullName) output.push(resume.fullName);
    if (resume.jobTitle) output.push(resume.jobTitle);
    const contact = [resume.email, resume.phone, resume.location, resume.linkedin, resume.website].filter(Boolean);
    if (contact.length) output.push(contact.join(" | "));
    for (const key of resume.sectionOrder) {
      if (!blocks[key]?.length) continue;
      output.push("", SECTION_LABELS[key].toUpperCase());
      for (const block of blocks[key]) output.push(block.kind === "bullet" ? `- ${block.text}` : [block.text, block.date].filter(Boolean).join(" | "));
    }
    return output.join("\n").trim() + "\n";
  }

  function xml(value) { return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]); }
  function paragraph(text, style, bullet) {
    const properties = style ? `<w:pStyle w:val="${style}"/>` : "";
    return `<w:p>${properties ? `<w:pPr>${properties}</w:pPr>` : ""}<w:r><w:t xml:space="preserve">${bullet ? "• " : ""}${xml(text)}</w:t></w:r></w:p>`;
  }
  function documentXml(input) {
    const resume = safeResume(input), blocks = sectionBlocks(resume), body = [];
    if (resume.fullName) body.push(paragraph(resume.fullName, "Name"));
    if (resume.jobTitle) body.push(paragraph(resume.jobTitle, "Subtitle"));
    const contact = [resume.email, resume.phone, resume.location, resume.linkedin, resume.website].filter(Boolean);
    if (contact.length) body.push(paragraph(contact.join(" | ")));
    for (const key of resume.sectionOrder) {
      if (!blocks[key]?.length) continue;
      body.push(paragraph(SECTION_LABELS[key], "Heading1"));
      for (const block of blocks[key]) body.push(paragraph([block.text, block.date].filter(Boolean).join(" | "), block.kind === "entry" ? "Entry" : "", block.kind === "bullet"));
    }
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join("")}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr></w:body></w:document>`;
  }
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
    return (crc ^ 0xffffffff) >>> 0;
  }
  function u16(value) { return [value & 255, (value >>> 8) & 255]; }
  function u32(value) { return [...u16(value), ...u16(value >>> 16)]; }
  function createZip(files) {
    const encoder = new TextEncoder(), local = [], central = [];
    let offset = 0;
    for (const [name, content] of Object.entries(files)) {
      const filename = encoder.encode(name), data = encoder.encode(content), crc = crc32(data);
      const header = new Uint8Array([0x50,0x4b,0x03,0x04,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(filename.length),0,0]);
      local.push(header, filename, data);
      central.push(new Uint8Array([0x50,0x4b,0x01,0x02,20,0,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(filename.length),0,0,0,0,0,0,0,0,0,0,0,0,...u32(offset)]), filename);
      offset += header.length + filename.length + data.length;
    }
    const centralSize = central.reduce((sum, part) => sum + part.length, 0), count = Object.keys(files).length;
    const end = new Uint8Array([0x50,0x4b,0x05,0x06,0,0,0,0,...u16(count),...u16(count),...u32(centralSize),...u32(offset),0,0]);
    return new Blob([...local, ...central, end], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  function toDocx(input) {
    return createZip({
      "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
      "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      "word/_rels/document.xml.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      "word/styles.xml": '<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="20"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Name"><w:name w:val="Name"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:rPr><w:b/><w:sz w:val="23"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="23"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Entry"><w:name w:val="Entry"/><w:rPr><w:b/></w:rPr></w:style></w:styles>',
      "word/document.xml": documentXml(input)
    });
  }
  function utf8ToBase64Url(text) {
    const bytes = new TextEncoder().encode(text); let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    const value = typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
    return value.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function base64UrlToUtf8(value) {
    const normal = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = typeof atob === "function" ? atob(normal) : Buffer.from(normal, "base64").toString("binary");
    return new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
  }
  function encodeShare(input) {
    const snapshot = safeResume(input);
    for (const key of SECTION_KEYS) {
      if (snapshot.sectionOrder.includes(key)) continue;
      if (key === "summary") snapshot.summary = "";
      else snapshot[key] = [];
    }
    const fragment = `v${SHARE_VERSION}=${utf8ToBase64Url(JSON.stringify(snapshot))}`;
    if (fragment.length > MAX_SHARE_FRAGMENT) throw new Error("This resume is too large for a private share link. Shorten long descriptions and try again.");
    return fragment;
  }
  function decodeShare(fragment) {
    const match = String(fragment || "").replace(/^#/, "").match(/^v1=([A-Za-z0-9_-]+)$/);
    if (!match) throw new Error("This resume link is missing or invalid.");
    const parsed = JSON.parse(base64UrlToUtf8(match[1]));
    const explicitOrder = Array.isArray(parsed.sectionOrder) ? parsed.sectionOrder.filter(key => SECTION_KEYS.includes(key)) : SECTION_KEYS;
    const sanitized = safeResume({ ...parsed, sectionVisibility: Object.fromEntries(SECTION_KEYS.map(key => [key, explicitOrder.includes(key)])) });
    sanitized.sectionOrder = explicitOrder;
    return sanitized;
  }
  return { MAX_SHARE_FRAGMENT, SECTION_LABELS, safeResume, orderedSections, sectionBlocks, toPlainText, toDocx, encodeShare, decodeShare };
});
