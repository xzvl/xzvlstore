"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSiteContent } from "@/components/SiteContentProvider";
import { useThemeMode } from "@/lib/use-theme-mode";
import { CONTENT_PAGES } from "@/lib/content-pages";
import type { SocialPlatform } from "@/lib/site-content";

export const SOCIAL_ICONS: Record<SocialPlatform, ReactNode> = {
  facebook: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
  ),
  youtube: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
      </svg>
  ),
  tiktok: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.34 6.34 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.77 1.52V6.77a4.85 4.85 0 0 1-1-.08z" />
      </svg>
  ),
  other: <span className="material-symbols-outlined" style={{ fontSize: 16 }}>link</span>,
};

export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  facebook: "Facebook",
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  other: "Link",
};

export default function Footer() {
  const { branding, footer } = useSiteContent();
  const mode = useThemeMode();
  const logo = (mode === "dark" && branding.logoImageUrlDark) || branding.logoImageUrl;

  return (
    <footer className="px-3 md:px-6 mt-16 md:mt-24 pb-3 md:pb-6">
      <div className="max-w-[1440px] mx-auto rounded-[28px] md:rounded-[40px] bg-deep ring-1 ring-line/15 px-6 md:px-14 pt-10 md:pt-14 pb-6 md:pb-8 cyber-grid">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-8">
          {/* Brand */}
          <div className="md:col-span-5">
            <p className="font-display font-extrabold text-[28px] tracking-tight mb-4">
              {logo ? (
                <span className="relative block h-14 w-44">
                  <Image src={logo} alt="xzvl.store" fill sizes="176px" className="object-contain object-left" />
                </span>
              ) : (
                <>
                  <span className="text-fg">xzvl</span>
                  <span className="text-primary">.</span>
                  <span className="text-fg">store</span>
                </>
              )}
            </p>
            <p className="text-[15px] text-fg/60 leading-relaxed max-w-sm whitespace-pre-line">
              {footer.description}
            </p>
            {branding.websiteEmail && (
              <a
                href={`mailto:${branding.websiteEmail}`}
                className="inline-flex items-center gap-2 rounded-full bg-fg/[0.07] hover:bg-primary hover:text-white px-4 py-2 text-[13px] text-fg/80 transition-colors mt-5"
              >
                <span className="material-symbols-outlined text-[16px]">mail</span>
                {branding.websiteEmail}
              </a>
            )}
          </div>

          {/* Links */}
          <div className="md:col-span-3 md:col-start-7">
            <p className="text-[12px] font-semibold text-fg/40 mb-4">Shop</p>
            <ul className="space-y-1">
              {footer.navLinks.map((link, i) => (
                <li key={`${link.href}-${i}`}>
                  <Link
                    href={link.href}
                    className="inline-block py-1.5 text-[15px] text-fg/75 hover:text-primary transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Social */}
          <div className="md:col-span-3">
            <p className="text-[12px] font-semibold text-fg/40 mb-4">Follow us</p>
            <div className="flex flex-wrap gap-2">
              {footer.socialLinks.map((s, i) => (
                <a
                  key={`${s.url}-${i}`}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={SOCIAL_LABELS[s.platform]}
                  className="w-11 h-11 rounded-full bg-fg/[0.07] flex items-center justify-center text-fg/70 hover:bg-primary hover:text-white active:scale-90 transition-all"
                >
                  {SOCIAL_ICONS[s.platform]}
                </a>
              ))}
            </div>
            {footer.socialNote && (
              <p className="text-[12px] text-fg/40 mt-5 leading-relaxed">{footer.socialNote}</p>
            )}
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-fg/10 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <nav aria-label="Legal and help" className="flex flex-wrap justify-center gap-x-4 gap-y-1 sm:justify-start">
              {CONTENT_PAGES.map((p) => (
                <Link key={p.href} href={p.href} className="text-[12px] text-fg/50 hover:text-primary transition-colors">
                  {p.label}
                </Link>
              ))}
            </nav>
          </div>
          {footer.bottomTagline && (
            <div className="flex gap-2 items-center">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <p className="text-[12px] text-fg/40">{footer.bottomTagline}</p>
              <p className="text-[12px] text-fg/40">|</p>
              <p className="text-[12px] text-fg/40">{footer.bottomText}</p>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
