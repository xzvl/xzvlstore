import type { Metadata } from "next";
import AccountProvider from "@/components/account/AccountProvider";

export const metadata: Metadata = { title: "My Account" };

// Uses the storefront theme (rounded cards, pill buttons, display headings)
// so /account matches the rest of the shop.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-canvas text-fg">
      <AccountProvider>{children}</AccountProvider>
    </div>
  );
}
