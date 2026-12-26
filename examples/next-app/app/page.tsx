import {
  CopyButton,
  CountUp,
  Magnetic,
  Reveal,
  Skills,
  SplitText,
  SpotCard,
} from "motion-engine";

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-6 pt-[clamp(108px,14vh,152px)] pb-24 sm:px-10 lg:px-14 xl:px-16">
      <section className="max-w-[680px]">
        <p className="text-[0.7rem] font-medium tracking-[0.14em] text-muted uppercase">
          motion-engine v1.0.0
        </p>
        <h1 className="mt-4 text-[clamp(3.2rem,8vw,6.8rem)] leading-[0.9] font-medium tracking-[-0.07em] text-ink">
          <SplitText text="Fluid UI" delay={120} />
          <span className="text-gradient">.</span>
        </h1>
        <p className="mt-6 max-w-[54ch] animate-fade-up text-lg leading-[1.7] text-ink-soft delay-[140ms] motion-reduce:animate-none">
          Compositor-friendly Framer Motion primitives, ambient backdrops, magnetic cursors, and
          Next.js App Router transitions powered by Tailwind CSS v4.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Magnetic>
            <a
              href="#skills"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-ink bg-ink px-6 text-[0.84rem] font-medium text-paper transition-colors hover:border-accent hover:bg-accent"
            >
              Explore components ↗
            </a>
          </Magnetic>
          <CopyButton value="npm install motion-engine" label="Copy install" />
        </div>
      </section>

      <Reveal className="mt-20 grid gap-5 sm:grid-cols-3">
        <SpotCard className="lift rounded-2xl border border-line bg-card/70 p-6">
          <span className="text-xs text-muted uppercase tracking-[0.12em]">Components</span>
          <p className="mt-3 text-4xl font-medium tracking-[-0.05em] text-ink">
            <CountUp to={15} suffix="+" />
          </p>
        </SpotCard>
        <SpotCard className="lift rounded-2xl border border-line bg-card/70 p-6">
          <span className="text-xs text-muted uppercase tracking-[0.12em]">Entry Points</span>
          <p className="mt-3 text-4xl font-medium tracking-[-0.05em] text-ink">
            <CountUp to={3} />
          </p>
        </SpotCard>
        <SpotCard className="lift rounded-2xl border border-line bg-card/70 p-6">
          <span className="text-xs text-muted uppercase tracking-[0.12em]">Stylesheet</span>
          <p className="mt-3 text-4xl font-medium tracking-[-0.05em] text-ink">
            <CountUp to={1} />
          </p>
        </SpotCard>
      </Reveal>

      <section id="skills" className="defer mt-24">
        <Reveal>
          <h2 className="mb-8 text-3xl font-medium tracking-[-0.05em] text-ink">
            Included Toolkit
          </h2>
        </Reveal>
        <Skills />
      </section>
    </div>
  );
}
