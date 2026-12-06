"use client";

/* Take the article away: as a Markdown file (app/blog/[slug]/download), or
   as a PDF through the browser's print dialog, which article.css lays out
   as clean pages. */
export default function ArticleTools({ slug }: { slug: string }) {
  return (
    <div className="art-tools" role="group" aria-label="Download this article">
      <span className="art-tools-k" aria-hidden="true">
        Keep a copy
      </span>
      <a className="art-tool" href={`/blog/${slug}/download`} download={`${slug}.md`}>
        Markdown <span aria-hidden="true">&darr;</span>
      </a>
      <button type="button" className="art-tool" onClick={() => window.print()} title="Opens the print dialog: choose “Save as PDF”">
        PDF <span aria-hidden="true">&darr;</span>
      </button>
    </div>
  );
}
