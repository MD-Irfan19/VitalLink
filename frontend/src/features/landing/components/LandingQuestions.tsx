import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { QUESTIONS_COPY } from "../content";

export function LandingQuestions() {
  return (
    <section
      aria-labelledby="questions-heading"
      className="border-b border-[var(--vl-land-grid)] bg-[var(--vl-land-bg)] py-20 text-[var(--vl-land-ink)] sm:py-28"
    >
      <div className="vl-land-frame">
        <div data-reveal className="mb-12 max-w-3xl">
          <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--vl-land-crimson-text)]">
            + {QUESTIONS_COPY.eyebrow}
          </div>
          <h2
            id="questions-heading"
            className="text-balance text-[clamp(1.9rem,4vw,3.15rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[var(--vl-land-ink)]"
          >
            {QUESTIONS_COPY.headline}
          </h2>
        </div>

        {/* 4-Column Framed Hairline Grid (001-004) */}
        <div className="grid grid-cols-1 divide-y divide-[var(--vl-land-grid)] border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] md:grid-cols-2 md:divide-x lg:grid-cols-4 lg:divide-y-0">
          {QUESTIONS_COPY.cards.map((card) => (
            <article
              key={card.id}
              id={card.id}
              data-reveal
              className="group relative flex flex-col justify-between bg-[var(--vl-land-surface)] p-7 transition-colors duration-200 hover:bg-[var(--vl-land-surface-hover)] sm:p-8"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[var(--vl-land-grid)] pb-4">
                  <span className="font-mono text-2xl font-medium tracking-[-0.03em] text-[var(--vl-land-crimson-text)]">
                    {card.number}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--vl-land-ink-muted)]">
                    {card.title}
                  </span>
                </div>

                <h3 className="mt-6 text-lg font-medium leading-snug tracking-[-0.02em] text-[var(--vl-land-ink)]">
                  {card.prompt}
                </h3>

                <p className="mt-3 text-sm leading-relaxed text-[var(--vl-land-ink-secondary)]">
                  {card.description}
                </p>
              </div>

              <div className="mt-8 pt-4">
                <Link to={card.to} className="vl-land-link-item">
                  <span>Learn More</span>
                  <ArrowRight className="vl-land-btn-arrow h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
