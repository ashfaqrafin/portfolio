/* Images written into a Markdown file as base64 `data:` URIs, as Google Docs,
   Typora and other exporters save them. The site never renders data: URIs
   (Markdown.tsx strips them), and they would swell a body past its limit, so
   the importer uploads each one to the image shelf and swaps in its /media
   link. Both forms are handled:

     ![alt](data:image/jpeg;base64,...)            inline
     ![alt][image1] ... [image1]: <data:image/...>  reference (Google Docs)

   A reference image becomes an inline one and its definition goes. */

const DATA = String.raw`data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+`;
const inlineRe = () => new RegExp(String.raw`!\[([^\]\n]*)\]\(\s*<?(${DATA})>?(\s+"[^"\n]*")?\s*\)`, "gi");
const defRe = () => new RegExp(String.raw`^[ \t]{0,3}\[([^\]\n]+)\]:[ \t]*<?(${DATA})>?[ \t]*(?:\n|$)`, "gim");

export type EmbeddedImage = {
  /** the whole data: URI */
  uri: string;
  /** image/jpeg, image/png, … */
  mime: string;
  /** the first alt text it appears with ("" when none) */
  alt: string;
};

const norm = (label: string) => label.trim().replace(/\s+/g, " ").toLowerCase();
const mimeOf = (uri: string) => {
  const m = uri.slice(5, uri.indexOf(";")).toLowerCase();
  return m === "image/jpg" ? "image/jpeg" : m;
};

/** every distinct embedded image, in order of appearance */
export function embeddedImages(md: string): EmbeddedImage[] {
  const found = new Map<string, EmbeddedImage>();
  const add = (uri: string, alt: string) => {
    if (!found.has(uri)) found.set(uri, { uri, mime: mimeOf(uri), alt: alt.trim() });
  };
  for (const m of md.matchAll(inlineRe())) add(m[2], m[1]);
  for (const m of md.matchAll(defRe())) {
    // the alt text is where the image is used, not where it's defined
    const label = norm(m[1]);
    const use = [...md.matchAll(/!\[([^\]\n]*)\]\[([^\]\n]*)\]/g)].find((u) => norm(u[2] || u[1]) === label);
    add(m[2], use?.[1] ?? "");
  }
  return [...found.values()];
}

/** swap every embedded image for `url(uri)`; null drops that image */
export function replaceEmbeddedImages(md: string, url: (uri: string) => string | null): string {
  const defs = new Map<string, string>();
  let out = md.replace(defRe(), (_m, label: string, uri: string) => {
    defs.set(norm(label), uri);
    return "";
  });
  if (defs.size) {
    const inline = (alt: string, label: string, whole: string) => {
      const uri = defs.get(norm(label));
      if (!uri) return whole;
      const u = url(uri);
      return u ? `![${alt}](${u})` : "";
    };
    // ![alt][label] and ![label][]
    out = out.replace(/!\[([^\]\n]*)\]\[([^\]\n]*)\]/g, (whole, alt: string, label: string) => inline(alt, label || alt, whole));
    // shortcut: ![label] not followed by ( or [
    out = out.replace(/!\[([^\]\n]+)\](?![[(])/g, (whole, label: string) => inline(label, label, whole));
  }
  out = out.replace(inlineRe(), (_m, alt: string, uri: string, title?: string) => {
    const u = url(uri);
    return u ? `![${alt}](${u}${title ?? ""})` : "";
  });
  return out;
}
