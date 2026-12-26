import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { dbCv } from "./db-store";
import { fileCv } from "./file-store";
import type { CvFile, CvStore } from "./types";

/* Same switch as the article store: Postgres when DATABASE_URL is set, a file
   in content/cv otherwise. */
export const cvStore: CvStore = process.env.DATABASE_URL ? dbCv : fileCv;

export const CV_TAG = "cv-file";

/** whether there's a CV to download, for /cv; kept until I upload or remove one
    (app/studio/cv/file/route.ts) */
export async function getCvFile(): Promise<CvFile | null> {
  "use cache";
  cacheTag(CV_TAG);
  cacheLife("max");
  return cvStore.info();
}

export { CvTableMissingError, type CvFile } from "./types";
