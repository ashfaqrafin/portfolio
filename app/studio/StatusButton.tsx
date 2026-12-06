"use client";

import { useFormStatus } from "react-dom";

/** Publish a draft, or take a published piece off the site, from the studio's list; asks first. */
export default function StatusButton({ title, to }: { title: string; to: "draft" | "published" }) {
  const { pending } = useFormStatus();
  const publish = to === "published";
  return (
    <button
      type="submit"
      className={`st-link ${publish ? "st-publish" : ""}`.trim()}
      disabled={pending}
      data-testid={publish ? "publish" : "unpublish"}
      onClick={(e) => {
        const ask = publish
          ? `Publish “${title}”? It goes on the board and the site straight away.`
          : `Take “${title}” off the site? It becomes a draft only you can see.`;
        if (!window.confirm(ask)) e.preventDefault();
      }}
    >
      {pending ? (publish ? "Publishing…" : "Unpublishing…") : publish ? "Publish" : "Unpublish"}
    </button>
  );
}
