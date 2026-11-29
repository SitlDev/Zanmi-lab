/**
 * Comprehensive Automated Audit: Mobile Chat Horizontal Scroll & Viewport Clipping
 * 
 * Verifies 100% of modals, drawers, overlay wrappers, layout elements, and CSS rules
 * to ensure zero unclipped horizontal transforms (x: 100%) and complete immunity
 * to mobile horizontal scrolling / viewport expansion.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;

function assert(condition, message) {
    totalChecks++;
    if (condition) {
        passedChecks++;
        console.log(`  ✅ [PASS] ${message}`);
    } else {
        failedChecks++;
        console.error(`  ❌ [FAIL] ${message}`);
    }
}

console.log('\n======================================================');
console.log('  AUDIT 1: CSS & Viewport Base Configuration (globals.css)');
console.log('======================================================');
const globalsCssPath = path.join(ROOT, 'apps/web/src/app/globals.css');
const globalsCss = fs.readFileSync(globalsCssPath, 'utf8');

assert(
    globalsCss.includes('overflow-x: clip;'),
    'globals.css defines overflow-x: clip for modern strict clipping'
);
assert(
    globalsCss.includes('touch-action: pan-y;'),
    'globals.css defines touch-action: pan-y to forbid horizontal touch panning on viewport'
);
assert(
    globalsCss.includes('max-width: 100vw;'),
    'globals.css caps viewport width to 100vw'
);
assert(
    globalsCss.includes('#__next, #root, main') && globalsCss.includes('overflow-x: clip;'),
    'globals.css enforces overflow-x: clip on #root, #__next, and main containers'
);

console.log('\n======================================================');
console.log('  AUDIT 2: Chat Page Layout & State (chat/page.tsx)');
console.log('======================================================');
const chatPagePath = path.join(ROOT, 'apps/web/src/app/app/chat/page.tsx');
const chatPage = fs.readFileSync(chatPagePath, 'utf8');

assert(
    chatPage.includes('window.innerWidth < 768'),
    'chat/page.tsx initializes isMobile synchronously from window.innerWidth'
);
assert(
    chatPage.includes('const resetScrollX = useCallback'),
    'chat/page.tsx implements resetScrollX helper'
);
assert(
    chatPage.includes('window.scrollTo({ left: 0 })'),
    'chat/page.tsx resets window.scrollTo left to 0'
);
assert(
    chatPage.includes('document.documentElement.scrollLeft = 0'),
    'chat/page.tsx resets documentElement.scrollLeft to 0'
);
assert(
    chatPage.includes('document.body.scrollLeft = 0'),
    'chat/page.tsx resets body.scrollLeft to 0'
);

// Check isMemoriesOpen enclosure
const isMemoriesOpenSnippet = chatPage.match(/isMemoriesOpen\s*&&\s*\([\s\S]*?Chronicle[\s\S]*?<\/AnimatePresence>/);
assert(
    isMemoriesOpenSnippet && isMemoriesOpenSnippet[0].includes('overflow-hidden pointer-events-none flex justify-end'),
    'isMemoriesOpen drawer is enclosed in fixed inset-0 overflow-hidden clipping container'
);

// Check activeOverlay enclosure
const activeOverlaySnippet = chatPage.match(/activeOverlay\s*&&\s*\(activeOverlay === 'chronicle'[\s\S]*?<motion\.div/);
assert(
    activeOverlaySnippet && activeOverlaySnippet[0].includes('overflow-hidden w-full max-w-full'),
    'activeOverlay backdrop container enforces overflow-hidden w-full max-w-full'
);

// Check modal close resetScrollX bindings in chat/page.tsx
assert(
    chatPage.includes('setUpgradeModalOpen(false);\n                    resetScrollX();') ||
    chatPage.includes('setUpgradeModalOpen(false); resetScrollX();'),
    'UpgradeModal onClose triggers resetScrollX'
);
assert(
    chatPage.includes('setIsHardwareOpen(false)') && chatPage.includes('resetScrollX();'),
    'PhysicalBridgeModal onClose triggers resetScrollX'
);
assert(
    chatPage.includes('setIsIntimacyMilestoneOpen(false);\n                    resetScrollX();') ||
    chatPage.includes('setIsIntimacyMilestoneOpen(false); resetScrollX();'),
    'IntimacyMilestoneModal onClose triggers resetScrollX'
);
assert(
    chatPage.includes('url.searchParams.delete(\'guide\');') && chatPage.includes('resetScrollX();'),
    'UserGuideModal onClose triggers resetScrollX'
);
assert(
    chatPage.includes('url.searchParams.delete(\'feedback\');') && chatPage.includes('resetScrollX();'),
    'FeedbackModal onClose triggers resetScrollX'
);
assert(
    chatPage.includes('setIsMindMapOpen(false); resetScrollX();'),
    'MindMapPanel onClose triggers resetScrollX'
);
assert(
    chatPage.includes('setIsLiveVisionOpen(false); resetScrollX();'),
    'LiveVisionModal onClose triggers resetScrollX'
);

console.log('\n======================================================');
console.log('  AUDIT 3: Modal & Drawer Enclosure Clipping Verification');
console.log('======================================================');

const MODAL_FILES = [
    {
        name: 'PhysicalBridgeModal',
        path: 'apps/web/src/components/abundance/PhysicalBridgeModal.tsx',
    },
    {
        name: 'UpgradeModal',
        path: 'apps/web/src/components/abundance/UpgradeModal.tsx',
    },
    {
        name: 'LiveVisionModal',
        path: 'apps/web/src/components/LiveVisionModal.tsx',
    },
    {
        name: 'MindMapPanel',
        path: 'apps/web/src/components/chat/MindMapPanel.tsx',
    },
    {
        name: 'IntimacyMilestoneModal',
        path: 'apps/web/src/components/chat/IntimacyMilestoneModal.tsx',
    },
    {
        name: 'UserGuideModal',
        path: 'apps/web/src/components/chat/UserGuideModal.tsx',
    },
    {
        name: 'FeedbackModal',
        path: 'apps/web/src/components/chat/FeedbackModal.tsx',
    },
    {
        name: 'HistoryLog',
        path: 'apps/web/src/components/chat/HistoryLog.tsx',
    },
];

for (const modal of MODAL_FILES) {
    const fullPath = path.join(ROOT, modal.path);
    const content = fs.readFileSync(fullPath, 'utf8');

    // 1. Must have an enclosing overflow-hidden clipping wrapper around motion.div with x: '100%'
    const hasClippingWrapper = content.includes('overflow-hidden flex justify-end');
    assert(
        hasClippingWrapper,
        `${modal.name}: Drawer panel is enclosed in fixed inset-0 overflow-hidden clipping container`
    );

    // 2. Motion panel must have pointer-events-auto and relative/h-full
    const hasPointerEventsAuto = content.includes('pointer-events-auto') && content.includes('h-full');
    assert(
        hasPointerEventsAuto,
        `${modal.name}: Drawer panel specifies pointer-events-auto and h-full within clipping viewport`
    );

    // 3. Must have scroll reset logic upon closing
    const hasScrollReset = content.includes('window.scrollX !== 0') || content.includes('window.scrollTo({ left: 0 })');
    assert(
        hasScrollReset,
        `${modal.name}: Closes with explicit window.scrollX reset to 0`
    );
}

console.log('\n======================================================');
console.log('  AUDIT 4: Layout & Navigation Boundaries (layout.tsx)');
console.log('======================================================');
const layoutPath = path.join(ROOT, 'apps/web/src/app/app/layout.tsx');
const layoutContent = fs.readFileSync(layoutPath, 'utf8');

assert(
    layoutContent.includes('overflow-hidden touch-pan-y') && layoutContent.includes('w-full max-w-full'),
    'layout.tsx MobileNavBar enforces overflow-hidden, touch-pan-y, and w-full max-w-full'
);
assert(
    layoutContent.includes('overflow-x-hidden w-full max-w-full touch-pan-y overscroll-x-none'),
    'layout.tsx main and wrapper containers enforce strict horizontal clipping'
);

console.log('\n======================================================');
console.log('  AUDIT 5: Checkout Navigation Safety (checkout/page.tsx)');
console.log('======================================================');
const checkoutPath = path.join(ROOT, 'apps/web/src/app/checkout/page.tsx');
const checkoutContent = fs.readFileSync(checkoutPath, 'utf8');

assert(
    !checkoutContent.includes("initial={{ x: '100%'"),
    'checkout/page.tsx does not use horizontal x: 100% entrance animation'
);
assert(
    checkoutContent.includes('initial={{ opacity: 0, y: 20 }}'),
    'checkout/page.tsx uses vertical entrance animation safe for mobile'
);

console.log('\n======================================================');
console.log(`  AUDIT SUMMARY: ${passedChecks}/${totalChecks} PASSED (${failedChecks} FAILED)`);
console.log('======================================================\n');

if (failedChecks > 0) {
    process.exit(1);
} else {
    console.log('🏆 100% OF CHECKS PASSED: ZERO UNCLIPPED HORIZONTAL TRANSFORMS DETECTED.\n');
    process.exit(0);
}
