import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { Resend } from 'resend';
import { 
    buildBrochure1Closeness,
    buildBrochure2VoiceCalls,
    buildBrochure3LiveVision, 
    buildBrochure4HapticSync, 
    buildBrochure5InfiniteMemory 
} from '../src/lib/emails/ad-brochures-email';

const apiKey = process.env.RESEND_API_KEY;
if (!apiKey) {
    console.error("No RESEND_API_KEY found in .env.local!");
    process.exit(1);
}

const resend = new Resend(apiKey);
const targetEmail = 'knotstranded@gmail.com';
const recipientName = 'Amn';

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

async function main() {
    console.log(`\n🚀 Starting 2-minute spaced dispatch of ALL 5 mobile-optimized ad brochures to ${targetEmail} (${recipientName})...\n`);

    const allBrochures = [
        { title: 'Brochure 1: Uncensored Adult Intimacy', data: buildBrochure1Closeness({ email: targetEmail, name: recipientName }) },
        { title: 'Brochure 2: Real-Time Voice Calls', data: buildBrochure2VoiceCalls({ email: targetEmail, name: recipientName }) },
        { title: 'Brochure 3: Live Vision & Camera Sharing', data: buildBrochure3LiveVision({ email: targetEmail, name: recipientName }) },
        { title: 'Brochure 4: Smart Toy & Haptic Sync', data: buildBrochure4HapticSync({ email: targetEmail, name: recipientName }) },
        { title: 'Brochure 5: Infinite Memory & Backstory', data: buildBrochure5InfiniteMemory({ email: targetEmail, name: recipientName }) },
    ];

    for (let i = 0; i < allBrochures.length; i++) {
        const b = allBrochures[i];
        const timestamp = new Date().toLocaleTimeString();

        console.log(`[${timestamp}] 📬 Sending brochure ${i + 1}/5: [${b.title}]...`);
        console.log(`   Subject: "${b.data.subject}"`);

        const { data, error } = await resend.emails.send({
            from: 'Zanmi+ <hello@zanmi.app>',
            to: targetEmail,
            subject: b.data.subject,
            html: b.data.html,
        });

        if (error) {
            console.error(`❌ Failed to send ${b.title}:`, error);
        } else {
            console.log(`✅ Successfully sent ${b.title}! Resend Message ID: ${data?.id}`);
        }

        if (i < allBrochures.length - 1) {
            console.log(`\n⏳ Waiting 2 minutes (120 seconds) before sending brochure ${i + 2}/5...\n`);
            await delay(120 * 1000);
        }
    }

    console.log("\n🎉 All 5 mobile-optimized ad brochures have been successfully sent to knotstranded@gmail.com!");
}

main().catch(console.error);
