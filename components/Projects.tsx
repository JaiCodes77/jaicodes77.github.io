import type { ReactNode } from "react";
import { links, more } from "@/lib/content";
import { Glance } from "./demos/Glance";
import { Jeco } from "./demos/Jeco";
import { Jistory } from "./demos/Jistory";
import { MiniJira } from "./demos/MiniJira";
import { ProxyJump } from "./demos/ProxyJump";
import { Yappie } from "./demos/Yappie";
import { Office } from "./Office";
import { Rooms } from "./Rooms";

function Project({ name, stack, href, children, demo, side }: { side?: boolean; name: string; stack: string; href: string; children: ReactNode; demo: ReactNode }) {
  return (
    <article className="project" data-side={side}>
      <h2 className="stretch">{name}</h2>
      <div className="project-text">
        <p>{children}</p>
        <p className="aside">{stack}. <a href={href}>Source</a></p>
      </div>
      <div className="project-demo">{demo}</div>
    </article>
  );
}

export function Projects() {
  return (
    <section id="projects" className="projects" aria-label="Projects">
      <article className="proxies">
        <div className="proxies-top">
          <h2 className="stretch">PROXIES</h2>
          <div className="project-text">
            <p>
              An office full of AI agents, built with my friend <a href={links.akshat}>Akshat Bhriguvanshi</a>. Every agent has a
              room and a job. You walk in and hand over a task, and it can pass its work to the agent next door.
            </p>
            <p className="aside">TypeScript, Next.js, Fastify, PostgreSQL. The code is private for now.</p>
          </div>
        </div>
        <Office />
        <div className="proxies-part">
          <h3>The rooms I built</h3>
          <p>
            Four agents, each taken from database to finished room.
          </p>
        </div>
        <Rooms />
        <div className="proxies-part">
          <h3>And the game out front</h3>
          <p>
            Proxy Jump is a hold-and-release jumper with ten characters and five worlds. This is a small one I cut for this page.
          </p>
        </div>
        <ProxyJump />
      </article>

      <Project name="Jistory" stack="FastAPI, Next.js, SQLite, local embeddings" href="https://github.com/JaiCodes77/Jistory" demo={<Jistory />}>
        A memory for your AI chats. It searches your old ChatGPT, Claude and Cursor conversations, maps how they connect, and answers only from what&rsquo;s in them.
      </Project>

      <Project side name="Yappie" stack="Swift, macOS" href="https://github.com/JaiCodes77/Yappie" demo={<Yappie />}>
        Dictation for the Mac. Hold a key, talk, let go, and clean text lands where your cursor was. Your voice never leaves the machine.
      </Project>

      <div className="pair">
        <Project name="Glance" stack="Electron, Windows OCR, local Whisper" href="https://github.com/JaiCodes77/Glance" demo={<Glance />}>
          An assistant for Windows that can see your screen. Point at a line you don&rsquo;t follow, or ask out loud, and the answer opens beside your cursor.
        </Project>
        <Project name="Jeco" stack="TypeScript, browser extension" href="https://github.com/JaiCodes77/Jeco-Agent" demo={<Jeco />}>
          A browser agent that asks first. It reads, clicks and types on sites you allow, then stops before anything goes public.
        </Project>
      </div>

      <Project name="Mini Jira" stack="FastAPI, React, SQLite" href="https://github.com/JaiCodes77/mini-jira-api" demo={<MiniJira />}>
        An issue tracker with projects, roles, comments, attachments and a board that remembers who moved what.
      </Project>

      <div className="more">
        <h3>Smaller things</h3>
        <ul>
          {more.map((m) => (
            <li key={m.name}>
              <a href={m.href}>
                <strong>{m.name}</strong>
                <span>{m.text}</span>
                <span className="more-stack">{m.stack}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
