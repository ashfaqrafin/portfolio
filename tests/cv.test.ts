import assert from "node:assert/strict";
import { test } from "node:test";
import { cvDownloadName, cvLabel, fileSize, pdfProblem } from "../lib/cv/limits.ts";

/* The CV upload: what counts as a PDF, and what the files are called. */

const bytes = (s: string) => new TextEncoder().encode(s);

test("a PDF is known by its own header and end mark, not its name", () => {
  assert.equal(pdfProblem(bytes("%PDF-1.7\n1 0 obj\n%%EOF\n")), null);
  // both allowed for by the format's readers: junk before the header, and after the end mark
  assert.equal(pdfProblem(bytes(`${" ".repeat(200)}%PDF-1.4\nx\n%%EOF${"\0".repeat(500)}`)), null);
  assert.match(pdfProblem(bytes("")) ?? "", /isn’t a PDF/);
  assert.match(pdfProblem(bytes("<html><script>alert(1)</script>%%EOF")) ?? "", /isn’t a PDF/);
  assert.match(pdfProblem(bytes(`${"x".repeat(3000)}%PDF-1.7 %%EOF`)) ?? "", /isn’t a PDF/);
  assert.match(pdfProblem(bytes(`%PDF-1.7\n${"x".repeat(5000)}`)) ?? "", /cut short/);
});

test("the upload's name is a label; the visitor's copy is named after me", () => {
  assert.equal(cvLabel("  My CV\n(final)  v3.pdf "), "My CV (final) v3.pdf");
  assert.equal(cvLabel("\u0000"), "cv.pdf");
  assert.equal(cvLabel("a".repeat(300)).length, 120);
  assert.equal(cvDownloadName("Ashfaq Khan Rafin"), "Ashfaq-Khan-Rafin-CV.pdf");
  assert.equal(cvDownloadName('Zoë "Z" O\'Neil\r\n'), "Zoe-Z-ONeil-CV.pdf");
  assert.equal(cvDownloadName("রাফিন"), "CV.pdf");
});

test("sizes read as people say them", () => {
  assert.deepEqual([12, 840_200, 2_340_000].map(fileSize), ["1 KB", "840 KB", "2.3 MB"]);
});
