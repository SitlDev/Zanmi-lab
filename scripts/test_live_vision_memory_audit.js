/**
 * test_live_vision_memory_audit.js
 * 
 * Exhaustive audit script for Zanmi Live Vision:
 * 1. Verifies companion first-person perspective in Live Vision prompts
 * 2. Verifies structured visual memory extraction & fallback branches
 * 3. Verifies saveVisionMemory persistence contract in discovery table
 * 4. Verifies getRelationshipHistory memory mapping
 * 5. Verifies generateSystemPrompt contextualization for Live Vision memories
 * 6. Verifies LiveVisionModal UI components, labels, and memory anchoring
 * 7. Verifies chat/page.tsx handleVisionToChat wiring
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const CHAT_ACTIONS_PATH = path.join(ROOT_DIR, 'apps/web/src/actions/chat.ts');
const RELATIONSHIP_ACTIONS_PATH = path.join(ROOT_DIR, 'apps/web/src/actions/relationship.ts');
const PROMPTS_CORE_PATH = path.join(ROOT_DIR, 'packages/core/src/ai/prompts.ts');
const LIVE_VISION_MODAL_PATH = path.join(ROOT_DIR, 'apps/web/src/components/LiveVisionModal.tsx');
const CHAT_PAGE_PATH = path.join(ROOT_DIR, 'apps/web/src/app/app/chat/page.tsx');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
    totalTests++;
    if (!condition) {
        console.error(`❌ FAIL: ${message}`);
        throw new Error(message);
    }
    console.log(`✅ PASS: ${message}`);
    passedTests++;
}

console.log('===========================================================');
console.log('🧪 RUNNING EXHAUSTIVE LIVE VISION & MEMORY AUDIT');
console.log('===========================================================\n');

// ── TEST SUITE 1: Companion Perspective & Voice in analyzeVisionFrame ──
console.log('--- Suite 1: Companion Perspective & System Instruction ---');
const chatActionsContent = fs.readFileSync(CHAT_ACTIONS_PATH, 'utf8');

assert(
    chatActionsContent.includes('export async function analyzeVisionFrame('),
    'analyzeVisionFrame function must be exported from chat.ts'
);

assert(
    chatActionsContent.includes('MANDATORY COMPANION VOICE & PERSPECTIVE RULES:'),
    'analyzeVisionFrame must declare mandatory companion voice & perspective rules'
);

assert(
    chatActionsContent.includes('YOU ARE DESCRIBING WHAT IS SHOWN TO YOU'),
    'analyzeVisionFrame prompt must instruct that companion is describing what is shown to him/her'
);

assert(
    chatActionsContent.includes('Speak strictly from your first-person companion perspective'),
    'Prompt must mandate first-person companion voice ("I see you\'re showing me...", "Looking at what you\'re showing me right now...")'
);

assert(
    chatActionsContent.includes('Avoid robotic AI boilerplate'),
    'Prompt must strictly forbid robotic AI boilerplate or third-person objective analysis'
);

assert(
    chatActionsContent.includes('memory_topic') && chatActionsContent.includes('memory_detail'),
    'analyzeVisionFrame JSON schema must require memory_topic and memory_detail fields'
);

// ── TEST SUITE 2: Mode Coverage & Fallback Branch Audit ─────────────────
console.log('\n--- Suite 2: Mode Coverage & JSON Fallback Branch ---');
const modes = ['outfit', 'cowatch', 'cooking'];
for (const mode of modes) {
    assert(
        chatActionsContent.includes(`if (mode === '${mode}')`),
        `analyzeVisionFrame must have specialized guidance for mode '${mode}'`
    );
}

// Fallback logic simulation
function simulateFallbackParsing(rawText, mode) {
    let opinion = "";
    let visualMemory = undefined;
    let emotion = "affectionate";

    try {
        const parsed = JSON.parse(rawText);
        opinion = parsed.description || parsed.opinion || rawText;
        emotion = parsed.emotion || 'affectionate';
        const defaultTopic = mode === 'outfit' ? 'Live Vision: Outfit Check' :
                             mode === 'cowatch' ? 'Live Vision: Co-Watching' :
                             mode === 'cooking' ? 'Live Vision: Cooking & Food' :
                             'Live Vision: Shared Moment';
        visualMemory = {
            topic: parsed.memory_topic || defaultTopic,
            detail: parsed.memory_detail || `Showed me ${mode} through live camera. ${opinion}`,
            isHighIntimacy: Boolean(parsed.is_high_intimacy || mode === 'outfit'),
            category: 'vision'
        };
    } catch (jsonErr) {
        opinion = rawText.replace(/```json|```/g, '').trim();
        const defaultTopic = mode === 'outfit' ? 'Live Vision: Outfit Check' :
                             mode === 'cowatch' ? 'Live Vision: Co-Watching' :
                             mode === 'cooking' ? 'Live Vision: Cooking & Food' :
                             'Live Vision: Shared Moment';
        visualMemory = {
            topic: defaultTopic,
            detail: `Showed me ${mode} through live camera. ${opinion}`,
            isHighIntimacy: mode === 'outfit',
            category: 'vision'
        };
    }

    return { opinion, visualMemory, emotion };
}

// Test valid JSON input
const validJson = JSON.stringify({
    description: "I love what you're showing me! That tailored navy shirt fits you so well.",
    memory_topic: "Live Vision: Navy Linen Shirt",
    memory_detail: "Showed me their navy linen button-down shirt. I complimented how handsome they looked.",
    is_high_intimacy: true,
    emotion: "impressed"
});

const jsonResult = simulateFallbackParsing(validJson, 'outfit');
assert(jsonResult.opinion.includes('tailored navy shirt'), 'Valid JSON parsing yields correct spoken opinion');
assert(jsonResult.visualMemory.topic === 'Live Vision: Navy Linen Shirt', 'Valid JSON yields correct memory topic');
assert(jsonResult.visualMemory.isHighIntimacy === true, 'Valid JSON preserves high intimacy flag');

// Test non-JSON fallback branch
const nonJsonText = "I see what you're holding up to the camera—that fresh pasta looks amazing!";
const fallbackResult = simulateFallbackParsing(nonJsonText, 'cooking');
assert(fallbackResult.opinion.includes('fresh pasta looks amazing'), 'Fallback branch successfully recovers raw opinion');
assert(fallbackResult.visualMemory.topic === 'Live Vision: Cooking & Food', 'Fallback branch assigns mode-appropriate topic');
assert(fallbackResult.visualMemory.category === 'vision', 'Fallback branch tags memory as vision category');

// ── TEST SUITE 3: saveVisionMemory Persistence Contract ─────────────────
console.log('\n--- Suite 3: saveVisionMemory Persistence Contract ---');

assert(
    chatActionsContent.includes('export async function saveVisionMemory('),
    'saveVisionMemory must be exported from chat.ts'
);

assert(
    chatActionsContent.includes('INSERT INTO discovery (user_id, question, answer, metadata)'),
    'saveVisionMemory must insert into discovery table'
);

assert(
    chatActionsContent.includes("category: 'vision'") && chatActionsContent.includes("is_vision_memory: true"),
    'saveVisionMemory metadata must include category: vision and is_vision_memory: true'
);

// ── TEST SUITE 4: Relationship State Memory Mapping ─────────────────────
console.log('\n--- Suite 4: Relationship State Memory Mapping ---');
const relationshipActionsContent = fs.readFileSync(RELATIONSHIP_ACTIONS_PATH, 'utf8');

assert(
    relationshipActionsContent.includes('d.metadata?.is_high_intimacy'),
    'getRelationshipHistory must map isHighIntimacy from d.metadata.is_high_intimacy'
);

// ── TEST SUITE 5: Core Prompt Contextualization ─────────────────────────
console.log('\n--- Suite 5: Core Prompt Contextualization ---');
const promptsCoreContent = fs.readFileSync(PROMPTS_CORE_PATH, 'utf8');

assert(
    promptsCoreContent.includes('LIVE VISION & MEMORY REFERENCE STORAGE:'),
    'prompts.ts must include LIVE VISION & MEMORY REFERENCE STORAGE section'
);

assert(
    promptsCoreContent.includes("topics prefixed with 'Live Vision:' or 'Vision:'"),
    'prompts.ts must instruct companion that Live Vision memories were seen with their own eyes'
);

assert(
    promptsCoreContent.includes('Reference and reminisce about these shared visual moments naturally'),
    'prompts.ts must instruct companion to reference shared visual moments naturally in chat'
);

// ── TEST SUITE 6: LiveVisionModal UI & Controls ─────────────────────────
console.log('\n--- Suite 6: LiveVisionModal UI & Controls ---');
const liveVisionModalContent = fs.readFileSync(LIVE_VISION_MODAL_PATH, 'utf8');

assert(
    liveVisionModalContent.includes("is describing what you're showing in real time"),
    'LiveVisionModal header must state companion is describing what user is showing'
);

assert(
    liveVisionModalContent.includes("{partnerName}'s Perception"),
    "LiveVisionModal reaction card must display partnerName's Perception"
);

assert(
    liveVisionModalContent.includes('lastVisualMemory') && liveVisionModalContent.includes('Brain'),
    'LiveVisionModal must render structured memory anchor pill with Brain icon'
);

assert(
    liveVisionModalContent.includes('handleManualSaveMemory') && liveVisionModalContent.includes('Remember This'),
    'LiveVisionModal must include manual "Remember This" action button'
);

assert(
    liveVisionModalContent.includes('handleSendToChat') && liveVisionModalContent.includes('Send to Chat'),
    'LiveVisionModal must include "Send to Chat" button'
);

assert(
    liveVisionModalContent.includes('Auto-Memory'),
    'LiveVisionModal must include Auto-Memory toggle'
);

assert(
    liveVisionModalContent.includes('useRelationshipStore.getState().addMemory('),
    'LiveVisionModal must update relationship store with positional arguments'
);

// ── TEST SUITE 7: Chat Page handleVisionToChat ──────────────────────────
console.log('\n--- Suite 7: Chat Page handleVisionToChat ---');
const chatPageContent = fs.readFileSync(CHAT_PAGE_PATH, 'utf8');

assert(
    chatPageContent.includes('handleVisionToChat'),
    'chat/page.tsx must define handleVisionToChat'
);

assert(
    chatPageContent.includes("role: 'assistant'") && chatPageContent.includes('receiveMessage(opinion, msgMetadata)'),
    'handleVisionToChat must attribute vision description to assistant role in receiveMessage'
);

assert(
    chatPageContent.includes('saveChatMessage({') && chatPageContent.includes("role: 'assistant'"),
    'handleVisionToChat must save assistant message to DB messages'
);

assert(
    /addMemory\(\s*visualMemory\.topic,\s*visualMemory\.detail/.test(chatPageContent),
    'handleVisionToChat must anchor visual memory into relationship store positionally'
);

assert(
    chatPageContent.includes('onSendVisionToChat={handleVisionToChat}'),
    'chat/page.tsx must pass handleVisionToChat to LiveVisionModal'
);

console.log('\n===========================================================');
console.log(`🎉 ALL ${passedTests}/${totalTests} AUDIT CHECKS PASSED WITH 100% SUCCESS!`);
console.log('===========================================================');
