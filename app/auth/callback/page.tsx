"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/lib/supabase-client";
import { Skeleton } from "@/components/Skeleton";

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    supabaseClient.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.replace("/auth/login");
        return;
      }

      const { data: customer } = await supabaseClient
        .from("customers")
        .select("is_blocked")
        .eq("id", data.session.user.id)
        .single();

      if (customer?.is_blocked) {
        await supabaseClient.auth.signOut();
        router.replace("/auth/login?blocked=1");
        return;
      }

      router.replace("/account");
    });
  }, [router]);

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
      <div role="status" className="w-full max-w-sm rounded-card bg-panel ring-1 ring-line/20 p-6 space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-full opacity-70" />
        <Skeleton className="h-12 w-full !rounded-full" />
        <span className="sr-only">Signing you in…</span>
      </div>
    </div>
  );
}
