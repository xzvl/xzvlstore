"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const MESSENGER_URL = "https://m.me/xzviel";
const FACEBOOK_URL = "https://www.facebook.com/xzviel";

// Floating chat box that hands the visitor off to the Facebook page's
// Messenger. Facebook retired its embeddable chat plugin, so the typed message
// is prefilled in m.me (and copied to the clipboard as a fallback).
// On phones it sits above the bottom tab bar and opens as a bottom sheet.
export default function MessengerChat() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin") ?? false;
  const noTabBar = isAdmin || ["/checkout"].some((p) => pathname?.startsWith(p));
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (isAdmin) return null;

  function send() {
    const text = message.trim();
    if (text) {
      navigator.clipboard?.writeText(text).catch(() => {});
    }
    const url = text ? `${MESSENGER_URL}?text=${encodeURIComponent(text)}` : MESSENGER_URL;
    window.open(url, "_blank", "noopener,noreferrer");
    setMessage("");
    setOpen(false);
  }

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close chat"
          onClick={() => setOpen(false)}
          className="md:hidden fixed inset-0 z-[89] bg-black/40 backdrop-blur-sm animate-fade-in"
        />
      )}
      <div
        className={`fixed right-4 md:bottom-6 md:right-6 z-[115] flex flex-col items-end gap-3 max-md:inset-x-4 max-md:items-end ${
          noTabBar ? "bottom-4" : "bottom-[calc(96px+env(safe-area-inset-bottom))]"
        }`}
      >
        {open && (
          <div
            role="dialog"
            aria-labelledby="messenger-chat-title"
            className="w-full md:w-[360px] glass rounded-[28px] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)] animate-sheet-up overflow-hidden"
          >
            <div className="flex items-center gap-3 px-5 py-4">
              <span className="relative grid place-items-center w-11 h-11 rounded-full bg-primary text-white">
                <span className="material-symbols-outlined text-[22px]">forum</span>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-500 ring-2 ring-panel" />
              </span>
              <div className="flex-1 min-w-0">
                <h2 id="messenger-chat-title" className="font-display text-[17px] font-bold text-fg leading-tight">
                  xzvl.store
                </h2>
                <p className="text-[12px] text-fg/55">Typically replies on Messenger</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid place-items-center w-9 h-9 rounded-full text-fg/50 hover:bg-fg/10 transition-colors"
                aria-label="Close chat"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="px-5 pb-2">
              <div className="rounded-2xl rounded-tl-md bg-fg/[0.07] px-4 py-3 w-fit max-w-[88%]">
                <p className="text-[14px] text-fg/85 leading-relaxed">
                  Hi! 👋 Questions about an order or a product? Send us a message and we&apos;ll reply on Messenger.
                </p>
              </div>
            </div>

            <div className="p-4 pt-3 flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                placeholder="Type your message…"
                className="flex-1 resize-none max-h-32 rounded-[22px] bg-deep/80 border border-line/30 px-4 py-3 text-[15px] text-fg placeholder:text-fg/35 focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={send}
                aria-label="Send on Messenger"
                className="shrink-0 grid place-items-center w-12 h-12 rounded-full bg-primary text-white hover:brightness-110 active:scale-90 transition-all"
              >
                <span className="material-symbols-outlined text-[22px]">arrow_upward</span>
              </button>
            </div>
            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-center text-[12px] text-fg/45 hover:text-primary transition-colors pb-4 -mt-1"
            >
              facebook.com/xzviel
            </a>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-14 h-14 rounded-full bg-primary text-white shadow-[0_12px_30px_-6px_rgb(var(--c-primary)/0.7)] flex items-center justify-center hover:brightness-110 active:scale-90 transition-all"
          aria-label={open ? "Close chat" : "Chat with us on Messenger"}
          aria-expanded={open}
        >
          <span className="material-symbols-outlined text-[26px]">{open ? "close" : "chat_bubble"}</span>
        </button>
      </div>
    </>
  );
}
