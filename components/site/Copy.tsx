import type { ReactNode } from "react";

/** The body copy's inline markup: [text](url) links and <url> auto-links. */
export function Rich({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|<(https?:\/\/[^>\s]+)>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const label = match[1] ?? match[2];
    const href = match[2] ?? match[1];
    const external = /^https?:\/\//.test(href) && !href.startsWith("https://cliptomp4.app");
    nodes.push(
      <a key={key++} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {label}
      </a>,
    );
    last = re.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}

export type RichPoint = { title?: string; body?: string; text?: string; key?: string };
