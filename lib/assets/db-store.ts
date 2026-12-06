import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "../db";
import { assets } from "../db/schema";
import { ASSET_ID_RE } from "./limits";
import type { Asset, AssetStore } from "./types";

/* Postgres: the WebP bytes in a bytea column. Listing never reads them. */

const META = {
  id: assets.id,
  name: assets.name,
  width: assets.width,
  height: assets.height,
  size: assets.size,
  createdAt: assets.createdAt,
};

const toAsset = (r: { id: string; name: string; width: number; height: number; size: number; createdAt: Date }): Asset => ({
  ...r,
  createdAt: r.createdAt.toISOString(),
});

export const dbAssets: AssetStore = {
  async list() {
    const rows = await getDb().select(META).from(assets).orderBy(desc(assets.createdAt));
    return rows.map(toAsset);
  },
  async get(id) {
    if (!ASSET_ID_RE.test(id)) return null;
    const [row] = await getDb().select().from(assets).where(eq(assets.id, id)).limit(1);
    if (!row) return null;
    const { data, ...meta } = row;
    return { asset: toAsset(meta), data };
  },
  async put(asset, data) {
    await getDb()
      .insert(assets)
      .values({ id: asset.id, name: asset.name, width: asset.width, height: asset.height, size: asset.size, data })
      .onConflictDoNothing({ target: assets.id });
  },
  async remove(id) {
    if (!ASSET_ID_RE.test(id)) return;
    await getDb().delete(assets).where(eq(assets.id, id));
  },
};
