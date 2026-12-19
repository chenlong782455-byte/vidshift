"use client";

// The site's own chrome: sticky header (brand, grouped nav, one header CTA)
// and the footer's column groups. Styled entirely from app/globals.css
// (.site-header .nav / .links / .menu-toggle / .phone-menu, .site-footer .cols).
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig, type SiteConfig } from "@/lib/site-config";
import FunnelTag from "@/components/site/FunnelTag";
import { AccountArea } from "@/components/AccountArea";

function current(path: string | undefined, href: string) {
  if (!path) return undefined;
  return path === href || (href !== "/" && path.startsWith(href)) ? "page" : undefined;
}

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
    <>
    <FunnelTag />
    <header className="site-header">
      <div className="chrome-inner">
        <nav className="nav" aria-label="Main">
          <Link className="brand" href="/" aria-label="Vidshift home">
            {config.brandLogo ? (
              <img className="brand-logo" src={config.brandLogo} alt="" width={28} height={28} />
            ) : (
              <span aria-hidden="true">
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
            <span>Vidshift</span>
          </Link>
          <div className="links">
            {(config.nav ?? [])
              .filter((item) => item.href !== "/convert-video-to-mp4/")
              .map((item) => (
              <Link key={item.href} href={item.href} aria-current={current(path, item.href)}>
                {item.label}
              </Link>
            ))}
            <a href="/api/pay/portal" data-shipsite-billing-portal>
              Manage billing
            </a>
            <a href="/api/auth/google/start" data-shipsite-google-login="header">
              Sign in
            </a>
            <a href="/api/pay/restore" data-shipsite-restore-purchase="">
              Restore purchase
            </a>
            <AccountArea />
            <a
              className="header-cta nav-keep"
              href="/convert-video-to-mp4/"
              aria-current={current(path, "/convert-video-to-mp4/")}
            >
              <span className="header-cta-label">Convert now</span>
            </a>
          </div>
          <button
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </nav>
        <div className="phone-menu" id="site-menu" hidden={!open}>
        {(config.nav ?? [])
          .filter((item) => item.href !== "/convert-video-to-mp4/")
          .map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current(path, item.href)}
            onClick={() => setOpen(false)}
          >
            {item.label}
          </Link>
        ))}
        <Link className="phone-menu-cta" href="/convert-video-to-mp4/" onClick={() => setOpen(false)}>
          Convert now
        </Link>
        <a href="/api/pay/portal" data-shipsite-billing-portal onClick={() => setOpen(false)}>
          Manage billing
        </a>
        <a href="/api/auth/google/start" data-shipsite-google-login="menu" onClick={() => setOpen(false)}>
          Sign in
        </a>
        <a href="/api/pay/restore" data-shipsite-restore-purchase="" onClick={() => setOpen(false)}>
          Restore purchase
        </a>
        <AccountArea layout="list" />

        </div>
      </div>
    </header>
    </>
  );
}

export function SiteFooter({ config = siteConfig }: { config: SiteConfig }) {
  return (
    <footer className="site-footer">
      <div className="chrome-inner">
        <div className="cols">
          {(config.footerGroups ?? []).map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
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
        {config.footerNote && <p className="smallprint">{config.footerNote}</p>}
      </div>
    </footer>
  );
}
