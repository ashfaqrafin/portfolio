import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { assetStore } from "@/lib/assets";
import { isOwner } from "@/lib/auth/guard";
import { isValidSlug } from "@/lib/blog/schema";
import { store } from "@/lib/store";
import Editor from "../Editor";

async function EditEditor({ params }: { params: PageProps<"/studio/[slug]">["params"] }) {
  const { slug } = await params;
  if (!(await isOwner())) redirect(`/signin?callbackUrl=/studio/${isValidSlug(slug) ? slug : ""}`); // gate 2
  // all at once: one wait for the database, not one after another
  const [article, all, assets] = await Promise.all([store.get(slug, { includeDrafts: true }), store.listMeta({ includeDrafts: true }), assetStore.list()]);
  if (!article) notFound();
  const others = all.filter((a) => a.slug !== slug);
  return <Editor mode="edit" initial={article} others={others} assets={assets} />;
}

export default function EditArticlePage({ params }: PageProps<"/studio/[slug]">) {
  return (
    <Suspense fallback={<p className="st-loading">Unfolding the pattern&hellip;</p>}>
      <EditEditor params={params} />
    </Suspense>
  );
}
