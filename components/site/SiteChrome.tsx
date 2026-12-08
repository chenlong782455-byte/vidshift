"use client";

// The site's own chrome: sticky header (brand, grouped nav, one header CTA)
// and the footer's column groups. Styled entirely from app/globals.css.
import { useState } from "react";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const path = currentPath ?? pathname ?? "";

  return (
    <header className="site-header">
      <div className="container bar">
        <a className="brand" href="/" aria-label="Vidshift home">
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" />
          ) : (
            <span className="brand-mark" aria-hidden="true">
              V
            </span>
          )}
          <span className="brand-name">{config.brandName}</span>
        </a>
        <ul className="nav-links">
          {config.nav.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                aria-current={path === item.href ? "page" : undefined}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
        <a className="header-cta" href="/#converter">
          Convert a video
        </a>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open && (
        <div className="drawer open" id="mobile-menu">
          <ul>
            {config.nav.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={path === item.href ? "page" : undefined}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="foot-groups">
          <div>
            <a className="brand" href="/" aria-label="Vidshift home">
              {config.brandLogo ? (
                <img className="brand-logo" src={config.brandLogo} alt="" />
              ) : (
                <span className="brand-mark" aria-hidden="true">
                  V
                </span>
              )}
              <span className="brand-name">{config.brandName}</span>
            </a>
            {config.footerNote ? (
              <p className="foot-note">{config.footerNote}</p>
            ) : null}
          </div>
          {groups.map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
