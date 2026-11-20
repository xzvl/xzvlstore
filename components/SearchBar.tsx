"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function SearchBar({
  defaultValue = "",
  autoFocus = false,
  onSubmit,
  className = "",
}: {
  defaultValue?: string;
  autoFocus?: boolean;
  onSubmit?: () => void;
  className?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const router = useRouter();

  useEffect(() => setValue(defaultValue), [defaultValue]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
    onSubmit?.();
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className={`flex items-center gap-2 rounded-full border border-line/40 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15 bg-panel pl-4 pr-1.5 py-1.5 transition-all ${className}`}
    >
      <span className="material-symbols-outlined text-fg/45" style={{ fontSize: 20 }}>
        search
      </span>
      <input
        type="search"
        enterKeyHint="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search blades, launchers, bundles…"
        autoFocus={autoFocus}
        className="flex-1 min-w-0 bg-transparent text-[15px] text-fg placeholder:text-fg/35 outline-none py-1.5"
      />
      <button
        type="submit"
        className="rounded-full bg-primary text-white text-[13px] font-semibold px-4 py-2 hover:brightness-110 active:scale-95 transition-all shrink-0"
      >
        Search
      </button>
    </form>
  );
}
