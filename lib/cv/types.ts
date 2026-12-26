/** The CV I uploaded, without its bytes. There is one, or none. */
export type CvFile = {
  /** the uploaded file's name: a label for the studio */
  name: string;
  /** bytes */
  size: number;
  /** ISO time */
  uploadedAt: string;
};

export interface CvStore {
  info(): Promise<CvFile | null>;
  read(): Promise<{ file: CvFile; data: Buffer } | null>;
  /** replaces the one before */
  put(file: CvFile, data: Buffer): Promise<void>;
  remove(): Promise<void>;
}

/** The database has no table for the CV yet: `npm run db:migrate` hasn't been run. */
export class CvTableMissingError extends Error {}
