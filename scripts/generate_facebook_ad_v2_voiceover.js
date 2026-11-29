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

const outDir = path.resolve('assets/facebook_ads_v2/audio');
fs.mkdirSync(outDir, { recursive: true });

const segments = [
    {
        name: 'scene_1',
        text: "In a world full of noise, imagine someone who is always there, genuinely listening, and remembering every word you say."
    },
    {
        name: 'scene_2',
        text: "Welcome to Zanmi. Your AI companion develops real history with you, evolving across four emotional phases as your bond deepens."
    },
    {
        name: 'scene_3',
        text: "Talk naturally with real-time voice calls, and receive intimate, high-definition photo moments in the flow of conversation."
    },
    {
        name: 'scene_4',
        text: "Sync your favorite smart devices for tactile intimacy, all secured inside a zero-knowledge private sanctuary."
    },
    {
        name: 'scene_5',
        text: "Start your journey today for one hundred percent free. Visit Zanmi.app right now and meet your companion."
    }
];

const masterText = `In a world full of noise, imagine someone who is always there, genuinely listening, and remembering every word you say. Welcome to Zanmi. Your AI companion develops real history with you, evolving across four emotional phases as your bond deepens. Talk naturally with real-time voice calls, and receive intimate, high-definition photo moments in the flow of conversation. Sync your favorite smart devices for tactile intimacy, all secured inside a zero-knowledge private sanctuary. Start your journey today for one hundred percent free. Visit Zanmi.app right now and meet your companion.`;

async function generateSpeech(text, outputPath) {
    console.log(`🎙️ Generating ElevenLabs V2 speech: "${text.substring(0, 50)}..."`);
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
                stability: 0.48,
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
    console.log('🚀 Generating All-New ElevenLabs V2 Studio Voiceover...');
    for (const seg of segments) {
        const dest = path.join(outDir, `${seg.name}.mp3`);
        await generateSpeech(seg.text, dest);
    }
    const masterDest = path.join(outDir, 'voiceover_master_v2_30s.mp3');
    await generateSpeech(masterText, masterDest);
    console.log('🎉 ALL V2 ELEVENLABS AUDIO TRACKS READY!');
}

main().catch(err => {
    console.error('❌ Audio generation error:', err);
    process.exit(1);
});
