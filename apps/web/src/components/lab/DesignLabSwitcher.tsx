"use client";

import { useEffect, useState } from "react";

/**
 * Floating switcher for the Zanmi Design Lab.
 * Renders nothing unless NEXT_PUBLIC_DESIGN_LAB=1, so it is inert in production.
 * Pick a design here or open any page with ?design=<id>.
 */
export const LAB_DESIGNS = [
    { id: "current", label: "Current" },
    { id: "midnight-velvet", label: "1 · Midnight Velvet" },
    { id: "morning-letter", label: "2 · Morning Letter" },
    { id: "signal-glass", label: "3 · Signal Glass" },
    { id: "the-roster", label: "4 · The Roster" },
    { id: "phase-journey", label: "5 · Phase Journey" },
] as const;

const STORAGE_KEY = "zanmi-lab-design";
const LAB_ENABLED = process.env.NEXT_PUBLIC_DESIGN_LAB === "1";

function apply(id: string) {
    const root = document.documentElement;
    if (id === "current") root.removeAttribute("data-lab-design");
    else root.setAttribute("data-lab-design", id);
}

export function DesignLabSwitcher() {
    const [design, setDesign] = useState<string>("current");
    const [open, setOpen] = useState(false);
    const [compact, setCompact] = useState(false);

    useEffect(() => {
        if (!LAB_ENABLED) return;
        const mq = window.matchMedia("(max-width: 767px)");
        const update = () => setCompact(mq.matches);
        update();
        mq.addEventListener("change", update);
        return () => mq.removeEventListener("change", update);
    }, []);

    useEffect(() => {
        if (!LAB_ENABLED) return;
        const fromUrl = new URLSearchParams(window.location.search).get("design");
        let saved: string | null = null;
        try {
            saved = window.localStorage.getItem(STORAGE_KEY);
        } catch {}
        const initial = fromUrl || saved || "current";
        setDesign(initial);
        apply(initial);
    }, []);

    if (!LAB_ENABLED) return null;

    const choose = (id: string) => {
        setDesign(id);
        apply(id);
        try {
            window.localStorage.setItem(STORAGE_KEY, id);
        } catch {}
    };

    return (
        <div
            style={
                compact
                    ? { position: "fixed", top: "45%", right: 8, zIndex: 2147483000, fontFamily: "system-ui, sans-serif", display: "flex", flexDirection: "column", alignItems: "flex-end" }
                    : { position: "fixed", bottom: 16, left: 16, zIndex: 2147483000, fontFamily: "system-ui, sans-serif" }
            }
        >
            {open && (
                <div style={{ marginBottom: 8, background: "rgba(20,20,24,0.92)", backdropFilter: "blur(12px)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 14, padding: 8, minWidth: 210, boxShadow: "0 12px 40px rgba(0,0,0,0.5)" }}>
                    {LAB_DESIGNS.map((d) => (
                        <button
                            key={d.id}
                            onClick={() => choose(d.id)}
                            style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: 8, border: 0, cursor: "pointer", fontSize: 13, color: "#fff", background: design === d.id ? "rgba(255,255,255,0.14)" : "transparent" }}
                        >
                            {d.label}
                        </button>
                    ))}
                </div>
            )}
            <button
                onClick={() => setOpen((o) => !o)}
                aria-label={`Design Lab: ${LAB_DESIGNS.find((d) => d.id === design)?.label ?? "Current"}`}
                aria-expanded={open}
                style={
                    compact
                        ? { width: 36, height: 36, borderRadius: 999, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(20,20,24,0.92)", color: "#fff", fontSize: 16, cursor: "pointer", opacity: 0.85 }
                        : { padding: "8px 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(20,20,24,0.92)", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer" }
                }
            >
                {compact ? "🎨" : <>🎨 Design Lab · {LAB_DESIGNS.find((d) => d.id === design)?.label ?? "Current"}</>}
            </button>
        </div>
    );
}
