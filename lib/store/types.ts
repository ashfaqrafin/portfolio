import type { Article, ArticleMeta } from "../blog/types";

export type ReadOpts = { includeDrafts: boolean };

/** Everything the app needs from storage. Public routes always pass `includeDrafts: false`. */
export interface ArticleStore {
  list(opts: ReadOpts): Promise<Article[]>;
  /** the same list without the text or references: all a list, the board or the thread rules need */
  listMeta(opts: ReadOpts): Promise<ArticleMeta[]>;
  get(slug: string, opts: ReadOpts): Promise<Article | null>;
  upsert(article: Article): Promise<void>;
  remove(slug: string): Promise<void>;
}
