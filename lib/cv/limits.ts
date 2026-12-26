/* What the CV upload accepts, shared by the studio (browser) and the server.
   Kept free of runtime imports. */

/** one upload request must stay under Vercel's 4.5 MB request cap */
export const CV_MAX_BYTES = 4_000_000;
export const CV_URL = "/cv/download";

const latin = new TextDecoder("latin1");

/** Why these bytes aren't a PDF worth keeping, or null when they are. The name
    and the type a browser sends prove nothing, so this reads the file itself:
    its header, and the end mark a cut-off upload hasn't got. */
export function pdfProblem(bytes: Uint8Array): string | null {
  if (!latin.decode(bytes.subarray(0, 1024)).includes("%PDF-")) return "That file isn’t a PDF.";
  if (!latin.decode(bytes.subarray(-2048)).includes("%%EOF")) return "That PDF is cut short. Export it again and retry.";
  return null;
}

/** the uploaded file's name, as a label for the studio: no control characters, at most 120 characters */
export const cvLabel = (filename: string) =>
  filename
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "cv.pdf";

/** what a visitor's copy is called, whatever the upload was: "Ashfaq-Khan-Rafin-CV.pdf" */
export const cvDownloadName = (person: string) =>
  `${person
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")}-CV.pdf`.replace(/^-/, "");

/** "840 KB", "2.3 MB" */
export const fileSize = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);
