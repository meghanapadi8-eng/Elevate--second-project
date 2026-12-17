const assert = require("node:assert/strict");
const exporter = require("../resume-export.js");

const resume = {
  fullName: "Meghana <Rao>", jobTitle: "Product Designer", email: "meghana@example.com", phone: "+91 98765 43210", location: "Bengaluru",
  linkedin: "linkedin.com/in/meghana", website: "https://example.com", summary: "Accessible product designer.",
  experience: [{ role: "Senior Designer", company: "Acme & Co", start: "2022", end: "Present", desc: "- Led design systems\n• Improved accessibility" }],
  education: [{ degree: "B.Des", school: "Design Institute", start: "2018", end: "2022" }],
  skills: ["Figma", "User Research"], projects: [{ name: "Portfolio", link: "https://example.com/work", desc: "Improved case studies" }],
  sectionOrder: ["skills", "summary", "experience", "projects", "education"], sectionVisibility: { projects: false }
};

(async () => {
  const plain = exporter.toPlainText(resume);
  assert.ok(plain.indexOf("SKILLS") < plain.indexOf("PROFESSIONAL SUMMARY"));
  assert.doesNotMatch(plain, /PROJECTS/);
  assert.match(plain, /- Led design systems/);

  const docx = exporter.toDocx(resume);
  assert.equal(docx.type, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  const bytes = new Uint8Array(await docx.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const binary = Buffer.from(bytes).toString("utf8");
  assert.match(binary, /word\/document.xml/);
  assert.match(binary, /Meghana &lt;Rao&gt;/);
  assert.doesNotMatch(binary, /Portfolio/);

  const fragment = exporter.encodeShare(resume);
  assert.match(fragment, /^v1=/);
  const decoded = exporter.decodeShare(fragment);
  assert.equal(decoded.fullName, resume.fullName);
  assert.deepEqual(decoded.sectionOrder, ["skills", "summary", "experience", "education"]);
  assert.equal(decoded.projects.length, 0, "hidden section content must not be included in the share payload");
  assert.throws(() => exporter.decodeShare("#not-valid"), /invalid/);
  assert.throws(() => exporter.encodeShare({ fullName: "A", experience: Array.from({ length: 30 }, (_, index) => ({ role: `Role ${index}`, desc: "x".repeat(4000) })) }), /too large/);
  console.log("resume export tests passed");
})().catch(error => { console.error(error); process.exitCode = 1; });
