import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { cvFile } from "../db/schema";
import { CvTableMissingError, type CvFile, type CvStore } from "./types";

/* Postgres: one row, the PDF in a bytea column. Asking about it never reads
   the bytes.

   The table comes with migration 0008. Until that has been run the site has no
   CV to offer, which is not an error: the pages build and /cv keeps its "Save
   as PDF". Only an upload has to say what's missing. */

const ONE = 1;
const META = { name: cvFile.name, size: cvFile.size, uploadedAt: cvFile.uploadedAt };
const toFile = (r: { name: string; size: number; uploadedAt: Date }): CvFile => ({ name: r.name, size: r.size, uploadedAt: r.uploadedAt.toISOString() });

/** Postgres' undefined_table, as drizzle wraps it or bare */
function noTable(err: unknown): boolean {
  for (let e = err as { code?: unknown; cause?: unknown } | undefined; e; e = e.cause as typeof e) if (e.code === "42P01") return true;
  return false;
}
async function orNone<T>(query: Promise<T[]>): Promise<T | null> {
  try {
    return (await query)[0] ?? null;
  } catch (err) {
    if (noTable(err)) return null;
    throw err;
  }
}

export const dbCv: CvStore = {
  async info() {
    const row = await orNone(getDb().select(META).from(cvFile).where(eq(cvFile.id, ONE)).limit(1).execute());
    return row && toFile(row);
  },
  async read() {
    const row = await orNone(
      getDb()
        .select({ ...META, data: cvFile.data })
        .from(cvFile)
        .where(eq(cvFile.id, ONE))
        .limit(1)
        .execute(),
    );
    return row && { file: toFile(row), data: row.data };
  },
  async put(file, data) {
    const row = { name: file.name, size: file.size, data, uploadedAt: new Date(file.uploadedAt) };
    try {
      await getDb()
        .insert(cvFile)
        .values({ id: ONE, ...row })
        .onConflictDoUpdate({ target: cvFile.id, set: row });
    } catch (err) {
      if (noTable(err)) throw new CvTableMissingError("The database has no place for a CV yet. Run “npm run db:migrate” once, then upload it again.");
      throw err;
    }
  },
  async remove() {
    try {
      await getDb().delete(cvFile).where(eq(cvFile.id, ONE));
    } catch (err) {
      if (!noTable(err)) throw err;
    }
  },
};
