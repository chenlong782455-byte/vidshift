"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { SiteConfig } from "@/lib/site-config";

export function SiteHeader({
  config,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const items: { label: string; href: string }[] = (config.nav ?? []).map(
    (item) => ({ label: item.label, href: item.href }),
  );
  const activePath = currentPath ?? pathname;
  return (
    <header className="site-header" data-site-header>
      <div className="site-header__bar">
        <a className="brand" href="/" aria-label="Vidshift home">
          {config.brandLogo ? (
            <img className="brand__logo" src={config.brandLogo} alt="" width={28} height={28} />
          ) : null}
          <span className="brand__name">Vidshift</span>
        </a>
        <nav className="site-nav" aria-label="Main">
          {items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={activePath === item.href ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="site-header__actions">
          <button
            type="button"
            className="menu-button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span aria-hidden="true">☰</span>
            Menu
          </button>
        </div>
      </div>
      {open ? (
        <nav id="site-menu" className="site-menu" aria-label="Site menu">
          {items.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="site-footer__grid">
        {groups.map((group) => (
          <nav key={group.title} className="site-footer__group" aria-label={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="site-footer__note">{config.footerNote}</p>
    </footer>
  );
}
