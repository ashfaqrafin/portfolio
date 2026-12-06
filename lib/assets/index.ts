import "server-only";
import { dbAssets } from "./db-store";
import { fileAssets } from "./file-store";
import type { AssetStore } from "./types";

/* Same switch as the article store: Postgres when DATABASE_URL is set,
   files in content/assets otherwise. */
export const assetStore: AssetStore = process.env.DATABASE_URL ? dbAssets : fileAssets;

export type { Asset, AssetStore } from "./types";
