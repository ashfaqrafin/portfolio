import { getProjects } from "@/lib/projects/data";
import SketchBook from "./SketchBook";

/* content/projects/*.md (and their .svg logos), read and cached on the server. */
export default async function ProjectsSection() {
  // the case studies stay on the server: the pad only needs to know there's one
  const projects = (await getProjects()).map((p) => {
    const { caseStudy, ...sheet } = p;
    void caseStudy;
    return sheet;
  });
  return <SketchBook projects={projects} />;
}
