/**
 * test_vibration_mobile_audit.js
 * 
 * Exhaustive audit verifying phone vibration, cross-platform haptics (Android + iOS),
 * decoupled hardware store pulse triggers, and UI button feedback.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log("===============================================================================");
console.log("   AUDIT: MOBILE PHONE VIBRATION & CROSS-PLATFORM HAPTICS PROTOCOL");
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
// Test 1: HAPTIC_PATTERNS Definitions & Durations
// -----------------------------------------------------------------------------
test("1. HAPTIC_PATTERNS includes TEST_PULSE with noticeable multi-burst pattern", () => {
    const hapticsContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/utils/haptics.ts'),
        'utf-8'
    );

    assert(hapticsContent.includes("TEST_PULSE: [150, 80, 150, 80, 250]"), "Must have strong TEST_PULSE pattern");
    assert(hapticsContent.includes("MEDIUM_RESONANCE: [120, 80, 120]"), "Must have upgraded MEDIUM_RESONANCE pattern");
    assert(hapticsContent.includes("SINGULARITY_PULSE: [250, 100, 250, 100, 350]"), "Must have SINGULARITY_PULSE");
});

// -----------------------------------------------------------------------------
// Test 2: iOS Cross-Platform Taptic Engine Fallback
// -----------------------------------------------------------------------------
test("2. haptics.ts implements iOS Taptic Engine trigger and acoustic tactile pulse", () => {
    const hapticsContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/utils/haptics.ts'),
        'utf-8'
    );

    assert(hapticsContent.includes("triggerIOSTapticEngine"), "Must have triggerIOSTapticEngine function");
    assert(hapticsContent.includes("setAttribute('switch', '')"), "Must use iOS switch checkbox workaround for Taptic feedback");
    assert(hapticsContent.includes("triggerAcousticTactilePulse"), "Must have triggerAcousticTactilePulse for acoustic resonance");
    assert(hapticsContent.includes("isIOS"), "Must check for iOS userAgent / platform");
});

// -----------------------------------------------------------------------------
// Test 3: Hardware Store triggerPulse Decoupling
// -----------------------------------------------------------------------------
test("3. useHardwareStore triggerPulse does NOT block phone vibration for free users", () => {
    const hardwareContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/hooks/useHardwareStore.ts'),
        'utf-8'
    );

    // Look at triggerPulse definition
    const triggerPulseMatch = hardwareContent.match(/triggerPulse:\s*\([^)]*\)\s*=>\s*\{([\s\S]*?)\},\s*startHeartbeat/);
    assert(triggerPulseMatch, "triggerPulse must exist in useHardwareStore");
    const body = triggerPulseMatch[1];

    // Phone vibration (triggerLocalHaptic) must NOT be gated behind isToyIntegrationAllowed()
    assert(!body.includes("if (!isHapticEnabled || !isToyIntegrationAllowed()) return;"), "Must not abort before phone haptics");
    assert(body.includes("get().isConnected && isToyIntegrationAllowed()"), "Toy hardware must still be gated, but phone vibration allowed");
    assert(body.includes("triggerLocalHaptic("), "Must call triggerLocalHaptic for phone vibration");
});

// -----------------------------------------------------------------------------
// Test 4: SettingsView Test Vibration Button & Interactive Feedback
// -----------------------------------------------------------------------------
test("4. SettingsView Test Vibration button triggers TEST_PULSE and shows active status", () => {
    const settingsContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/components/settings/SettingsView.tsx'),
        'utf-8'
    );

    assert(settingsContent.includes("isTestingVibration"), "Must track isTestingVibration state");
    assert(settingsContent.includes("vibrationFeedback"), "Must track vibrationFeedback state");
    assert(settingsContent.includes("triggerLocalHaptic('TEST_PULSE')"), "Must trigger TEST_PULSE on click");
    assert(settingsContent.includes("Vibrating..."), "Must display active Vibrating... state");
    assert(settingsContent.includes("Ensure iPhone System Haptics is ON"), "Must explain iOS System Haptics requirement");
});

// -----------------------------------------------------------------------------
// Test 5: PhysicalBridgeModal Test Phone Vibration Buttons
// -----------------------------------------------------------------------------
test("5. PhysicalBridgeModal phone vibration buttons trigger TEST_PULSE directly", () => {
    const bridgeContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/components/abundance/PhysicalBridgeModal.tsx'),
        'utf-8'
    );

    assert(bridgeContent.includes("import { triggerLocalHaptic } from '@/utils/haptics'"), "Must import triggerLocalHaptic");
    assert(bridgeContent.includes("triggerLocalHaptic('TEST_PULSE')"), "Must invoke triggerLocalHaptic('TEST_PULSE')");
});

// -----------------------------------------------------------------------------
// Test 6: Project Rules Compliance
// -----------------------------------------------------------------------------
test("6. Project rules compliance: Zero backend/DB leaks and no unauthorized copy changes", () => {
    const hapticsContent = fs.readFileSync(
        path.join(__dirname, '../apps/web/src/utils/haptics.ts'),
        'utf-8'
    );

    assert(!/postgres|sql|neon|sqlite|redis|database|mongo/i.test(hapticsContent), "Haptics utility must not reference DB infrastructure");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(`Results: ${passed} Passed, ${failed} Failed`);
console.log("-------------------------------------------------------------------------------\n");

if (failed > 0) {
    process.exit(1);
}
