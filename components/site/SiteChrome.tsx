"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "../../lib/site-config";

type ChromeProps = {
  config: SiteConfig;
  currentPath?: string;
};

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true">
      <path fill="#e6c229" d="M18 14h28a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z" />
      <circle cx="16" cy="32" r="5" fill="#0c3d2e" />
      <circle cx="48" cy="32" r="5" fill="#0c3d2e" />
    </svg>
  );
}

export function SiteHeader({ config }: ChromeProps) {
  const currentPath = usePathname() || "/";
  return (
    <header className="site-header">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="bar">
        <Link className="brand" href="/">
          {config.brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={config.brandLogo} alt="" width={28} height={28} />
          ) : (
            <Mark />
          )}
          <span>{config.brandName}</span>
        </Link>
        <nav className="nav" aria-label="Primary">
          {config.nav.map((item) => {
            const current = item.href === currentPath;
            return (
              <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined}>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: ChromeProps) {
  return (
    <footer className="site-footer">
      <div className="foot">
        {(config.footerGroups ?? []).map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <p>{group.title}</p>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <p className="note">{config.footerNote}</p>
        <p className="credit">
          <a href="https://shipsite.ai">Made with ShipSite.ai</a>
        </p>
      </div>
    </footer>
  );
}
