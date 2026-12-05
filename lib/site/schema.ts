import { parse } from "yaml";
import { z } from "zod";

/* The site's own words about me, in content/site/: who I am (profile.yaml),
   what others say (voices.yaml) and the CV (cv.yaml). Strict schemas, so a
   typo fails the build instead of quietly leaving something out. Nothing here
   reads files: see data.ts. Every section is optional where it can be, and an
   empty one isn't shown, so nothing is ever filled in for me. */

const line = (max: number) => z.string().trim().min(1).max(max);
const webLink = z.url({ protocol: /^https?$/, hostname: z.regexes.domain });
/** "2026-11": the month a note was last true */
const month = z
  .union([z.string(), z.date()])
  .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 7) : v.trim()))
  .pipe(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "a month, like 2026-11"));

export const profileSchema = z.strictObject({
  name: line(80),
  /** a sentence or two: under the headline on the home page, and at the top of the CV */
  about: line(400),
  /** "Currently", in the footer */
  now: z
    .strictObject({
      updated: month,
      doing: z.array(line(140)).max(4).default([]),
      building: z.array(line(140)).max(4).default([]),
      open_to: line(160).optional(),
    })
    .optional(),
  links: z.strictObject({
    email: z.email(),
    github: webLink.optional(),
    linkedin: webLink.optional(),
  }),
});
export type Profile = z.infer<typeof profileSchema>;

export const voicesSchema = z.strictObject({
  voices: z
    .array(
      z.strictObject({
        quote: line(400),
        name: line(80),
        /** who they are to me: "Professor, Microeconomics"; "Client"; "Teammate on Quorum" */
        role: line(100),
      }),
    )
    .max(6)
    .default([]),
});
export type Voice = z.infer<typeof voicesSchema>["voices"][number];

const entry = z.strictObject({
  what: line(140),
  where: line(100).optional(),
  when: line(40).optional(),
  notes: z.array(line(240)).max(6).default([]),
});
export const cvSchema = z.strictObject({
  education: z.array(entry).max(6).default([]),
  experience: z.array(entry).max(10).default([]),
  awards: z.array(entry).max(10).default([]),
  /** spoken languages, if you want them on it */
  languages: z.array(line(60)).max(6).default([]),
});
export type CvEntry = z.infer<typeof entry>;
export type Cv = z.infer<typeof cvSchema>;

/** parse one YAML file against its schema, naming the file in the error */
export function parseSiteFile<S extends z.ZodType>(name: string, text: string, schema: S): z.infer<S> {
  const res = schema.safeParse(parse(text) ?? {});
  if (!res.success) {
    const issues = res.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    throw new Error(`[site] content/site/${name} is invalid: ${issues}`);
  }
  return res.data;
}
