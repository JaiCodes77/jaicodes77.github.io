import { Contact } from "@/components/Contact";
import { Hero } from "@/components/Hero";
import { Nav } from "@/components/Nav";
import { Projects } from "@/components/Projects";
import { Stage } from "@/components/Stage";
import { About, Work } from "@/components/Work";
import { links } from "@/lib/content";
import { site } from "@/lib/site";

const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Jai Pandey",
  jobTitle: "Software engineer",
  url: site,
  sameAs: [links.linkedin, links.github],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      <Stage />
      <Nav />
      <main>
        <Hero />
        <Projects />
        <Work />
        <About />
        <Contact />
      </main>
    </>
  );
}
