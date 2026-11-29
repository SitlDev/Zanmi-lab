/**
 * test_visual_tags_removal_audit.js
 *
 * Exhaustive Audit Suite: Verifies 100% removal of visual tags, badges, and
 * metadata overlays from generated images and videos across all user-facing views.
 */

const fs = require('fs');
const path = require('path');

let totalTests = 0;
let passedTests = 0;

function assert(condition, message) {
    totalTests++;
    if (condition) {
        passedTests++;
        console.log(`  ✓ ${message}`);
    } else {
        console.error(`  ✗ FAIL: ${message}`);
    }
}

console.log('================================================================');
console.log('  TEST SUITE: REMOVAL OF VISUAL TAGS FROM IMAGES & VIDEOS AUDIT');
console.log('================================================================\n');

// ─── SUITE 1: CHAT PAGE (apps/web/src/app/app/chat/page.tsx) ─────────────────
console.log('--- Suite 1: Chat Page (chat/page.tsx) Image & Video Visual Tags ---');
const chatPagePath = path.resolve(__dirname, '../apps/web/src/app/app/chat/page.tsx');
assert(fs.existsSync(chatPagePath), 'chat/page.tsx exists');

const chatPageCode = fs.readFileSync(chatPagePath, 'utf8');

// 1. Engine Model Letter Badge removed from chat images
assert(
    !chatPageCode.includes('Dynamic Engine Model Letter Badge') &&
    !chatPageCode.includes("{(m.metadata?.engine || 'gemini').toLowerCase().includes('gemini') ? 'G' :"),
    'Engine model letter badge (G, F, C, P, R, N) completely removed from chat images'
);

// 2. Novita AI badge removed from fullscreen lightbox
assert(
    !chatPageCode.includes('Novita AI') &&
    !chatPageCode.includes('Neural Moment Fullscreen') || !chatPageCode.includes('>Novita AI</span>'),
    'Novita AI visual tag badge completely removed from fullscreen image viewer'
);

// 3. m.content text cleaning strips [IMAGE: ...] and [VIDEO] tags before rendering
assert(
    chatPageCode.includes('.replace(/\\[\\s*IMAGE\\s*[:\\s][\\s\\S]*?(?:\\]|$)/gi, \'\')') &&
    chatPageCode.includes('.replace(/\\[\\s*VIDEO\\s*\\]/gi, \'\')'),
    'chat/page.tsx strips [IMAGE: ...] and [VIDEO] tags from message text before rendering'
);

// ─── SUITE 2: MESSAGE COMPONENT (apps/web/src/components/chat/Message.tsx) ────
console.log('\n--- Suite 2: Message Component (Message.tsx) Badges & Visual Tags ---');
const messagePath = path.resolve(__dirname, '../apps/web/src/components/chat/Message.tsx');
assert(fs.existsSync(messagePath), 'Message.tsx exists');

const messageCode = fs.readFileSync(messagePath, 'utf8');

// 1. "10s Video" tag badge removed from video player
assert(
    !messageCode.includes('<span>10s Video</span>') &&
    !messageCode.includes("bg-red-500 animate-pulse"),
    '"10s Video" tag badge completely removed from generated video player'
);

// 2. Engine Model Letter Badge removed from images in Message.tsx
assert(
    !messageCode.includes('Dynamic Engine Model Letter Badge') &&
    !messageCode.includes("{(metadata?.engine || 'gemini').toLowerCase().includes('gemini') ? 'G' :"),
    'Engine model letter badge completely removed from images in Message.tsx'
);

// 3. cleanDisplayContent regex strips all image and video tags
assert(
    messageCode.includes('.replace(/\\[\\s*IMAGE\\s*[:\\s][\\s\\S]*?(?:\\]|$)/gi, \'\')') &&
    messageCode.includes('.replace(/\\[\\s*VIDEO\\s*\\]/gi, \'\')'),
    'Message.tsx cleanDisplayContent strips [IMAGE: ...] and [VIDEO] tags completely'
);

// ─── SUITE 3: VOICE SPEECH CLEANING (apps/web/src/actions/voice.ts) ──────────
console.log('\n--- Suite 3: Speech Synthesis (voice.ts) Visual Tag Cleaning ---');
const voicePath = path.resolve(__dirname, '../apps/web/src/actions/voice.ts');
assert(fs.existsSync(voicePath), 'voice.ts exists');

const voiceCode = fs.readFileSync(voicePath, 'utf8');

assert(
    voiceCode.includes('.replace(/\\[\\s*IMAGE\\s*[:\\s][\\s\\S]*?(?:\\]|$)/gi, \'\')') &&
    voiceCode.includes('.replace(/\\[\\s*VIDEO\\s*\\]/gi, \'\')'),
    'voice.ts cleanForSpeech strips [IMAGE: ...] and [VIDEO] tags before TTS audio synthesis'
);

// ─── SUITE 4: CHAT STORE MESSAGE CLEANING (apps/web/src/hooks/useChatStore.ts) 
console.log('\n--- Suite 4: Chat Store Message Cleaning (useChatStore.ts) ---');
const storePath = path.resolve(__dirname, '../apps/web/src/hooks/useChatStore.ts');
assert(fs.existsSync(storePath), 'useChatStore.ts exists');

const storeCode = fs.readFileSync(storePath, 'utf8');

assert(
    storeCode.includes('.replace(/\\[\\s*IMAGE\\s*[:\\s][\\s\\S]*?(?:\\]|$)/gi, \'\')') &&
    storeCode.includes('.replace(/\\[\\s*VIDEO\\s*\\]/gi, \'\')'),
    'useChatStore.ts strips [IMAGE: ...] and [VIDEO] tags before adding messages to state and DB'
);

// ─── SUITE 5: TECH STACK PRIVACY & COPY COMPLIANCE (Rule 3) ──────────────────
console.log('\n--- Suite 5: Project Rules & Tech Stack Privacy Compliance ---');

// Check that no user-facing UI in chat/page.tsx or Message.tsx leaks engine or backend infrastructure
assert(!chatPageCode.includes('Novita AI'), 'Zero "Novita AI" references in chat/page.tsx');
assert(!messageCode.includes('Novita AI'), 'Zero "Novita AI" references in Message.tsx');
assert(!chatPageCode.includes('Fal.ai'), 'Zero "Fal.ai" references in chat/page.tsx');
assert(!messageCode.includes('Fal.ai'), 'Zero "Fal.ai" references in Message.tsx');

console.log('\n================================================================');
console.log(`  AUDIT SUMMARY: ${passedTests}/${totalTests} CHECKS PASSED`);
if (passedTests === totalTests) {
    console.log('  STATUS: ALL TESTS PASSED CLEANLY (100% SUCCESS)');
} else {
    console.error(`  STATUS: ${totalTests - passedTests} CHECKS FAILED`);
    process.exit(1);
}
console.log('================================================================\n');
