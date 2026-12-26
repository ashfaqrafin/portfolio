import { redirect } from "next/navigation";
import { Suspense } from "react";
import { isOwner } from "@/lib/auth/guard";
import { cvStore } from "@/lib/cv";
import { cvDownloadName } from "@/lib/cv/limits";
import { getProfile } from "@/lib/site/data";
import CvForm from "./CvForm";

async function Gate() {
  if (!(await isOwner())) redirect("/signin?callbackUrl=/studio/cv"); // gate 2
  const [file, { name }] = await Promise.all([cvStore.info(), getProfile()]);
  return <CvForm file={file} downloadName={cvDownloadName(name)} />;
}

export default function StudioCvPage() {
  return (
    <section className="sheet st-sheet" aria-labelledby="st-cv-h">
      <div className="st-head">
        <div>
          <p className="st-kicker">The studio &middot; upload</p>
          <h1 className="st-h1" id="st-cv-h">
            CV
          </h1>
        </div>
      </div>
      <Suspense fallback={<p className="st-loading">Opening the drawer&hellip;</p>}>
        <Gate />
      </Suspense>
    </section>
  );
}
