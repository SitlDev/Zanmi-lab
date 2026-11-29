"use client";

import Link from 'next/link';
import { Heart, Shield, ArrowLeft } from 'lucide-react';

export default function PrivacyPage() {
    return (
        <main className="min-h-screen bg-bg-primary text-text-primary px-6 py-24 sm:px-12 lg:px-24">
            <div className="max-w-3xl mx-auto space-y-16">

                {/* Header */}
                <div className="space-y-6">
                    <Link href="/landing" className="inline-flex items-center gap-2 text-micro font-black uppercase tracking-widest text-text-muted hover:text-accent-primary transition-colors">
                        <ArrowLeft size={14} />
                        Back to Zanmi
                    </Link>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-accent-primary flex items-center justify-center">
                            <Shield size={16} className="text-white" />
                        </div>
                        <span className="text-micro font-black uppercase tracking-[0.3em] text-accent-primary">Privacy Policy</span>
                    </div>
                    <h1 className="text-display leading-tight tracking-tighter">Privacy Policy</h1>
                    <p className="text-body text-text-secondary">
                        <strong>Effective Date:</strong> April 1, 2026 &nbsp;·&nbsp; <strong>Last Updated:</strong> November 22, 2026
                    </p>
                    <p className="text-body text-text-secondary leading-relaxed">
                        Zanmi is operated by <strong>KnotStranded LLC</strong>, headquartered in Camarillo, California. This Privacy Policy explains how we collect, use, disclose, and protect your personal information when you use our platform at zanmi.app.
                    </p>
                </div>

                <hr className="border-border" />

                <Section title="1. Information We Collect">
                    <p>We collect the following categories of information:</p>
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                        <li><strong className="text-text-primary">Account Data:</strong> Email address, hashed password, account creation date.</li>
                        <li><strong className="text-text-primary">Profile Data:</strong> Name, age, biographical information you provide during onboarding and interactions.</li>
                        <li><strong className="text-text-primary">Conversation Data:</strong> Messages exchanged with your AI companion, stored to enable persistent memory features.</li>
                        <li><strong className="text-text-primary">Usage Data:</strong> Pages visited, features accessed, session duration, device type, IP address, browser type.</li>
                        <li><strong className="text-text-primary">Payment Data:</strong> Transaction records (processed via Stripe — we do not store raw card numbers).</li>
                        <li><strong className="text-text-primary">Hardware Data:</strong> Device connection status and interaction events if you use the Haptic Sync feature. No biometric data is collected.</li>
                        <li><strong className="text-text-primary">Shipping Data:</strong> Mailing address, solely when you purchase a Physical Letter. Not used for other purposes.</li>
                    </ul>
                </Section>

                <Section title="2. How We Use Your Information">
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                        <li>To provide, personalize, and improve the Zanmi platform and AI companion experience.</li>
                        <li>To power persistent memory and relationship phase progression features.</li>
                        <li>To process payments and fulfill subscription or add-on purchases.</li>
                        <li>To send transactional emails (account verification, password reset, purchase confirmation).</li>
                        <li>To monitor for abuse, enforce our Terms of Service, and comply with legal obligations.</li>
                        <li>To analyze aggregate usage patterns, and, only if you accept advertising cookies, to measure whether our ads lead to sign-ups and purchases.</li>
                    </ul>
                    <p className="text-text-secondary mt-4">We do <strong className="text-text-primary">not</strong> sell your personal data to third parties. We do not use your conversation content to train third-party AI models.</p>
                </Section>

                <Section title="3. Data Retention">
                    <p className="text-text-secondary">Conversation history and profile data are retained for as long as your account remains active. Upon account deletion, we delete your personal data within 30 days, except where retention is required by law (e.g., financial records retained for 7 years per IRS requirements).</p>
                </Section>

                <Section title="4. Third-Party Services">
                    <p className="text-text-secondary mb-3">We use the following third-party processors, each with their own privacy policies:</p>
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                        <li><strong className="text-text-primary">Supabase</strong> — Database and authentication (supabase.com/privacy)</li>
                        <li><strong className="text-text-primary">Stripe</strong> — Payment processing (stripe.com/privacy)</li>
                        <li><strong className="text-text-primary">ElevenLabs</strong> — Voice synthesis (elevenlabs.io/privacy)</li>
                        <li><strong className="text-text-primary">OpenRouter / NovitaAI</strong> — AI language and image generation</li>
                        <li><strong className="text-text-primary">Resend</strong> — Transactional email delivery</li>
                        <li><strong className="text-text-primary">Google Cloud Run</strong> — Application hosting</li>
                        <li><strong className="text-text-primary">Meta Platforms</strong> — Ad measurement (Meta Pixel and Conversions API), only if you accept advertising cookies (facebook.com/privacy/policy)</li>
                    </ul>
                </Section>

                <Section title="5. Cookies & Tracking">
                    <p className="text-text-secondary">We use session cookies required for authentication. If you tap "Accept" in our cookie banner, we also load the Meta Pixel and send Meta a record of your sign-up or purchase (with your email address hashed, never your conversations) so we can measure our ads. Choose "Essential only" and none of this is sent. You may disable cookies in your browser settings, but this will prevent you from logging in.</p>
                </Section>

                <Section title="6. Your Rights (CCPA & GDPR)">
                    <p className="text-text-secondary mb-3">Depending on your location, you may have the following rights:</p>
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                        <li><strong className="text-text-primary">Access:</strong> Request a copy of all data we hold about you.</li>
                        <li><strong className="text-text-primary">Deletion:</strong> Request deletion of your account and associated data.</li>
                        <li><strong className="text-text-primary">Correction:</strong> Request correction of inaccurate personal data.</li>
                        <li><strong className="text-text-primary">Portability:</strong> Request your data in a machine-readable format.</li>
                        <li><strong className="text-text-primary">Opt-Out (CCPA):</strong> California residents may opt out of any data sharing (we do not sell data, but you may exercise this right).</li>
                    </ul>
                    <p className="text-text-secondary mt-4">To exercise any of these rights, email <strong className="text-text-primary">admin@zanmi.app</strong> with the subject line "Privacy Request".</p>
                </Section>

                <Section title="7. Children's Privacy">
                    <p className="text-text-secondary">Zanmi is strictly for adults aged 25 and older. We do not knowingly collect data from minors. If we become aware that a user under 18 has created an account, we will immediately delete their data and terminate their account. See our age verification process in the Terms of Service.</p>
                </Section>

                <Section title="8. Data Security">
                    <p className="text-text-secondary">We implement industry-standard security measures including encrypted connections (TLS), hashed passwords (bcrypt), and row-level security in our database. However, no system is completely secure. Please use a strong, unique password and enable any available 2FA options.</p>
                </Section>

                <Section title="9. Policy Updates">
                    <p className="text-text-secondary">We may update this policy as our services evolve. When material changes occur, we will notify registered users by email. Continued use of Zanmi after changes constitutes acceptance of the updated policy.</p>
                </Section>

                <Section title="10. Contact">
                    <p className="text-text-secondary">
                        For privacy inquiries:<br />
                        <strong className="text-text-primary">KnotStranded LLC — Privacy Office</strong><br />
                        Camarillo, California<br />
                        <a href="mailto:admin@zanmi.app" className="text-accent-primary hover:underline">admin@zanmi.app</a>
                    </p>
                </Section>

                <div className="pt-8 border-t border-border flex items-center justify-between">
                    <Link href="/landing" className="text-micro font-black uppercase tracking-widest text-text-muted hover:text-accent-primary transition-colors flex items-center gap-2">
                        <ArrowLeft size={12} /> Back to Zanmi
                    </Link>
                    <Link href="/terms" className="text-micro font-black uppercase tracking-widest text-text-muted hover:text-accent-primary transition-colors">
                        Terms of Service →
                    </Link>
                </div>
            </div>
        </main>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="space-y-4">
            <h2 className="text-heading font-display tracking-tight">{title}</h2>
            <div className="text-body leading-relaxed space-y-3">{children}</div>
        </section>
    );
}
