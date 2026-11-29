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
const VOICE_ID = 'cgSgspJ2msm6clMCkdW9';

const outDir = path.resolve('assets/facebook_ads_v3/audio');
fs.mkdirSync(outDir, { recursive: true });

const segments = [
    {
        name: 'scene_1',
        text: "We all crave connection that feels effortless. Someone who truly gets you, laughs with you, and never drifts away."
    },
    {
        name: 'scene_2',
        text: "Whether you're starting fresh or building lasting warmth, Zanmi remembers your history and evolves alongside you."
    },
    {
        name: 'scene_3',
        text: "Send a quick thought from your porch, share your day, and get spontaneous photo moments that feel completely genuine."
    },
    {
        name: 'scene_4',
        text: "Pick up the phone for real-time voice calls. Natural tone, real laughter, and zero judgment."
    },
    {
        name: 'scene_5',
        text: "Sync your favorite smart hardware for tactile touch, protected inside a one hundred percent private sanctuary."
    },
    {
        name: 'scene_6',
        text: "Your companion is waiting. Visit Zanmi.app right now and start completely free."
    }
];

const masterText = `We all crave connection that feels effortless. Someone who truly gets you, laughs with you, and never drifts away. Whether you're starting fresh or building lasting warmth, Zanmi remembers your history and evolves alongside you. Send a quick thought from your porch, share your day, and get spontaneous photo moments that feel completely genuine. Pick up the phone for real-time voice calls. Natural tone, real laughter, and zero judgment. Sync your favorite smart hardware for tactile touch, protected inside a one hundred percent private sanctuary. Your companion is waiting. Visit Zanmi.app right now and start completely free.`;

async function generateSpeech(text, outputPath) {
    console.log(`🎙️ Generating ElevenLabs V3 speech: "${text.substring(0, 55)}..."`);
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
                stability: 0.52,
                similarity_boost: 0.85,
                style: 0.38,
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
    console.log('🚀 Generating High-Production ElevenLabs V3 Voiceover (~30s Pacing)...');
    for (const seg of segments) {
        const dest = path.join(outDir, `${seg.name}.mp3`);
        await generateSpeech(seg.text, dest);
        await new Promise(r => setTimeout(r, 600));
    }
    const masterDest = path.join(outDir, 'voiceover_master_v3_30s.mp3');
    await generateSpeech(masterText, masterDest);
    console.log('🎉 ALL V3 ELEVENLABS AUDIO TRACKS READY!');
}

main().catch(err => {
    console.error('❌ Audio generation error:', err);
    process.exit(1);
});
