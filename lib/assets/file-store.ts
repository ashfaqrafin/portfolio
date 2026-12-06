import "server-only";
import { mkdir, readdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ASSET_ID_RE } from "./limits";
import type { Asset, AssetStore } from "./types";

/* content/assets/<id>.webp, with its details beside it in <id>.json. For local
   development and self-hosting, like the article files next door. */

const DIR = path.join(process.cwd(), "content", "assets");

function fileFor(id: string, ext: "webp" | "json") {
  if (!ASSET_ID_RE.test(id)) throw new Error("[assets] invalid id");
  const file = path.resolve(DIR, `${id}.${ext}`);
  if (path.dirname(file) !== DIR) throw new Error("[assets] path escapes the assets directory");
  return file;
}

const missing = (err: unknown) => (err as NodeJS.ErrnoException).code === "ENOENT";

async function readMeta(id: string): Promise<Asset | null> {
  try {
    const m = JSON.parse(await readFile(fileFor(id, "json"), "utf8")) as Partial<Asset>;
    return { id, name: String(m.name ?? ""), width: Number(m.width), height: Number(m.height), size: Number(m.size), createdAt: String(m.createdAt ?? "") };
  } catch (err) {
    if (missing(err) || err instanceof SyntaxError) return null;
    throw err;
  }
}

async function atomicWrite(file: string, data: string | Buffer) {
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

export const fileAssets: AssetStore = {
  async list() {
    let names: string[];
    try {
      names = await readdir(DIR);
    } catch (err) {
      if (missing(err)) return [];
      throw err;
    }
    const ids = names.filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5)).filter((id) => ASSET_ID_RE.test(id));
    const all = (await Promise.all(ids.map(readMeta))).filter((a): a is Asset => a !== null);
    return all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  },
  async get(id) {
    if (!ASSET_ID_RE.test(id)) return null;
    const asset = await readMeta(id);
    if (!asset) return null;
    try {
      return { asset, data: await readFile(fileFor(id, "webp")) };
    } catch (err) {
      if (missing(err)) return null;
      throw err;
    }
  },
  async put(asset, data) {
    await mkdir(DIR, { recursive: true });
    if (await readMeta(asset.id)) return;
    // the image first, then its details: a listed asset always has its bytes
    await atomicWrite(fileFor(asset.id, "webp"), data);
    const meta = { name: asset.name, width: asset.width, height: asset.height, size: asset.size, createdAt: asset.createdAt };
    await atomicWrite(fileFor(asset.id, "json"), JSON.stringify(meta, null, 2) + "\n");
  },
  async remove(id) {
    for (const ext of ["json", "webp"] as const) {
      try {
        await unlink(fileFor(id, ext));
      } catch (err) {
        if (!missing(err)) throw err;
      }
    }
  },
};
