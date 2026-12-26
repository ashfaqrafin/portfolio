import { sql } from "drizzle-orm";
import { boolean, check, customType, date, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Connection, Source } from "../blog/types";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/* Mirrors db/migrations/0001_articles.sql and 0005_sources_assets.sql. The SQL files are the source of truth for the database. */
export const articles = pgTable(
  "articles",
  {
    slug: text("slug").primaryKey(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    date: date("date", { mode: "string" }).notNull(),
    readMins: integer("read_mins").notNull(),
    topic: text("topic").notNull(),
    tags: text("tags").array().notNull().default(sql`'{}'`),
    connectsTo: jsonb("connects_to").$type<Connection[]>().notNull().default(sql`'[]'`),
    featured: boolean("featured").notNull().default(false),
    status: text("status").notNull(),
    body: text("body").notNull(),
    sources: jsonb("sources").$type<Source[]>().notNull().default(sql`'[]'`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("articles_status_date_idx").on(t.status, t.date),
    check("articles_status_check", sql`${t.status} in ('draft','published')`),
  ],
);

export type ArticleRow = typeof articles.$inferSelect;

/* Mirrors db/migrations/0002_messages.sql and 0003_message_reply_via.sql. */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    name: text("name").notNull().default(""),
    via: text("via").notNull(),
    reply: text("reply").notNull(),
    message: text("message").notNull(),
  },
  (t) => [index("messages_created_idx").on(t.createdAt), check("messages_via_check", sql`${t.via} in ('email','whatsapp','social','linkedin')`)],
);

/* Mirrors db/migrations/0005_sources_assets.sql: images for articles, already resized to WebP. */
export const assets = pgTable(
  "assets",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull().default(""),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("assets_created_idx").on(t.createdAt)],
);

/* Mirrors db/migrations/0008_cv_file.sql: the CV visitors download, one row. */
export const cvFile = pgTable(
  "cv_file",
  {
    id: integer("id").primaryKey(),
    name: text("name").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("cv_file_id_check", sql`${t.id} = 1`)],
);
