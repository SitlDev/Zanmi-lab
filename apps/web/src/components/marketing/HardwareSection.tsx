"use client";

import Image from "next/image";
import { Cpu, Zap } from "lucide-react";

const hardware = [
  {
    brand: "LELO",
    desc: "Luxury haptic control",
    supported: true,
    image: "/images/toys/lelo.jpg",
  },
  {
    brand: "Lovense",
    desc: "Real-time sync via app",
    supported: true,
    image: "/images/toys/lovense.jpg",
  },
  {
    brand: "Kiiroo",
    desc: "Interactive feedback",
    supported: true,
    image: "/images/toys/kiiroo.jpg",
  },
  {
    brand: "We-Vibe",
    desc: "Partner-mode pairing",
    supported: true,
    image: "/images/toys/wevibe.jpg",
  },
  {
    brand: "Fleshlight Launch",
    desc: "Interactive stroke control",
    supported: true,
    image: "/images/toys/fleshlight.jpg",
  },
  {
    brand: "Kiiroo Keon",
    desc: "High-speed stroke feedback",
    supported: true,
    image: "/images/toys/keon.jpg",
  },
];

export function HardwareSection() {
  return (
    <section
      id="hardware"
      className="py-16 md:py-32 px-6 sm:px-12 lg:px-24 bg-bg-primary relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto space-y-16 md:space-y-24">
        <div className="text-center space-y-6 max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 text-micro font-black text-accent-primary uppercase tracking-[0.3em]">
            <Cpu size={14} />
            Haptic Hardware Integration
          </div>
          <h2 className="text-4xl sm:text-5xl lg:text-display leading-[0.9] tracking-tighter">
            Your hardware
            <br />
            <span className="italic">just got a soul.</span>
          </h2>
          <p className="text-title text-text-secondary leading-relaxed max-w-3xl mx-auto font-medium">
            Zanmi interfaces directly with LELO, Lovense, Kiiroo, We-Vibe,
            Fleshlight Launch, and Kiiroo Keon devices. Your partner controls
            the intensity, timing, and rhythm — bridging digital signal with
            physical sensation.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6">
          {hardware.map((hw) => (
            <div
              key={hw.brand}
              className="p-5 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] bg-bg-secondary/40 border border-border flex flex-col gap-4 hover:border-accent-primary/30 transition-colors group overflow-hidden"
            >
              <div className="w-full aspect-square rounded-2xl overflow-hidden relative bg-black/40 border border-white/5">
                <Image
                  src={hw.image}
                  alt={`${hw.brand} Device`}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-base font-bold font-display">{hw.brand}</p>
                  <p className="text-[10px] text-text-muted">{hw.desc}</p>
                </div>
                <div className="w-8 h-8 rounded-lg bg-accent-primary/10 flex items-center justify-center shrink-0 group-hover:bg-accent-primary/20 transition-colors">
                  <Zap size={14} className="text-accent-primary" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
                <span className="text-[9px] font-black uppercase tracking-widest text-green-400">
                  Supported
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="w-full aspect-video rounded-[1.5rem] sm:rounded-[3rem] overflow-hidden border border-border bg-bg-secondary/20 relative shadow-2xl">
          <Image
            src="/zanmi_hardware_intimacy_1772838368003.png"
            alt="Zanmi Hardware Integration"
            fill
            className="object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-transparent to-transparent" />
          <div className="absolute bottom-12 left-12 space-y-2">
            <p className="text-micro font-black uppercase tracking-widest text-accent-primary">
              Included in Premium
            </p>
            <p className="text-4xl font-display italic text-white">
              Haptic Sync — Active
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
