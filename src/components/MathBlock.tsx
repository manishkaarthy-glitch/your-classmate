'use client';

import katex from 'katex';
import { useMemo } from 'react';

interface MathBlockProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function MathBlock({ latex, displayMode = true, className = '' }: MathBlockProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, displayMode]);

  return (
    <div
      className={`overflow-x-auto ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Renders prose containing inline $...$ or display $$...$$ LaTeX cleanly via KaTeX.
 */
export function InlineMathText({ text, className = '' }: { text: string; className?: string }) {
  const html = useMemo(() => {
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    return escaped
      .replace(/\$\$([^$]+)\$\$/g, (_, expr: string) => {
        try {
          return katex.renderToString(expr.trim(), { displayMode: true, throwOnError: false, strict: false });
        } catch {
          return expr;
        }
      })
      .replace(/\$([^$\n]+)\$/g, (_, expr: string) => {
        try {
          return katex.renderToString(expr.trim(), { displayMode: false, throwOnError: false, strict: false });
        } catch {
          return expr;
        }
      });
  }, [text]);

  return (
    <span
      className={`whitespace-pre-wrap ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
