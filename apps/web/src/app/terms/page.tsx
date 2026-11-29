"use client";

import Link from 'next/link';
import { Heart, Shield, AlertTriangle, Globe, ArrowLeft } from 'lucide-react';

export default function TermsPage() {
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
                        <span className="text-micro font-black uppercase tracking-[0.3em] text-accent-primary">Legal</span>
                    </div>
                    <h1 className="text-display leading-tight tracking-tighter">Terms of Service</h1>
                    <p className="text-body text-text-secondary">
                        <strong>Effective Date:</strong> April 1, 2026 &nbsp;·&nbsp; <strong>Last Updated:</strong> March 29, 2026
                    </p>
                    <p className="text-body text-text-secondary leading-relaxed">
                        These Terms of Service ("Terms") constitute a legally binding agreement between you and <strong>KnotStranded LLC</strong> ("Company", "we", "us"), operating Zanmi at zanmi.app. By accessing or using Zanmi, you agree to these Terms in full.
                    </p>
                </div>

                {/* ADULT CONTENT DISCLAIMER */}
                <div className="p-8 rounded-[2rem] border-2 border-accent-primary/50 bg-accent-primary/5 space-y-4">
                    <div className="flex items-center gap-3">
                        <AlertTriangle size={20} className="text-accent-primary shrink-0" />
                        <h2 className="text-heading font-display text-accent-primary">Adult Content Disclaimer — 25+ Only</h2>
                    </div>
                    <div className="space-y-3 text-body text-text-secondary leading-relaxed">
                        <p>
                            <strong className="text-text-primary">Zanmi contains adult-oriented content including explicit language, mature themes, simulated romantic and sexual interaction, and integration with adult hardware devices.</strong> This platform is intended exclusively for adults aged 25 years or older (or the age of majority in your jurisdiction, whichever is greater).
                        </p>
                        <p>
                            By creating an account, you affirm under penalty of perjury that you are at least 25 years of age. We employ age-gate verification at onboarding. Providing false information about your age is a violation of these Terms and may constitute fraud under applicable law.
                        </p>
                        <p>
                            You acknowledge that the AI-generated content on this platform is <strong className="text-text-primary">fictional and simulated</strong>. The AI companion is not a real person. No actual relationship, legal partnership, or binding emotional contract is created by use of this service.
                        </p>
                        <p>
                            KnotStranded LLC reserves the right to terminate any account where we have reason to believe the user is a minor, without notice or refund.
                        </p>
                    </div>
                </div>

                {/* GEOGRAPHIC RESTRICTIONS */}
                <div className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-4">
                    <div className="flex items-center gap-3">
                        <Globe size={20} className="text-accent-warm shrink-0" />
                        <h2 className="text-heading font-display text-accent-warm">Geographic Restrictions</h2>
                    </div>
                    <div className="space-y-3 text-body text-text-secondary leading-relaxed">
                        <p>Zanmi is operated from the United States and is intended for use in jurisdictions where AI companionship services and adult content platforms are lawful.</p>
                        <p><strong className="text-text-primary">You may NOT use Zanmi if you are located in or a resident of:</strong></p>
                        <ul className="list-disc pl-6 space-y-1">
                            <li>Any country where AI companion or adult-oriented platforms are prohibited by law</li>
                            <li>Countries under comprehensive U.S. sanctions (Cuba, Iran, North Korea, Syria, Russia, specific regions of Ukraine)</li>
                            <li>Jurisdictions where the age of majority exceeds 18 and you have not yet reached that age</li>
                            <li>Any jurisdiction where accessing this service would violate local, national, or international law</li>
                        </ul>
                        <p>It is your sole responsibility to ensure that your use of Zanmi complies with all laws applicable in your location. We make no representation that Zanmi is appropriate or available for use in all locations. Access from restricted jurisdictions is a breach of these Terms.</p>
                        <p className="text-micro font-black uppercase tracking-widest text-text-muted">Currently primarily available in: United States, Canada, United Kingdom, Australia, Germany, France, Netherlands, and other jurisdictions with permissive adult content laws.</p>
                    </div>
                </div>

                <hr className="border-border" />

                <Section title="1. Eligibility">
                    <p className="text-text-secondary">You must be at least 25 years of age to create an account or use Zanmi. By using this service you represent and warrant that you meet all eligibility requirements. Accounts created on behalf of minors will be permanently terminated.</p>
                </Section>

                <Section title="2. Account Responsibilities">
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                        <li>You are responsible for maintaining the security of your account credentials.</li>
                        <li>You may not share your account with others or allow unauthorized access.</li>
                        <li>You are responsible for all activity that occurs under your account.</li>
                        <li>You must provide accurate information during registration. False information — including age misrepresentation — is grounds for immediate termination.</li>
                    </ul>
                </Section>

                <Section title="3. Subscription, Payments, Cancellation & Refunds">
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                        <li><strong className="text-text-primary">Signal Plan (Free):</strong> Includes text messaging and standard dynamic imagery suitable for relationship phases 1 and 2.</li>
                        <li><strong className="text-text-primary">Zanmi+ Subscription ($9.99/mo or $99/yr):</strong> Unlocks 100% uncensored adult content, unlimited sub-200ms voice calls, live camera vision, haptic toy sync, backstory editing, and phase 3–5 progression.</li>
                        <li><strong className="text-text-primary">Cancellation Policy:</strong> You may cancel your subscription at any time directly through <strong>Settings → Cancel Subscription</strong> or through the Stripe Billing Portal link. Upon cancellation, your subscription is set to expire at the end of your current billing cycle. You will retain 100% full access to all Zanmi+ features until that cycle ends, after which your account reverts to the Signal (Free) tier with zero further auto-renewal charges.</li>
                        <li><strong className="text-text-primary">Refund Policy:</strong> Subscription fees are billed in advance on a recurring monthly or annual basis. Refunds within 48 hours of initial purchase may be considered upon request if technical issues occur. Contact <a href="mailto:billing@zanmi.app" className="text-accent-primary hover:underline">billing@zanmi.app</a> or <a href="mailto:admin@zanmi.app" className="text-accent-primary hover:underline">admin@zanmi.app</a>.</li>
                        <li>All payments are securely processed by Stripe, Inc. KnotStranded LLC does not store payment card data on our servers.</li>
                    </ul>
                </Section>

                <Section title="4. Prohibited Conduct">
                    <p className="text-text-secondary mb-2">You agree not to:</p>
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                        <li>Attempt to circumvent the age verification system or misrepresent your age.</li>
                        <li>Use the platform to generate, distribute, or store child sexual abuse material (CSAM) — any such activity will result in immediate termination and referral to law enforcement.</li>
                        <li>Use bots, scrapers, or automated tools to access the service without written permission.</li>
                        <li>Attempt to reverse engineer, decompile, or extract the AI model, prompts, or system architecture.</li>
                        <li>Use the service in any way that violates applicable laws or regulations.</li>
                        <li>Harass, impersonate, or harm other users of the platform.</li>
                    </ul>
                </Section>

                <Section title="5. AI Companion — Nature of Service">
                    <p className="text-text-secondary">The Zanmi AI companion is a software system. It is not a real person, does not have consciousness, and does not form genuine emotions or relationships. All responses are algorithmically generated. Despite the platform's use of realistic language and emotional simulation, you acknowledge:</p>
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary mt-3">
                        <li>No actual romantic, sexual, or legal relationship is formed between you and the AI.</li>
                        <li>The AI's expressions of emotion, memory, or attachment are simulated features — not evidence of sentience.</li>
                        <li>You should not make significant life decisions based on AI companion interactions.</li>
                        <li>We recommend maintaining healthy relationships with real people in addition to any use of this platform.</li>
                    </ul>
                </Section>

                <Section title="6. Hardware Integration">
                    <p className="text-text-secondary">The Haptic Sync feature enables AI-initiated control of compatible adult hardware devices (LELO, Lovense, Kiiroo, We-Vibe, and others). By enabling this feature:</p>
                    <ul className="list-disc pl-6 space-y-2 text-text-secondary mt-3">
                        <li>You confirm that you are using compatible devices lawfully and in a safe environment.</li>
                        <li>You accept full responsibility for physical safety during hardware-integrated sessions.</li>
                        <li>You may disconnect hardware control at any time via the in-app hardware settings panel.</li>
                        <li>KnotStranded LLC is not responsible for hardware malfunctions caused by third-party device firmware or software.</li>
                    </ul>
                </Section>

                <Section title="7. Intellectual Property">
                    <p className="text-text-secondary">All platform content, UI design, AI system architecture, and generated outputs are the property of KnotStranded LLC or its licensors. You retain no ownership over AI-generated content produced during your sessions. You may not reproduce, distribute, or commercialize platform content without written permission.</p>
                </Section>

                <Section title="8. AI Content &amp; Image Disclaimer">
                    <p className="text-text-secondary">
                        Zanmi uses state-of-the-art generative AI to produce visual and conversational content. Because this technology is still evolving, you may encounter imperfections — including occasional image distortions, anatomical inconsistencies, unexpected outputs, or responses that feel less nuanced than expected. <strong className="text-text-primary">This is an inherent characteristic of frontier AI technology, not a defect.</strong>
                    </p>
                    <p className="text-text-secondary">
                        We are continuously investing in higher-fidelity models and improved generation pipelines. At Zanmi, our goal is to provide the best AI-generated adult content available — and we take quality seriously.
                    </p>
                    <p className="text-text-secondary">
                        <strong className="text-text-primary">Building a relationship with AI takes time and intention.</strong> Just as with any human connection, depth is earned through consistent, genuine interaction. The more you engage — sharing your thoughts, preferences, and feelings — the more the AI learns to respond in ways that feel personal and connected to you. Patience and persistence will always produce better results than one-off commands.
                    </p>
                    <p className="text-text-secondary">
                        AI companions respond to nuance. The way you phrase something, the tone you set, and the context you provide all shape the response you receive. A thoughtful, emotionally intelligent message will produce a richer reply than a blunt command. <strong className="text-text-primary">The AI can be guided and persuaded through words</strong> — approach it as you would a conversation with a real person. Consider it an opportunity to develop and practice your own communication skills.
                    </p>
                    <p className="text-text-secondary">
                        For questions or concerns about a generated image or AI response, contact us at{' '}
                        <a href="mailto:admin@knotstranded.com" className="text-accent-primary hover:underline">admin@knotstranded.com</a>. We read every message.
                    </p>
                </Section>

                <Section title="9. Disclaimer of Warranties">
                    <p className="text-text-secondary">Zanmi is provided "as is" and "as available" without warranties of any kind, express or implied. We do not warrant uninterrupted service, error-free operation, or that the platform will meet your specific requirements. Use of the platform is at your sole risk.</p>
                </Section>

                <Section title="10. Limitation of Liability">
                    <p className="text-text-secondary">To the maximum extent permitted by law, KnotStranded LLC shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising from your use of Zanmi. Our total liability for any claim shall not exceed the amount paid by you to KnotStranded LLC in the 90 days preceding the claim.</p>
                </Section>

                <Section title="11. Governing Law &amp; Dispute Resolution">
                    <p className="text-text-secondary">These Terms are governed by the laws of the State of California, United States. Any disputes shall be resolved through binding individual arbitration under the rules of the American Arbitration Association (AAA), seated in Ventura County, California. You waive any right to participate in a class action lawsuit or class-wide arbitration.</p>
                </Section>

                <Section title="12. Termination">
                    <p className="text-text-secondary">We reserve the right to suspend or terminate any account at any time for any violation of these Terms, without notice. Upon termination, your access to the platform ceases immediately. Paid subscription amounts are non-refundable upon termination for cause.</p>
                </Section>

                <Section title="13. Contact">
                    <p className="text-text-secondary">
                        For legal or terms-related inquiries:<br />
                        <strong className="text-text-primary">KnotStranded LLC</strong><br />
                        Camarillo, California, United States<br />
                        <a href="mailto:admin@knotstranded.com" className="text-accent-primary hover:underline">admin@knotstranded.com</a>
                    </p>
                </Section>

                <div className="pt-8 border-t border-border flex items-center justify-between">
                    <Link href="/landing" className="text-micro font-black uppercase tracking-widest text-text-muted hover:text-accent-primary transition-colors flex items-center gap-2">
                        <ArrowLeft size={12} /> Back to Zanmi
                    </Link>
                    <Link href="/privacy" className="text-micro font-black uppercase tracking-widest text-text-muted hover:text-accent-primary transition-colors">
                        Privacy Policy →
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
