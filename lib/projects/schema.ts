import { z } from "zod";
import { slugSchema } from "../blog/schema.ts";
import { ROOMS } from "./rooms.ts";
import { STATUSES } from "./status.ts";

/* One strict schema for every project file in content/projects/. */

const YEAR_RE = /^\d{4}(?: ?[–-] ?(?:\d{4}|now))?$/;

export const projectLinkSchema = z.strictObject({
  label: z.string().trim().min(1).max(24),
  // only plain web links: no javascript:, data: or relative URLs on a public page
  href: z.url({ protocol: /^https?$/, hostname: z.regexes.domain }),
});

export const projectPhotoSchema = z.strictObject({
  /** a file in public/projects/<slug>/, given from the site's root: /projects/<slug>/front.jpg */
  src: z.string().regex(/^\/projects\/[a-z0-9-]+\/[\w.-]+\.(?:jpe?g|png|webp)$/i, "a file in public/projects/<slug>/: /projects/<slug>/name.jpg"),
  /** what's in it, for someone who can't see it */
  alt: z.string().trim().min(1, "required").max(200),
  caption: z.string().trim().max(140).optional(),
});

export const projectSchema = z.strictObject({
  slug: slugSchema,
  title: z.string().trim().min(1, "required").max(60),
  tagline: z.string().trim().min(1, "required").max(140),
  /** "2026", "2024 – 2025" or "2025 – now" */
  year: z.string().trim().regex(YEAR_RE, "a year, or a range like 2024 – 2025"),
  /** what kind of work it is: "University project", "Personal tool" … */
  kind: z.string().trim().min(1).max(40),
  /** the stamp on the drawing; leave it out for no stamp */
  status: z.enum(STATUSES).optional(),
  role: z.string().trim().max(60).optional(),
  stack: z
    .array(z.string().trim().min(1).max(30))
    .max(10, "at most 10 materials")
    .refine((s) => new Set(s).size === s.length, "duplicate material")
    .default([]),
  /** the live site: it runs on the screen in the project's room. https only: a secure page can't show anything else */
  site: z.url({ protocol: /^https$/, hostname: z.regexes.domain }).optional(),
  /** how its room is furnished; leave it out to have one picked */
  room: z.enum(ROOMS).optional(),
  links: z.array(projectLinkSchema).max(4, "at most 4 links").default([]),
  /** photographs of the real thing (a garment, a pattern, a toile): public/projects/<slug>/…, shown on the project's page */
  photos: z.array(projectPhotoSchema).max(12, "at most 12 photos").default([]),
  /** lower comes first */
  order: z.number().int().min(0).max(999).default(100),
  draft: z.boolean().default(false),
  /** plain text: blank lines split paragraphs, lines starting "- " make a list */
  body: z.string().max(4000),
});

export type ProjectInput = z.infer<typeof projectSchema>;
