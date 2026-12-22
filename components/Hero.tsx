import { Lettering } from "./Lettering";

// The first line lights up as you do what it says.
const lines: [string, string?][][] = [
  [["Press,", "press"], ["hold,", "hold"], ["let", "go"], ["go.", "go"]],
  ["Most", "of", "what", "I", "build", "for", "myself", "works", "that", "way."].map((w) => [w]),
];

export function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-pin">
        <h1 className="sr-only">Jai Pandey, software engineer</h1>
        <div className="hero-name" data-stone="hero">
          <Lettering word="jai" />
          <Lettering word="pandey" className="wide-only" />
          <Lettering word="pan" className="narrow-only" />
          <Lettering word="dey" className="narrow-only" />
        </div>
        <div className="hero-intro">
          <p>
            I&rsquo;m a software engineer in India. At my current company I work mostly on the backend. In my own time I build
            desktop apps, agents and a small world for them to live in. You can try most of it here.
          </p>
          <p className="hero-hint">
            <span>Try dragging the black hole over my name.</span>
            <span>You can throw it, too. It always comes back.</span>
          </p>
        </div>
        <p className="hero-statement">
          {lines.map((line, l) => (
            <span className="line" key={l}>
              {line.map(([word, part], i) => (
                <span key={i}>
                  <span className="word" data-part={part} style={{ "--i": l * lines[0].length + i } as React.CSSProperties}>{word}</span>{" "}
                </span>
              ))}
            </span>
          ))}
        </p>
        <div className="grip" data-grip aria-hidden="true" />
      </div>
    </section>
  );
}
