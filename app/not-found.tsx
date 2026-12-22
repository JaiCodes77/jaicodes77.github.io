import type { Metadata } from "next";
import { Lettering } from "@/components/Lettering";
import { Stage } from "@/components/Stage";

export const metadata: Metadata = { title: "Lost" };

export default function NotFound() {
  return (
    <>
      <Stage />
      <main>
        <section className="contact">
          <h1 className="sr-only">Page not found</h1>
          <div className="contact-name" data-stone="contact">
            <Lettering word="lost" />
          </div>
          <div className="contact-lines">
            <p>There&rsquo;s nothing at this address.</p>
            <p><a href="/">Back to the start</a></p>
          </div>
          <div className="grip" data-grip aria-hidden="true" />
        </section>
      </main>
    </>
  );
}
