import type { ReactNode } from "react";

// One helper the pages share: renders approved prose (paragraphs, [text](/path/)
// links, **emphasis**) as React nodes, so no page keeps a raw markdown string
// in the DOM.

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const BOLD = /\*\*([^*]+)\*\*/g;

function inline(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  LINK.lastIndex = 0;
  while ((m = LINK.exec(text))) {
    if (m.index > last) nodes.push(...emph(text.slice(last, m.index), `${key}-t${last}`));
    nodes.push(
      <a key={`${key}-l${m.index}`} href={m[2]}>
        {m[1]}
      </a>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(...emph(text.slice(last), `${key}-t${last}`));
  return nodes;
}

function emph(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  BOLD.lastIndex = 0;
  while ((m = BOLD.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    nodes.push(
      <strong key={`${key}-b${m.index}`}>{m[1]}</strong>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function CopyInline({ text }: { text: string }) {
  return <>{inline(text.trim(), "ci")}</>;
}

export function CopyProse({ text, className }: { text: string; className?: string }) {
  const paragraphs = text.split(/\n\n+/).filter((p) => p.trim().length > 0);
  return (
    <>
      {paragraphs.map((p, i) => (
        <p key={i} className={className}>
          {inline(p.trim(), `p${i}`)}
        </p>
      ))}
    </>
  );
}
