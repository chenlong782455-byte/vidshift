import { Fragment, type ReactNode } from "react";

/** Render approved markdown links and bold without printing markup to visitors. */
export function renderCopy(text: string, keyBase = "copy"): ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  return parts.filter(Boolean).map((part, index) => {
    const key = `${keyBase}-${index}`;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = link[2];
      if (/^https?:\/\//.test(href)) {
        return <a key={key} href={href} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
      }
      return <a key={key} href={href}>{link[1]}</a>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}
