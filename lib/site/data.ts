import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { cvSchema, parseSiteFile, profileSchema, voicesSchema, type Cv, type Profile, type Voice } from "./schema.ts";

/* content/site/*.yaml, read once and cached, like the projects: edit and
   redeploy (restart the dev server to see hand edits). A missing voices or CV
   file is an empty one; the profile is required. */

export const SITE_TAG = "site";
const DIR = path.join(process.cwd(), "content", "site");

async function read(name: string): Promise<string | null> {
  try {
    return await readFile(path.join(DIR, name), "utf8");
  } catch {
    return null;
  }
}

export async function getProfile(): Promise<Profile> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("max");
  const text = await read("profile.yaml");
  if (text === null) throw new Error("[site] content/site/profile.yaml is missing");
  return parseSiteFile("profile.yaml", text, profileSchema);
}

export async function getVoices(): Promise<Voice[]> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("max");
  const text = await read("voices.yaml");
  return text === null ? [] : parseSiteFile("voices.yaml", text, voicesSchema).voices;
}

export async function getCv(): Promise<Cv> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife("max");
  const text = await read("cv.yaml");
  return parseSiteFile("cv.yaml", text ?? "", cvSchema);
}
