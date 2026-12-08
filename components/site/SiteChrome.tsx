"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig, type SiteConfig } from "../../lib/site-config";

type HeaderProps = {
  config: SiteConfig;
  currentPath?: string;
};

export function SiteHeader({ config = siteConfig, currentPath }: HeaderProps) {
  const routePath = usePathname();
  const here = currentPath ?? routePath;
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="Vidshift home">
          {config.brandLogo ? (
            <img src={config.brandLogo} alt="" className="brand-logo" width={32} height={32} />
          ) : (
            <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
              <rect x="2" y="4" width="28" height="24" rx="4" fill="var(--accent)" />
              <path d="M13 11l8 5-8 5z" fill="var(--ink)" />
              <circle cx="6" cy="9" r="1.6" fill="var(--ink)" opacity=".55" />
              <circle cx="26" cy="9" r="1.6" fill="var(--ink)" opacity=".55" />
            </svg>
          )}
          <span className="brand-name">{config.brandName}</span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          {config.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="nav-link"
              aria-current={here === item.href ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <a className="btn-primary header-cta" href="/#converter">
          Convert a video
        </a>
        <details className="menu-drawer">
          <summary aria-label="Open menu">Menu</summary>
          <div className="menu-drawer-body">
            {config.nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="menu-link"
                aria-current={here === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
            <Link href="/#converter" className="menu-link menu-link-cta">
              Convert a video
            </Link>
          </div>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter({ config = siteConfig }: { config?: SiteConfig }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        {(config.footerGroups ?? []).map((group) => (
          <nav className="footer-group" key={group.title} aria-label={group.title}>
            <h2 className="footer-title">{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="footer-link">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="footer-smallprint">
        <p>{config.footerNote}</p>
      </div>
    </footer>
  );
}
