import { useEffect, useMemo, useState } from 'react';
import { parseMathSegments } from '../lib/mathFormat';

declare global {
  interface Window {
    katex?: {
      renderToString: (
        tex: string,
        options?: {
          displayMode?: boolean;
          throwOnError?: boolean;
          output?: 'html' | 'mathml' | 'htmlAndMathml';
        }
      ) => string;
    };
  }
}

interface MathTextProps {
  text: string;
  enableMath?: boolean;
  className?: string;
}

/**
 * Safely renders text with inline KaTeX formulas loaded via CDN.
 * Falls back cleanly to original text if KaTeX hasn't finished loading or is blocked.
 */
export function MathText({ text, enableMath = true, className }: MathTextProps) {
  const [katexReady, setKatexReady] = useState<boolean>(() =>
    typeof window !== 'undefined' && Boolean(window.katex)
  );

  useEffect(() => {
    if (!enableMath || katexReady) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (window.katex) {
        setKatexReady(true);
        window.clearInterval(timer);
      } else if (attempts >= 40) {
        window.clearInterval(timer);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [enableMath, katexReady]);

  const segments = useMemo(
    () => parseMathSegments(text, enableMath),
    [text, enableMath]
  );

  if (!enableMath || !katexReady || !window.katex) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          return <span key={idx}>{seg.value}</span>;
        }
        try {
          const html = window.katex!.renderToString(seg.value, {
            displayMode: false,
            throwOnError: false,
          });
          return (
            <span
              key={idx}
              className="math-inline"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return <span key={idx}>{seg.value}</span>;
        }
      })}
    </span>
  );
}
