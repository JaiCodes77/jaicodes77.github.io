import { links, proshort, tools } from "@/lib/content";

export function Work() {
  return (
    <section id="work" className="work">
      <div className="work-top">
        <h2 className="stretch">Proshort</h2>
        <div className="project-text">
          <p>
            Live AI help for sales reps on every call, with the notes and CRM updates done after. I joined as a trainee in June 2025 and I&rsquo;m
            now a software engineer, mostly on the backend.
          </p>
        </div>
      </div>
      <dl className="facts">
        {proshort.map((p) => (
          <div key={p.name}><dt>{p.name}</dt><dd>{p.text}</dd></div>
        ))}
      </dl>
      <p className="aside work-note">The details stay inside the company. I&rsquo;m happy to talk about how I approach the work.</p>
    </section>
  );
}

export function About() {
  return (
    <section id="about" className="about" aria-label="About">
      <p className="about-lead">
        When I finish something hard, I write it down: what broke, what I believed at first, and what turned out to be true. The wrong guesses stay in.
      </p>
      <div className="about-grid">
        <div>
          <h3>Open source</h3>
          <p>
            <a href={links.clawmetry}>Ten merged pull requests</a> in ClawMetry, a dashboard for watching AI agents work. Most of them went into its new React front end.
          </p>
        </div>
        <div>
          <h3>Education</h3>
          <p>Bachelor of Computer Applications, 2022 to 2025, specialising in AI and machine learning.</p>
        </div>
        <div>
          <h3>Speaks</h3>
          <p>English and Hindi.</p>
        </div>
      </div>
      <dl className="tools">
        {tools.map((t) => (
          <div key={t.name}><dt>{t.name}</dt><dd>{t.text}</dd></div>
        ))}
      </dl>
    </section>
  );
}
