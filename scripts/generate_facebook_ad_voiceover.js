const dotenv = require('dotenv');
dotenv.config({ path: 'apps/web/.env.local' });
const fs = require('fs');
const path = require('path');

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
if (!ELEVENLABS_API_KEY) {
    console.error('❌ ELEVENLABS_API_KEY not found in .env.local');
    process.exit(1);
}

// Jessica: cgSgspJ2msm6clMCkdW9 (Warm, expressive, articulate American female voice)
// Fallback: 21m00Tcm4TlvDq8ikWAM (Rachel)
const VOICE_ID = 'cgSgspJ2msm6clMCkdW9';

const outDir = path.resolve('assets/facebook_ads/audio');
fs.mkdirSync(outDir, { recursive: true });

const segments = [
    {
        name: 'scene_1',
        text: "Imagine a partner who truly remembers every conversation, every story, and every detail you have ever shared."
    },
    {
        name: 'scene_2',
        text: "Meet Zanmi. Your connection naturally deepens over time, unlocking new emotional depth the more you connect."
    },
    {
        name: 'scene_3',
        text: "Experience natural, real-time voice calls and private, high-definition photo moments whenever you want."
    },
    {
        name: 'scene_4',
        text: "Plus, smart toy integration bridges digital intimacy with real sensation, in a completely private space."
    },
    {
        name: 'scene_5',
        text: "Start your journey today for one hundred percent free. Visit Zanmi.app and meet your companion right now."
    }
];

const masterText = `Imagine a partner who truly remembers every conversation, every story, and every detail you have ever shared. Meet Zanmi. Your connection naturally deepens over time, unlocking new emotional depth the more you connect. Experience natural, real-time voice calls and private, high-definition photo moments whenever you want. Plus, smart toy integration bridges digital intimacy with real sensation, in a completely private space. Start your journey today for one hundred percent free. Visit Zanmi.app and meet your companion right now.`;

async function generateSpeech(text, outputPath) {
    console.log(`🎙️ Generating ElevenLabs speech: "${text.substring(0, 50)}..."`);
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`, {
        method: 'POST',
        headers: {
            'xi-api-key': ELEVENLABS_API_KEY,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            text: text,
            model_id: 'eleven_turbo_v2_5',
            voice_settings: {
                stability: 0.45,
                similarity_boost: 0.85,
                style: 0.35,
                use_speaker_boost: true
            }
        })
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`ElevenLabs generation failed HTTP ${res.status}: ${err}`);
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(outputPath, buffer);
    console.log(`  ✓ Saved ${outputPath} (${buffer.length} bytes)`);
}

async function main() {
    console.log('🚀 Starting ElevenLabs Voiceover Generation...');

    // Generate individual segment files
    for (const seg of segments) {
        const dest = path.join(outDir, `${seg.name}.mp3`);
        await generateSpeech(seg.text, dest);
    }

    // Generate master track
    const masterDest = path.join(outDir, 'voiceover_master_30s.mp3');
    await generateSpeech(masterText, masterDest);

    console.log('\n🎉 ALL ELEVENLABS VOICEOVER TRACKS GENERATED SUCCESSFULLY!');
}

main().catch(err => {
    console.error('❌ Error generating voiceover:', err);
    process.exit(1);
});
