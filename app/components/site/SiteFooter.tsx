import { getProfile } from "@/lib/site/data";
import "./site.css";

/* The foot of every page but the film's: one quiet strip under everything.
   What I'm doing now (dated, so it's never read as more current than it is),
   where else to find me, and how the site is made. From
   content/site/profile.yaml; a link that isn't set isn't shown. */

const monthName = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m - 1, 1));
};

export default async function SiteFooter() {
  const { name, now, links } = await getProfile();
  const doing = now ? [...now.doing, ...now.building] : [];
  const elsewhere = [
    { label: links.email, href: `mailto:${links.email}` },
    links.github && { label: "GitHub", href: links.github },
    links.linkedin && { label: "LinkedIn", href: links.linkedin },
  ].filter((l): l is { label: string; href: string } => !!l);

  return (
    <footer className="foot">
      <div className="foot-in">
        {now && (doing.length > 0 || now.open_to) && (
          <p className="foot-now">
            <span className="foot-k">Currently</span>
            <span className="foot-now-t">
              {doing.join("; ")}
              {doing.length > 0 && "."}
              {now.open_to && <em> Open to {now.open_to.replace(/^open to /i, "").replace(/\.$/, "")}.</em>}
              <span className="foot-date"> ({monthName(now.updated)})</span>
            </span>
          </p>
        )}
        <nav className="foot-links" aria-label="Elsewhere">
          {elsewhere.map((l) => (
            <a key={l.href} className="stitch" href={l.href} {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {l.label}
            </a>
          ))}
          <a className="stitch" href="/cv">
            CV
          </a>
          <a className="stitch" href="/making">
            How this site was made
          </a>
        </nav>
        <p className="foot-colophon">
          {name}. Set in DM Serif Display, Newsreader, Space Mono and Caveat; one burgundy ink on one paper, and the only red is the flag.
        </p>
      </div>
    </footer>
  );
}
