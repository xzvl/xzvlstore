"use client";

import { SaveBar, useAccount } from "@/components/account/AccountProvider";
import AddressFields from "@/components/account/AddressFields";
import { CARD, CardHeader } from "@/components/account/ui";

export default function ShippingPage() {
  const { copyBillingToShipping } = useAccount();
  return (
    <>
      <section className={CARD}>
        <CardHeader
          title="Shipping address"
          action={
            <button
              onClick={copyBillingToShipping}
              className="text-[12px] text-fg/80 transition-colors flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-fg/[0.07] hover:bg-primary hover:text-white font-semibold"
            >
              <span className="material-symbols-outlined text-[15px]">content_copy</span>
              Copy from billing
            </button>
          }
        />
        <div className="p-5">
          <AddressFields prefix="shipping" />
        </div>
      </section>
      <SaveBar />
    </>
  );
}
