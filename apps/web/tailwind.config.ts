import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
        "../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                bg: {
                    primary: "var(--color-bg-primary)",
                    secondary: "var(--color-bg-secondary)",
                    elevated: "var(--color-bg-elevated)",
                },
                surface: "var(--color-surface)",
                border: "var(--color-border)",
                accent: {
                    primary: "var(--color-accent-primary)",
                    secondary: "var(--color-accent-secondary)",
                    warm: "var(--color-accent-warm)",
                },
                text: {
                    primary: "var(--color-text-primary)",
                    secondary: "var(--color-text-secondary)",
                    muted: "var(--color-text-muted)",
                },
                success: "var(--color-success)",
                warning: "var(--color-warning)",
                danger: "var(--color-danger)",
                partner: {
                    glow: "var(--color-partner-glow)",
                },
            },
            fontFamily: {
                display: ["var(--font-display)", "serif"],
                body: ["var(--font-body)", "sans-serif"],
            },
            borderRadius: {
                sm: "var(--radius-sm)",
                md: "var(--radius-md)",
                lg: "var(--radius-lg)",
            },
            boxShadow: {
                card: "var(--shadow-card)",
                modal: "var(--shadow-modal)",
            },
            transitionDuration: {
                fast: "var(--transition-fast)",
                base: "var(--transition-base)",
            },
        },
    },
    plugins: [],
};
export default config;
