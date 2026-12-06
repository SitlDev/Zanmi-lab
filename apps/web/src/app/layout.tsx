import { MetaPixel } from '@/components/analytics/MetaPixel';
import type { Metadata } from "next";
import { OG_IMAGE, ZANMI_PLUS_MONTHLY_USD, ZANMI_PLUS_ANNUAL_USD } from '@/lib/seo';
import "./globals.css";
import "./lab-designs.css";
import { DesignLabSwitcher } from "@/components/lab/DesignLabSwitcher";
import { StoreAppGuard } from "@/components/store-app/StoreAppGuard";
import { Suspense } from "react";
import { PresenceTracker } from "@/components/providers/PresenceTracker";
import { VisitTracker } from "@/components/providers/VisitTracker";
import { ReferralCapture } from "@/components/providers/ReferralCapture";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { SessionProvider } from "next-auth/react";
import { CookieConsentBanner } from "@/components/common/CookieConsentBanner";

const otherVerification: Record<string, string> = {};
if (process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION) {
    otherVerification["msvalidate.01"] = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;
}
if (process.env.NEXT_PUBLIC_BAIDU_VERIFICATION) {
    otherVerification["baidu-site-verification"] = process.env.NEXT_PUBLIC_BAIDU_VERIFICATION;
}
if (process.env.NEXT_PUBLIC_NAVER_VERIFICATION) {
    otherVerification["naver-site-verification"] = process.env.NEXT_PUBLIC_NAVER_VERIFICATION;
}

export const metadata: Metadata = {
    metadataBase: new URL("https://zanmi.app"),
    title: {
        default: "Zanmi | The AI Relationship That Feels Real",
        template: "%s | Zanmi"
    },
    description: "Experience profound AI companionship with Zanmi. Sub-200ms voice calls, bi-directional live vision, haptic hardware sync, and a 3-month evolving relationship memory engine.",
    keywords: [
        "AI companion",
        "digital relationship",
        "Zanmi AI",
        "emotional AI partner",
        "romantic AI",
        "sub-200ms voice calls AI",
        "haptic toy sync AI",
        "SillyTavern character import"
    ],
    authors: [{ name: "KnotStranded LLC", url: "https://zanmi.app" }],
    creator: "KnotStranded LLC",
    publisher: "KnotStranded LLC",
    openGraph: {
        type: "website",
        locale: "en_US",
        url: "https://zanmi.app",
        title: "Zanmi | The AI Relationship That Feels Real",
        description: "Sub-200ms voice calls, bi-directional live vision, haptic hardware sync, and 3-month evolving relationship memory engine.",
        siteName: "Zanmi",
        images: [OG_IMAGE],
    },
    twitter: {
        card: "summary_large_image",
        title: "Zanmi | The AI Relationship That Feels Real",
        description: "The first AI companion capable of deep remembrance, live vision, sub-200ms vocal calls, and emotional growth.",
        images: [OG_IMAGE.url],
    },
    robots: {
        index: process.env.NEXT_PUBLIC_DESIGN_LAB !== "1",
        follow: process.env.NEXT_PUBLIC_DESIGN_LAB !== "1",
        googleBot: {
            index: process.env.NEXT_PUBLIC_DESIGN_LAB !== "1",
            follow: process.env.NEXT_PUBLIC_DESIGN_LAB !== "1",
            'max-video-preview': -1,
            'max-image-preview': 'large',
            'max-snippet': -1,
        },
    },
    category: "lifestyle",
    classification: "AI Relationship & Emotional Companionship",
    verification: {
        google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
        yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION || undefined,
        yahoo: process.env.NEXT_PUBLIC_YAHOO_VERIFICATION || undefined,
        ...(Object.keys(otherVerification).length > 0 ? { other: otherVerification } : {}),
    },
    other: {
        "apple-mobile-web-app-capable": "yes",
        "apple-mobile-web-app-status-bar-style": "black-translucent",
        "format-detection": "telephone=no",
        "geo.region": "US",
        "geo.placename": "Camarillo",
        // Adult-content self-labels: Google SafeSearch + RTA (Restricted To Adults).
        "rating": ["adult", "RTA-5042-1996-1400-1577-RTA"],
    },
    appleWebApp: {
        capable: true,
        statusBarStyle: "black-translucent",
        title: "Zanmi"
    },
};

export const viewport = {
    themeColor: "#c4626a",
    width: "device-width",
    initialScale: 1,
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Organization',
                '@id': 'https://zanmi.app/#organization',
                'name': 'Zanmi',
                'legalName': 'KnotStranded LLC',
                'url': 'https://zanmi.app',
                'logo': 'https://zanmi.app/icon-512.png',
                'sameAs': [
                    'https://twitter.com/zanmiapp',
                    'https://instagram.com/zanmiapp',
                    'https://discord.gg/zanmi'
                ]
            },
            {
                '@type': 'WebSite',
                '@id': 'https://zanmi.app/#website',
                'url': 'https://zanmi.app',
                'name': 'Zanmi',
                'description': 'The AI Relationship That Feels Real',
                'publisher': {
                    '@id': 'https://zanmi.app/#organization'
                },
                'potentialAction': {
                    '@type': 'SearchAction',
                    'target': 'https://zanmi.app/faq?q={search_term_string}',
                    'query-input': 'required name=search_term_string'
                }
            },
            {
                '@type': 'SoftwareApplication',
                '@id': 'https://zanmi.app/#application',
                'name': 'Zanmi AI Companion',
                'operatingSystem': 'Web, iOS, Android',
                'applicationCategory': 'LifestyleApplication',
                'applicationSubCategory': 'AI Companion',
                'url': 'https://zanmi.app',
                'screenshot': 'https://zanmi.app/og-image.jpg',
                'featureList': [
                    'Sub-200ms real-time voice calls',
                    'Bi-directional live vision and camera perception',
                    'Permanent evolving relationship memory engine',
                    'Smart haptic toy synchronization',
                    '100% private and encrypted conversation vaults'
                ],
                'offers': [
                    {
                        '@type': 'Offer',
                        'name': 'Spark (Free)',
                        'price': '0.00',
                        'priceCurrency': 'USD',
                        'url': 'https://zanmi.app/pricing'
                    },
                    {
                        '@type': 'Offer',
                        'name': 'Zanmi+ Monthly',
                        'price': ZANMI_PLUS_MONTHLY_USD,
                        'priceCurrency': 'USD',
                        'url': 'https://zanmi.app/pricing',
                        'priceSpecification': {
                            '@type': 'UnitPriceSpecification',
                            'price': ZANMI_PLUS_MONTHLY_USD,
                            'priceCurrency': 'USD',
                            'billingDuration': 'P1M',
                            'unitCode': 'MON'
                        }
                    },
                    {
                        '@type': 'Offer',
                        'name': 'Zanmi+ Annual',
                        'price': ZANMI_PLUS_ANNUAL_USD,
                        'priceCurrency': 'USD',
                        'url': 'https://zanmi.app/pricing',
                        'priceSpecification': {
                            '@type': 'UnitPriceSpecification',
                            'price': ZANMI_PLUS_ANNUAL_USD,
                            'priceCurrency': 'USD',
                            'billingDuration': 'P1Y',
                            'unitCode': 'ANN'
                        }
                    }
                ]
            }
        ]
    };

    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                {/* Store app: mark <html> before first paint so web-only features never flash (keeps pages static). */}
                <script
                    dangerouslySetInnerHTML={{
                        __html: "try{if(/\\bZanmiApp\\/[\\w.-]+\\s*\\((ios|android)/i.test(navigator.userAgent)||/(?:^|; )zanmi_surface=(ios|android)/.test(document.cookie)){document.documentElement.setAttribute('data-store-app','1')}}catch(e){}",
                    }}
                />
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&family=Playfair+Display:ital,wght@0,400..900;1,400..900&display=swap" rel="stylesheet" />
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
                />
                <script defer src="https://ksdb-collector.knotstranded.workers.dev/t.js" data-site="zn_6ea5a26590c9"></script>
                <script async src="https://www.googletagmanager.com/gtag/js?id=G-HZWMZ005G2"></script>
                <script dangerouslySetInnerHTML={{ __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', 'G-HZWMZ005G2');` }} />
            </head>
            <body className="font-sans antialiased">
                <SessionProvider>
                    <ThemeProvider>
                        <Suspense fallback={null}>
                            <PresenceTracker />
                            <VisitTracker />
                            <ReferralCapture />
                        </Suspense>
                        {children}
                        <CookieConsentBanner />
                        <Suspense fallback={null}><MetaPixel /></Suspense>
                        <StoreAppGuard />
                        <DesignLabSwitcher />
                    </ThemeProvider>
                </SessionProvider>
            </body>
        </html>
    );
}
