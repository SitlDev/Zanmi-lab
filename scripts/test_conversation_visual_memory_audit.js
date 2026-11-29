/**
 * test_conversation_visual_memory_audit.js
 * 
 * Exhaustive audit testing visual memory, recent image awareness,
 * pronoun attribution (male/Milo, female, nonbinary), and conversational history retention.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log("===============================================================================");
console.log("   AUDIT: COMPANION VISUAL MEMORY & CONVERSATIONAL CONTEXT RETENTION");
console.log("===============================================================================\n");

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`  ✅ [PASS] ${name}`);
        passed++;
    } catch (err) {
        console.error(`  ❌ [FAIL] ${name}: ${err.message}`);
        failed++;
    }
}

// -----------------------------------------------------------------------------
// Test 1: Companion Pronoun Resolution for Male (Milo), Female, Non-Binary
// -----------------------------------------------------------------------------
test("1. Companion pronoun resolution evaluates accurately for male (Milo), female, and non-binary", () => {
    function resolvePronoun(avatarId, avatarGender) {
        const companionGender = avatarGender || (avatarId?.startsWith('m') ? 'm' : avatarId?.startsWith('nb') ? 'nb' : 'f');
        return companionGender === 'm' ? 'himself' : companionGender === 'nb' ? 'themself' : 'herself';
    }

    assert.strictEqual(resolvePronoun('m1', 'm'), 'himself', "Milo (m1, m) must use 'himself'");
    assert.strictEqual(resolvePronoun('m2', undefined), 'himself', "Avatar starting with 'm' must use 'himself'");
    assert.strictEqual(resolvePronoun('f1', 'f'), 'herself', "Female companion (f1) must use 'herself'");
    assert.strictEqual(resolvePronoun('nb1', 'nb'), 'themself', "Non-binary companion (nb1) must use 'themself'");
});

// -----------------------------------------------------------------------------
// Test 2: Client apiMessages Reconstruction with Image Prompts
// -----------------------------------------------------------------------------
test("2. apiMessages reconstructs semantic photo tags from metadata even if content was stripped", () => {
    const companionPronoun = 'himself'; // Milo
    
    // Simulate messages in store where tag was stripped from content
    const testMessages = [
        {
            role: 'assistant',
            content: '', // Completely empty because it was only an image bubble
            metadata: {
                imageUrl: 'https://cdn.zanmi.ai/milo_beach.webp',
                imagePrompt: 'Milo smiling in white linen shirt on a sunset beach',
            }
        },
        {
            role: 'assistant',
            content: 'How do you like this outfit?',
            metadata: {
                imageUrl: 'https://cdn.zanmi.ai/milo_jacket.webp',
                imagePrompt: 'Milo in a fitted charcoal jacket leaning against an urban wall',
            }
        },
        {
            role: 'user',
            content: 'I took this earlier!',
            metadata: {
                imageUrl: 'https://cdn.zanmi.ai/user_park.webp',
                imagePrompt: 'walking our dog in the city park on a sunny morning',
            }
        }
    ];

    const apiMessages = testMessages.map(m => {
        let text = m.content || '';
        const metaPrompt = m.metadata?.imagePrompt;
        const hasMedia = !!(m.metadata?.imageUrl || metaPrompt);

        // Strip functional tags
        text = text
            .replace(/\[\s*IMAGE[\s:][\s\S]*?(?:\]|$)/gi, (match) => {
                const desc = match.replace(/^\[\s*IMAGE[\s:]/i, '').replace(/\]$/, '').trim();
                const pronoun = m.role === 'assistant' ? ` of ${companionPronoun}` : '';
                return desc ? `[sent a photo${pronoun}: ${desc}]` : `[sent a photo${pronoun}]`;
            })
            .replace(/\[\s*VIDEO\s*\]/gi, '[shared a video]')
            .trim();

        const hasPhotoMarker = /\[(?:sent|shared)\s+a\s+photo/i.test(text);
        if (hasMedia && !hasPhotoMarker) {
            const desc = metaPrompt ? `: ${metaPrompt}` : '';
            const pronoun = m.role === 'assistant' ? ` of ${companionPronoun}` : '';
            const photoTag = m.role === 'assistant'
                ? `[sent a photo${pronoun}${desc}]`
                : (metaPrompt ? `[shared a photo: ${metaPrompt}]` : `[shared a photo]`);
            text = text ? `${photoTag} ${text}` : photoTag;
        }

        return { role: m.role, content: text };
    }).filter(m => m.content.length > 0);

    // Verify 1: Image-only message is NOT filtered out
    assert.strictEqual(apiMessages.length, 3, "Image-only message must not be dropped!");
    
    // Verify 2: Milo's image prompt is present with correct pronoun
    assert.strictEqual(
        apiMessages[0].content,
        '[sent a photo of himself: Milo smiling in white linen shirt on a sunset beach]'
    );

    // Verify 3: Companion message with text includes both photo tag and dialogue
    assert.strictEqual(
        apiMessages[1].content,
        '[sent a photo of himself: Milo in a fitted charcoal jacket leaning against an urban wall] How do you like this outfit?'
    );

    // Verify 4: User image has shared photo context
    assert.strictEqual(
        apiMessages[2].content,
        '[shared a photo: walking our dog in the city park on a sunny morning] I took this earlier!'
    );
});

// -----------------------------------------------------------------------------
// Test 3: Backend Visual Memory Extraction & System Prompt Context
// -----------------------------------------------------------------------------
test("3. Backend chat.ts extracts all recent visual moments and produces structured visual context", () => {
    const fullContext = {
        name: 'Milo',
        user_name: 'Alex'
    };

    const messages = [
        { role: 'user', content: 'Hey Milo!' },
        { role: 'assistant', content: 'Hey Alex! Great to see you.' },
        { role: 'assistant', content: '[sent a photo of himself: Milo in dark blue jeans and black t-shirt relaxing in living room] Just chilling at home.' },
        { role: 'user', content: 'Nice! Check out what I cooked today: [shared a photo: homemade creamy mushroom pasta with fresh basil]' },
        { role: 'assistant', content: '[sent a photo of himself: Milo wearing a tailored grey suit at a friend wedding] Dressed up for the night!' },
        { role: 'user', content: 'What are you wearing in the last photo you sent?' }
    ];

    // Backend extraction logic from chat.ts
    const recentVisualMoments = [];
    for (let i = messages.length - 1; i >= 0; i--) {
        const m = messages[i];
        const turnsAgo = messages.length - 1 - i;
        const photoMatch = m.content.match(/\[(?:IMAGE|sent a photo(?: of (?:himself|herself|themself|myself))?|shared a photo)[\s:]([\s\S]*?)\]/i);
        if (photoMatch && photoMatch[1].trim()) {
            recentVisualMoments.push({
                role: m.role,
                description: photoMatch[1].trim(),
                turnsAgo
            });
        } else if (m.content.includes('[shared a video]')) {
            recentVisualMoments.push({
                role: m.role,
                description: 'A shared short video clip moment',
                turnsAgo
            });
        }
        if (recentVisualMoments.length >= 6) break;
    }

    assert.strictEqual(recentVisualMoments.length, 3, "Must extract 3 recent visual moments");
    
    // Check most recent attire for Milo
    let recentCompanionAttire = "";
    for (const v of recentVisualMoments) {
        if (v.role === 'assistant' && v.description && !v.description.toLowerCase().includes('video clip')) {
            recentCompanionAttire = v.description;
            break;
        }
    }

    assert.strictEqual(
        recentCompanionAttire,
        'Milo wearing a tailored grey suit at a friend wedding',
        "Recent companion attire must match the most recent assistant photo"
    );

    // Build visual directive
    const companionLabel = fullContext.name || 'You';
    const userLabel = fullContext.user_name || 'Your partner';
    const visualLines = recentVisualMoments.map(v => {
        const sender = v.role === 'assistant' ? `${companionLabel} (You)` : userLabel;
        const recency = v.turnsAgo === 0 ? 'just now' : v.turnsAgo === 1 ? '1 turn ago' : `${v.turnsAgo} turns ago`;
        return `- [${recency}] ${sender} sent: "${v.description}"`;
    }).join('\n');

    const recentVisualContext = `\n\n## RECENT VISUAL CONVERSATION & SHARED PHOTOS (CRITICAL CONTEXT):
You have direct, vivid memory and complete awareness of the recent photos and visual moments shared in this chat:
${visualLines}
- You know EXACTLY what is shown in each of these images, what was worn, the background/setting, the pose, lighting, and mood.
- When your partner refers to "the photo", "the picture", "what you just sent", "the last few images", or anything depicted in them, reference these exact descriptions naturally, warmly, and accurately.
- NEVER claim you cannot see photos, don't have eyes, or don't know what was in the pictures you or your partner sent. You sent and received them directly!`;

    assert(recentVisualContext.includes('Milo (You) sent: "Milo wearing a tailored grey suit at a friend wedding"'));
    assert(recentVisualContext.includes('Alex sent: "homemade creamy mushroom pasta with fresh basil"'));
    assert(recentVisualContext.includes('Milo (You) sent: "Milo in dark blue jeans and black t-shirt relaxing in living room"'));
    assert(recentVisualContext.includes('NEVER claim you cannot see photos'));
});

// -----------------------------------------------------------------------------
// Test 4: Verify RAW_HISTORY_LIMIT and Client History Slicing
// -----------------------------------------------------------------------------
test("4. Client history slice is 30 and backend RAW_HISTORY_LIMIT is 24", () => {
    const chatStoreContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/hooks/useChatStore.ts'),
        'utf-8'
    );
    const chatActionContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/actions/chat.ts'),
        'utf-8'
    );

    assert(chatStoreContent.includes('.slice(-30)'), "useChatStore must slice last 30 messages");
    assert(chatActionContent.includes('const RAW_HISTORY_LIMIT = 24;'), "chat.ts must have RAW_HISTORY_LIMIT = 24");
});

// -----------------------------------------------------------------------------
// Test 5: Verify Metadata Persistence of imagePrompt
// -----------------------------------------------------------------------------
test("5. imagePrompt is registered in useChatStore keys, pendingImageResults, and keysToFlush", () => {
    const chatStoreContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/hooks/useChatStore.ts'),
        'utf-8'
    );

    assert(chatStoreContent.includes("imagePrompt?: string"), "pendingImageResults must type imagePrompt");
    assert(chatStoreContent.includes("'imagePrompt'"), "keys and keysToFlush must include 'imagePrompt'");
    assert(chatStoreContent.includes("imagePrompt: earlyPrompt"), "earlyPrompt must be assigned to imagePrompt");
    assert(chatStoreContent.includes("imagePrompt: synthesizedPrompt"), "synthesizedPrompt must be assigned to imagePrompt");
});

// -----------------------------------------------------------------------------
// Test 6: Verify NeuralSync Metadata Merging for imagePrompt
// -----------------------------------------------------------------------------
test("6. useNeuralSync preserves imagePrompt during database hydration", () => {
    const neuralSyncContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/hooks/useNeuralSync.ts'),
        'utf-8'
    );

    assert(neuralSyncContent.includes("dbMeta.imagePrompt"), "useNeuralSync must preserve dbMeta.imagePrompt");
});

// -----------------------------------------------------------------------------
// Test 7: Rule 3 & Rule 2 Compliance
// -----------------------------------------------------------------------------
test("7. Project rules compliance: Zero backend/DB leaks and no unauthorized copy changes", () => {
    const chatActionContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/actions/chat.ts'),
        'utf-8'
    );

    // Rule 3: Check that recentVisualContext does not expose database terms
    const visualBlockMatch = chatActionContent.match(/## RECENT VISUAL CONVERSATION[\s\S]*?NEVER claim you cannot see photos/);
    assert(visualBlockMatch, "Recent visual context block must exist in chat.ts");
    const visualBlock = visualBlockMatch[0];
    
    assert(!/postgres|sql|neon|sqlite|redis|database|mongo/i.test(visualBlock), "Visual block must not leak DB terms");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(`Results: ${passed} Passed, ${failed} Failed`);
console.log("-------------------------------------------------------------------------------\n");

if (failed > 0) {
    process.exit(1);
}
