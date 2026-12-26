import "server-only";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CvFile, CvStore } from "./types";

/* content/cv/cv.pdf, with its details beside it in cv.json. For local
   development and self-hosting, like the article files next door. */

const DIR = path.join(process.cwd(), "content", "cv");
const PDF = path.join(DIR, "cv.pdf");
const META = path.join(DIR, "cv.json");

const missing = (err: unknown) => (err as NodeJS.ErrnoException).code === "ENOENT";

async function atomicWrite(file: string, data: string | Buffer) {
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

async function info(): Promise<CvFile | null> {
  try {
    const m = JSON.parse(await readFile(META, "utf8")) as Partial<CvFile>;
    return { name: String(m.name ?? "cv.pdf"), size: Number(m.size), uploadedAt: String(m.uploadedAt ?? "") };
  } catch (err) {
    if (missing(err) || err instanceof SyntaxError) return null;
    throw err;
  }
}

export const fileCv: CvStore = {
  info,
  async read() {
    const file = await info();
    if (!file) return null;
    try {
      return { file, data: await readFile(PDF) };
    } catch (err) {
      if (missing(err)) return null;
      throw err;
    }
  },
  async put(file, data) {
    await mkdir(DIR, { recursive: true });
    // the PDF first, then its details: a CV that's offered always has its bytes
    await atomicWrite(PDF, data);
    await atomicWrite(META, JSON.stringify(file, null, 2) + "\n");
  },
  async remove() {
    for (const f of [META, PDF]) {
      try {
        await unlink(f);
      } catch (err) {
        if (!missing(err)) throw err;
      }
    }
  },
};
