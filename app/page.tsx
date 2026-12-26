import BlogSection from "./components/blog/BlogSection";
import Crossroads from "./components/crossroads/Crossroads";
import Contact from "./components/contact/Contact";
import Hero from "./components/hero/Hero";
import ProjectsSection from "./components/projects/ProjectsSection";
import ChapterNav from "./components/site/ChapterNav";
import ChapterSeam from "./components/site/ChapterSeam";
import Lookout from "./components/site/Lookout";
import SiteFooter from "./components/site/SiteFooter";
import Voices from "./components/site/Voices";
import Study from "./components/study/Study";
import { getProfile } from "@/lib/site/data";

export default async function Home() {
  const { about, links } = await getProfile();
  // other ways to reach me, under the contact form; a link that isn't set isn't shown
  const direct = [
    { label: links.email, href: `mailto:${links.email}` },
    links.github && { label: "GitHub", href: links.github },
    links.linkedin && { label: "LinkedIn", href: links.linkedin },
    { label: "CV", href: "/cv" },
  ].filter((l): l is { label: string; href: string } => !!l);
  return (
    <>
      <Crossroads />
      <main className="home flex flex-1 flex-col">
        {/* the masthead: at the top of the hero, and at the top of the window all the way down */}
        <ChapterNav />
        <Hero about={about} />
        <ChapterSeam id="blog" no="01" title="Thread board" line="Every lane leaves a thread. Here’s where they all lead.">
          <BlogSection />
        </ChapterSeam>
        <ChapterSeam id="education" no="02" title="Education" side="left" line="Twist three fibres together and the thread holds.">
          <Study />
        </ChapterSeam>
        <ChapterSeam id="projects" no="03" title="Projects" line="Pull a thread long enough and it becomes a thing.">
          <div className="chapter-stack">
            <ProjectsSection />
            <Voices />
          </div>
        </ChapterSeam>
        <ChapterSeam id="contact" no="04" title="Contact" side="left" line="Every thread ends at someone’s door. This one’s mine.">
          <Contact direct={direct} />
        </ChapterSeam>
        {/* the last page, and the door to the world view */}
        <Lookout />
        <SiteFooter />
      </main>
    </>
  );
}
