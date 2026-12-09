import type { Metadata } from "next";
import Link from "next/link";
import { CodeXml, Lightbulb, Rocket } from "lucide-react";

import { Reveal } from "@/components/reveal";
import { asset } from "@/lib/asset";

export const metadata: Metadata = {
  title: "About",
};

// Set to the portrait's path in public/ (e.g. "/about/portrait.jpg") once it
// is added; until then the hero keeps a soft placeholder in its place.
const PORTRAIT: string | null = "/about/portrait.webp";

const APPROACH = [
  {
    title: "Idea",
    icon: Lightbulb,
    text: "Turning a rough idea into a clear plan: what it should do, who it is for, and what it takes to make it great.",
    tags: ["Product Thinking", "Architecture", "Prototyping"],
  },
  {
    title: "Build",
    icon: CodeXml,
    text: "Writing the software itself across the whole stack, with the care that makes it fast, reliable and good to use.",
    tags: ["Frontend", "Backend", "AI Integration", "Desktop Apps"],
  },
  {
    title: "Ship",
    icon: Rocket,
    text: "Taking it all the way to release, so it installs cleanly, runs on every platform and keeps working after launch.",
    tags: ["Packaging", "CI / CD", "Documentation"],
  },
];

const WHY = [
  {
    title: ["Direct", "Collaboration"],
    text: "You work directly with the person writing the code, so nothing gets lost between a designer, a manager and a developer.",
  },
  {
    title: ["Full-stack", "Thinking"],
    text: "Interface, logic and infrastructure are decided together, so the whole product feels like one thing rather than parts bolted together.",
  },
  {
    title: ["Full", "Ownership"],
    text: "I stay responsible from the first sketch to the final release: fewer handoffs, fewer compromises, clear accountability.",
  },
  {
    title: ["Shipped,", "Not Started"],
    text: "Jarvis, Nexus, Rooted and Kepler are real, working software that people can download and run today.",
  },
];

const PROJECTS = [
  { name: "Jarvis", kind: "Voice assistant for Mac", href: "https://github.com/lenodrips-create/jarvis-ai" },
  { name: "Nexus", kind: "Multi-agent AI terminal", href: "https://github.com/lenodrips-create/nexus" },
  { name: "Rooted", kind: "Bible reading web app", href: "https://github.com/lenodrips-create/Rooted" },
  { name: "Kepler", kind: "Desktop web browser", href: "https://github.com/lenodrips-create/kepler" },
];

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[11px] tracking-[0.2em] text-neutral-500 uppercase">{children}</p>
  );
}

export default function AboutPage() {
  return (
    <main className="min-h-svh bg-[#0a0a0b] text-neutral-200 selection:bg-neutral-200 selection:text-black">
      {/* Hero */}
      <section className="relative isolate flex min-h-svh flex-col overflow-hidden px-6 pt-10 pb-24 md:px-10">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 w-full md:w-[55%]">
          {PORTRAIT ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={asset(PORTRAIT)} alt="" className="size-full object-cover object-[50%_20%]" />
          ) : (
            <div className="size-full bg-[radial-gradient(60%_55%_at_55%_40%,#2a2a2e_0%,#141416_55%,transparent_100%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0b] via-[#0a0a0b]/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0b] via-transparent to-transparent" />
        </div>

        <Reveal>
          <Label>About</Label>
        </Reveal>

        <div className="mt-auto max-w-3xl pt-24">
          <Reveal as="h1" className="text-[clamp(2.75rem,7vw,6rem)] leading-[1.02] font-light tracking-[-0.035em] text-neutral-100">
            One developer.
            <br />
            Every layer of the build.
          </Reveal>
          <Reveal delay={150} className="mt-10 max-w-sm text-lg leading-snug text-neutral-300 md:text-xl">
            From voice assistants to web browsers, I design and build software end to end: the idea, the code and the final detail.
          </Reveal>
        </div>

        <Reveal delay={300} className="mt-14 grid grid-cols-1 gap-2 border-t border-neutral-800 pt-5 text-xs text-neutral-400 sm:grid-cols-3">
          <span>Independent Software Developer</span>
          <span className="sm:text-center">AI / Web / Desktop</span>
          <span className="sm:text-right">Lennon Helman</span>
        </Reveal>
      </section>

      {/* About me */}
      <section className="grid gap-10 px-6 py-28 md:grid-cols-[1fr_2fr] md:px-10 md:py-40">
        <Reveal>
          <Label>About me</Label>
        </Reveal>
        <div>
          <Reveal as="p" className="max-w-3xl text-2xl leading-[1.3] font-light tracking-[-0.015em] text-neutral-100 md:text-[2rem]">
            I don&apos;t stick to one kind of software. I&apos;ve built a voice assistant, a multi-agent AI terminal, a Bible reading app and a
            web browser, and each one taught me something the next one needed.
          </Reveal>
          <div className="mt-16 grid max-w-3xl gap-10 text-[15px] leading-relaxed text-neutral-400 sm:grid-cols-2">
            <Reveal delay={100} as="p">
              I work across languages and platforms (Python, TypeScript, Rust, C++ and the web), picking the tool that fits the problem rather
              than the one I happen to know best.
            </Reveal>
            <Reveal delay={200} as="p">
              Every project goes from first sketch to something people can actually download and use, with installers, release builds and
              documentation included.
            </Reveal>
          </div>
        </div>
      </section>

      {/* Approach: cards that stack as you scroll */}
      <section className="px-6 pb-28 md:px-10 md:pb-40">
        <Reveal className="mb-10">
          <Label>Approach</Label>
        </Reveal>
        <div className="relative">
          {APPROACH.map((step, i) => (
            <article
              key={step.title}
              className="sticky mb-6 grid min-h-[70svh] gap-10 rounded-2xl border border-white/[0.06] bg-[#141517] p-6 shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.8)] md:grid-cols-2 md:p-10"
              style={{ top: `${72 + i * 28}px` }}
            >
              <div className="flex flex-col">
                <p className="font-mono text-xs text-neutral-500">{String(i + 1).padStart(2, "0")}</p>
                <div className="mt-auto pt-10">
                  <span className="inline-flex size-24 items-center justify-center rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-white/[0.01] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] md:size-32">
                    <step.icon aria-hidden="true" strokeWidth={1} className="size-11 text-neutral-300 md:size-14" />
                  </span>
                </div>
              </div>
              <div className="flex flex-col">
                <h2 className="text-[clamp(2.5rem,6vw,5rem)] leading-none font-light tracking-[-0.035em] text-neutral-100">{step.title}</h2>
                <p className="mt-auto max-w-md pt-16 text-lg leading-snug text-neutral-300">{step.text}</p>
                <ul className="mt-6 flex flex-wrap gap-2">
                  {step.tags.map((tag) => (
                    <li key={tag} className="rounded-full border border-neutral-700 px-3 py-1 text-xs text-neutral-400">
                      <span className="mr-1.5 text-neutral-600">◦</span>
                      {tag}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Why me */}
      <section className="px-6 py-28 md:px-10 md:py-40">
        <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
          <Reveal>
            <Label>Why me</Label>
          </Reveal>
          <div>
            <Reveal as="h2" className="max-w-3xl text-[clamp(2rem,4.5vw,3.75rem)] leading-[1.05] font-light tracking-[-0.03em] text-neutral-100">
              Good software is a series of good decisions.
            </Reveal>
            <Reveal delay={120} as="p" className="mt-6 max-w-md text-neutral-400">
              Writing code can seem easy. Knowing what to build, what to leave out and why is the real work.
            </Reveal>
          </div>
        </div>
        <ol className="mt-20 grid gap-px overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
          {WHY.map((item, i) => (
            <Reveal as="li" key={item.title.join(" ")} delay={i * 100} className="flex flex-col bg-[#0f0f11] p-6 md:p-8">
              <p className="font-mono text-xs text-neutral-500">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-12 text-2xl leading-tight font-light tracking-[-0.02em] text-neutral-100">
                {item.title[0]}
                <br />
                {item.title[1]}
              </h3>
              <p className="mt-6 text-sm leading-relaxed text-neutral-400">{item.text}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* Work + contact */}
      <section className="px-6 pt-10 pb-40 md:px-10">
        <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
          <Reveal>
            <Label>Selected work</Label>
          </Reveal>
          <ul className="border-t border-neutral-800">
            {PROJECTS.map((project, i) => (
              <Reveal as="li" key={project.name} delay={i * 80} className="border-b border-neutral-800">
                <a
                  href={project.href}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-baseline justify-between gap-6 py-6 transition-colors hover:text-white"
                >
                  <span className="text-3xl font-light tracking-[-0.025em] text-neutral-100 md:text-5xl">{project.name}</span>
                  <span className="text-sm text-neutral-500 transition-colors group-hover:text-neutral-300">{project.kind} ↗</span>
                </a>
              </Reveal>
            ))}
          </ul>
        </div>
        <Reveal className="mt-32 flex flex-col items-start gap-8 md:items-center md:text-center">
          <h2 className="text-[clamp(2.5rem,7vw,6rem)] leading-none font-light tracking-[-0.035em] text-neutral-100">Let&apos;s build something.</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/works" className="rounded-full bg-neutral-100 px-6 py-3 text-sm font-medium text-black transition-opacity hover:opacity-80">
              See the work
            </Link>
            <a
              href="https://github.com/lenodrips-create"
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-neutral-700 px-6 py-3 text-sm text-neutral-200 transition-colors hover:border-neutral-400"
            >
              GitHub ↗
            </a>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
