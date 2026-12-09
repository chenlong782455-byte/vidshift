"use client";

// The site's own chrome: sticky header (brand, grouped nav, one header CTA)
// and the footer's column groups. Styled entirely from app/globals.css.
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig, type SiteConfig } from "@/lib/site-config";
// Free-first launch: no sign-in configured yet — AccountArea (which calls
// /api/auth/config) is not rendered until the Google client is bound.

export function SiteHeader({
  config = siteConfig,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const path = currentPath ?? pathname;
  return (
    <header className="site-header">
      <div className="bar">
        <Link className="brand" href="/" aria-label="Vidshift home">
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={28} height={28} />
          ) : (
            <span className="brand-mark" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 64 64">
                <rect x="4" y="4" width="56" height="56" rx="12" fill="#e6c229" />
                <path
                  d="M20 46 L34 20 L44 20"
                  stroke="#1a1208"
                  strokeWidth="7"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          )}
          <span className="brand-name">Vidshift</span>
        </Link>
        <nav className="nav-links" aria-label="Main">
          {(config.nav ?? []).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={
                path === item.href || (item.href !== "/" && path.startsWith(item.href))
                  ? "page"
                  : undefined
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-end">
          <Link className="header-cta" href="/convert-video-to-mp4/">
            Convert now
          </Link>
          <button
            className="menu-btn"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {open && (
        <div className="drawer" id="site-menu">
          <nav aria-label="Mobile">
            {(config.nav ?? []).map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <Link href="/convert-video-to-mp4/" onClick={() => setOpen(false)}>
              Convert now
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

export function SiteFooter({ config = siteConfig }: { config: SiteConfig }) {
  return (
    <footer className="site-footer">
      <div className="foot-groups">
        {(config.footerGroups ?? []).map((group) => (
          <div className="foot-group" key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {config.footerNote && <p className="foot-note">{config.footerNote}</p>}
    </footer>
  );
}
