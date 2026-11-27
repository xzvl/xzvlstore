import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getSiteContent } from "@/lib/get-site-content";
import type { ContentPageKey } from "@/lib/content-pages";
import { stripHtml } from "@/lib/strip-html";

export async function contentPageMetadata(key: ContentPageKey): Promise<Metadata> {
  const page = (await getSiteContent())[key];
  return { title: page.title, description: stripHtml(page.body).slice(0, 160) };
}

// Storefront page for one of the rich-text pages edited in /admin/content/<page>.
export default async function ContentPage({ pageKey }: { pageKey: ContentPageKey }) {
  const page = (await getSiteContent())[pageKey];

  return (
    <>
      <Header />
      <main className="bg-canvas min-h-screen">
        <section className="relative bg-deep cyber-grid overflow-hidden border-b border-line/20">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-primary" />
          <div className="max-w-[1440px] mx-auto px-6 md:px-20 py-14 md:py-16">
            <h1
              className="font-inter font-black uppercase leading-none tracking-tight text-fg"
              style={{ fontSize: "clamp(2rem, 5vw, 4rem)" }}
            >
              {page.title}
            </h1>
          </div>
        </section>

        <section className="max-w-[860px] mx-auto px-6 py-12 md:py-16">
          <article
            className="prose max-w-none [--tw-prose-body:rgb(var(--c-fg)/0.75)] [--tw-prose-headings:rgb(var(--c-fg))] [--tw-prose-bold:rgb(var(--c-fg))] [--tw-prose-links:rgb(var(--c-primary))] [--tw-prose-bullets:rgb(var(--c-primary)/0.7)] [--tw-prose-counters:rgb(var(--c-primary)/0.7)] [--tw-prose-hr:rgb(var(--c-line)/0.3)] [--tw-prose-quotes:rgb(var(--c-fg)/0.6)] [--tw-prose-quote-borders:rgb(var(--c-primary)/0.6)] prose-headings:font-inter prose-headings:tracking-tight prose-h2:mt-10 prose-h2:text-[22px] prose-h3:text-[17px]"
            dangerouslySetInnerHTML={{ __html: page.body }}
          />
        </section>
      </main>
      <Footer />
    </>
  );
}
