/** One stored image. Its bytes are WebP, served at /media/<id>.webp. */
export type Asset = {
  id: string;
  /** the uploaded file's name, without extension: a label for the studio */
  name: string;
  width: number;
  height: number;
  /** bytes */
  size: number;
  /** ISO time */
  createdAt: string;
};

export interface AssetStore {
  /** newest first */
  list(): Promise<Asset[]>;
  get(id: string): Promise<{ asset: Asset; data: Buffer } | null>;
  /** idempotent: the id is a content hash, so the same image twice is one asset */
  put(asset: Asset, data: Buffer): Promise<void>;
  remove(id: string): Promise<void>;
}
