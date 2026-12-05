import { parse } from "yaml";
import { z } from "zod";

/* A project's case study: content/projects/cases/<slug>.md, the drafting file
   behind the sketchbook page. Markdown (the articles' renderer), with a little
   frontmatter. A draft stays off the site; so does a project with none. No
   path handling here: see data.ts. */

export const caseSchema = z
  .strictObject({
    /** true keeps it off the site while it's being written */
    draft: z.boolean().default(false),
    body: z.string().trim().max(24000),
  })
  .refine((c) => c.draft || c.body.length > 0, { message: "a published case study has nothing in it", path: ["body"] });
export type CaseStudy = z.infer<typeof caseSchema>;

const FRONT = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

/** Drops every heading with nothing under it: a section still to be written
   isn't shown as an empty heading. A heading counts as written if anything
   but blank lines follows it before the next heading at its level or above,
   including a written subsection. Fenced code is left alone. */
export function dropEmptySections(md: string): string {
  let lines = md.split(/\r?\n/);
  const level = (l: string) => /^(#{1,6})\s/.exec(l)?.[1].length ?? 0;
  for (let changed = true; changed; ) {
    changed = false;
    let fenced = false;
    const fence = lines.map((l) => (/^\s*(```|~~~)/.test(l) ? (fenced = !fenced, true) : fenced));
    for (let i = 0; i < lines.length; i++) {
      const n = fence[i] ? 0 : level(lines[i]);
      if (!n) continue;
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const next = j < lines.length && !fence[j] ? level(lines[j]) : 0;
      if (j >= lines.length || (next && next <= n)) {
        lines = [...lines.slice(0, i), ...lines.slice(j)];
        changed = true;
        break;
      }
    }
  }
  return lines.join("\n");
}

export function parseCaseFile(slug: string, text: string): CaseStudy {
  const m = FRONT.exec(text);
  const fm = m ? ((parse(m[1]) ?? {}) as Record<string, unknown>) : {};
  // writing prompts left in a draft are HTML comments: never shown; nor is a section still empty
  const body = dropEmptySections((m ? m[2] : text).replace(/<!--[\s\S]*?-->/g, ""));
  const res = caseSchema.safeParse({ ...fm, body });
  if (!res.success) {
    const issues = res.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    throw new Error(`[projects] cases/${slug}.md is invalid: ${issues}`);
  }
  return res.data;
}
