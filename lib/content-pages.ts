import type { SiteContent } from "@/lib/site-content";

// The five rich-text pages: their /admin/content/<slug> editor, the site_content
// key that stores them, and the public URL they are shown at.
export const CONTENT_PAGES = [
  { slug: "privacy-policy", key: "privacyPolicy", label: "Privacy Policy", icon: "shield_person", href: "/privacy-policy" },
  { slug: "return-policy", key: "returnPolicy", label: "Refund Policy", icon: "assignment_return", href: "/return-policy" },
  { slug: "terms", key: "terms", label: "Terms & Conditions", icon: "gavel", href: "/terms" },
  { slug: "how-to-use", key: "howToUse", label: "How to Use", icon: "menu_book", href: "/how-to-use" },
  { slug: "faqs", key: "faqs", label: "FAQs", icon: "help", href: "/faqs" },
] as const satisfies readonly { slug: string; key: keyof SiteContent; label: string; icon: string; href: string }[];

export type ContentPageKey = (typeof CONTENT_PAGES)[number]["key"];

export const contentPageBySlug = (slug: string) => CONTENT_PAGES.find((p) => p.slug === slug);
