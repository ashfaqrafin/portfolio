import { getProjects } from "@/lib/projects/data";
import House from "../house/House";

/* content/projects/*.md (and their .svg logos), read and cached on the server. */
export default async function ProjectsSection() {
  // the case studies stay on the server: the house only needs to know there's one
  const projects = (await getProjects()).map((p) => {
    const { caseStudy, ...sheet } = p;
    void caseStudy;
    return sheet;
  });
  return <House projects={projects} />;
}
