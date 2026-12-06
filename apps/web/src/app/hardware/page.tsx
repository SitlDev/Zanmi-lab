import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HardwareSection } from "@/components/marketing/HardwareSection";
import { pageSocial } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Haptic Hardware",
  description:
    "Zanmi+ syncs with LELO, Lovense, Kiiroo, We-Vibe and more. Adults 25+ only.",
  alternates: { canonical: "https://zanmi.app/hardware" },
  ...pageSocial({
    title: "Zanmi | Haptic Hardware",
    description:
      "Zanmi+ syncs with LELO, Lovense, Kiiroo, We-Vibe and more. Adults 25+ only.",
    path: "/hardware",
  }),
};

export default function HardwarePage() {
  return (
    <main className="min-h-screen bg-bg-primary text-text-primary font-body">
      <header className="px-4 sm:px-8 py-5 border-b border-border/60">
        <Link
          href="/landing"
          className="inline-flex items-center gap-2 text-micro text-text-secondary hover:text-text-primary transition-colors"
        >
          <ArrowRight size={14} className="rotate-180" aria-hidden="true" />
          Back to Zanmi
        </Link>
      </header>
      <HardwareSection />
      <p className="px-6 pb-16 text-center text-small text-text-secondary">
        Hardware sync is part of Zanmi+ and is for adults 25 and older.
      </p>
    </main>
  );
}
