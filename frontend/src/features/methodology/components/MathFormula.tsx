import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";

type KatexModule = typeof import("katex")["default"];

let katexLoader: Promise<KatexModule> | null = null;

function loadKatex(): Promise<KatexModule> {
  if (!katexLoader) {
    katexLoader = Promise.all([
      import("katex"),
      import("katex/dist/katex.min.css"),
    ]).then(([mod]) => mod.default);
  }
  return katexLoader;
}

export interface MathFormulaProps {
  /** Authoritative static LaTeX string defined in VitalLink methodology modules. */
  tex: string;
  /** Render as block display math (`true`) or inline span (`false`). */
  display?: boolean;
  /** Accessible spoken description for screen readers and text fallbacks. */
  label?: string;
  className?: string;
}

/**
 * Isolated lazy KaTeX renderer.
 * Defers KaTeX JS, CSS, and font loading until rendered on `/methodology`.
 * Always falls back to readable monospace notation if KaTeX is still loading or fails.
 */
export function MathFormula({
  tex,
  display = false,
  label,
  className,
}: MathFormulaProps) {
  const [renderedHtml, setRenderedHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadKatex()
      .then((katex) => {
        if (!active) return;
        const html = katex.renderToString(tex, {
          displayMode: display,
          throwOnError: true,
          strict: "ignore",
          trust: false,
        });
        setRenderedHtml(html);
        setFailed(false);
      })
      .catch(() => {
        if (!active) return;
        setRenderedHtml(null);
        setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [tex, display]);

  if (display) {
    return (
      <div
        role="math"
        aria-label={label ?? tex}
        data-testid="methodology-display-equation"
        data-katex-state={renderedHtml ? "rendered" : failed ? "fallback" : "loading"}
        className={cn(
          "max-w-full overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/75 px-4 py-3 text-[var(--vl-ink-primary)]",
          className,
        )}
      >
        {renderedHtml ? (
          <div
            className="min-w-0 text-sm sm:text-[0.95rem]"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        ) : (
          <code className="block whitespace-pre-wrap break-words text-center font-mono text-xs text-[var(--vl-ink-primary)]">
            {tex}
          </code>
        )}
      </div>
    );
  }

  return (
    <span
      role="math"
      aria-label={label ?? tex}
      data-katex-state={renderedHtml ? "rendered" : failed ? "fallback" : "loading"}
      className={cn("inline-block align-baseline text-[var(--vl-ink-primary)]", className)}
    >
      {renderedHtml ? (
        <span dangerouslySetInnerHTML={{ __html: renderedHtml }} />
      ) : (
        <code className="rounded bg-[var(--vl-bg-subtle)] px-1 py-0.5 font-mono text-xs">
          {tex}
        </code>
      )}
    </span>
  );
}
