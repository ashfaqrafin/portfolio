/* Shapes shared by the store, the graph, the board and the studio.
   Kept free of runtime imports so plain `node` can load the pure modules. */

export type Topic = "tailoring" | "fashion" | "unified" | "linux" | "economics" | "geopolitics";
export type ThreadKind = "series" | "builds-on";
export type Status = "draft" | "published";

export type Connection = {
  slug: string;
  kind: ThreadKind;
  note?: string;
};

/** A reference the article draws on. Numbered in order; the body cites one as [n](#src-n). */
export type Source = {
  title: string;
  /** http(s) only */
  url?: string;
  /** author, publisher or site */
  by?: string;
  note?: string;
};

export type Article = {
  slug: string;
  title: string;
  excerpt: string;
  /** YYYY-MM-DD */
  date: string;
  readMins: number;
  topic: Topic;
  tags: string[];
  connectsTo: Connection[];
  featured: boolean;
  status: Status;
  body: string;
  sources: Source[];
};

/** An article without its body or sources: what the board and the graph need. */
export type ArticleMeta = Omit<Article, "body" | "sources">;

export type EdgeKind = ThreadKind | "topic";

/** A thread. Always runs from the newer article (`from`) to the older one (`to`). */
export type Edge = {
  from: string;
  to: string;
  kind: EdgeKind;
  weight: number;
  note?: string;
  /** tags both articles carry (topic threads, and as extra context on explicit ones) */
  shared: string[];
};

export type Graph = {
  edges: Edge[];
  /** slugs with no thread at all */
  loose: string[];
};
