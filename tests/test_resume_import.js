const assert = require("node:assert/strict");
const importer = require("../resume-import.js");

const text = `Meghana Rao
Product Designer
Bengaluru, India
meghana@example.com
+91 98765 43210
linkedin.com/in/meghana-rao

SUMMARY
Designer focused on accessible SaaS products.

EXPERIENCE
Senior Product Designer
Acme Labs
2022 - Present
- Led design systems for three product teams

EDUCATION
B.Des Interaction Design
Design Institute
2018 - 2022

SKILLS
Figma, User Research, Accessibility

PROJECTS
Portfolio redesign
https://example.com/portfolio
Improved navigation and case-study clarity.`;

(async () => {
  const parsed = importer.extractFromText(text);
  assert.equal(parsed.fullName, "Meghana Rao");
  assert.equal(parsed.jobTitle, "Product Designer");
  assert.equal(parsed.email, "meghana@example.com");
  assert.match(parsed.phone, /98765 43210/);
  assert.equal(parsed.summary, "Designer focused on accessible SaaS products.");
  assert.deepEqual(parsed.skills, ["Figma", "User Research", "Accessibility"]);
  assert.equal(parsed.experience[0].role, "Senior Product Designer");
  assert.equal(parsed.education[0].degree, "B.Des Interaction Design");
  assert.equal(parsed.projects[0].name, "Portfolio redesign");

  assert.throws(() => importer.extractFromText(" \n "), /No readable text/);
  assert.throws(() => importer.validateFile({ name: "resume.txt", size: 10 }), /PDF, DOCX/);
  assert.throws(() => importer.validateFile({ name: "resume.pdf", size: importer.MAX_FILE_SIZE + 1 }), /larger than 5 MB/);
  assert.equal(importer.validateFile({ name: "resume.DOCX", size: 10 }), "docx");

  const json = await importer.parseFile({ name: "resume.json", size: 20, text: async () => JSON.stringify({ resume: { fullName: "JSON User" } }) });
  assert.equal(json.data.fullName, "JSON User");
  const docx = await importer.parseFile({ name: "resume.docx", size: 20, arrayBuffer: async () => new ArrayBuffer(1) }, { mammoth: { extractRawText: async () => ({ value: text, messages: [] }) } });
  assert.equal(docx.source, "DOCX");
  assert.equal(docx.data.fullName, "Meghana Rao");
  await assert.rejects(() => importer.parseFile({ name: "resume.pdf", size: 20, arrayBuffer: async () => new ArrayBuffer(1) }, { pdfjsLib: { getDocument: () => ({ promise: Promise.reject(new Error("encrypted password required")) }) } }), /Password-protected/);

  console.log("resume import tests passed");
})().catch(error => { console.error(error); process.exitCode = 1; });
