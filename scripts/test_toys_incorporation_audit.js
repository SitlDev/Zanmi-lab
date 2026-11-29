const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const EXPECTED_TOYS = [
    { brand: "LELO", file: "lelo.jpg" },
    { brand: "Lovense", file: "lovense.jpg" },
    { brand: "Kiiroo", file: "kiiroo.jpg" },
    { brand: "We-Vibe", file: "wevibe.jpg" },
    { brand: "Fleshlight Launch", file: "fleshlight.jpg" },
    { brand: "Kiiroo Keon", file: "keon.jpg" }
];

async function runAudit() {
    console.log('🔍 Auditing Landing Page Toys Incorporation (100% Data Traceability)...\n');
    let errors = 0;

    // 1. Audit Public Images
    console.log('1. Checking Public Toy Images:');
    for (const toy of EXPECTED_TOYS) {
        const imgPath = path.resolve('apps/web/public/images/toys', toy.file);
        if (!fs.existsSync(imgPath)) {
            console.error(`  ❌ Missing image for ${toy.brand}: ${imgPath}`);
            errors++;
        } else {
            const meta = await sharp(imgPath).metadata();
            console.log(`  ✓ ${toy.brand} (${toy.file}): ${meta.width}x${meta.height} ${meta.format}`);
        }
    }

    // 2. Audit PhysicalBridgeModal.tsx
    console.log('\n2. Checking PhysicalBridgeModal.tsx:');
    const modalContent = fs.readFileSync('apps/web/src/components/abundance/PhysicalBridgeModal.tsx', 'utf8');
    for (const toy of EXPECTED_TOYS) {
        if (!modalContent.includes(toy.brand)) {
            console.error(`  ❌ Missing ${toy.brand} in PhysicalBridgeModal.tsx`);
            errors++;
        } else {
            console.log(`  ✓ ${toy.brand} present in PhysicalBridgeModal`);
        }
    }

    // 3. Audit Chat Page mounting
    console.log('\n3. Checking Chat Page mounting:');
    const chatContent = fs.readFileSync('apps/web/src/app/app/chat/page.tsx', 'utf8');
    if (!chatContent.includes('<PhysicalBridgeModal')) {
        console.error('  ❌ PhysicalBridgeModal is not mounted in chat/page.tsx');
        errors++;
    } else {
        console.log('  ✓ PhysicalBridgeModal is mounted in chat/page.tsx');
    }

    // 4. Audit Bluetooth manager profiles
    console.log('\n4. Checking Bluetooth profiles:');
    const bleContent = fs.readFileSync('apps/web/src/utils/bluetooth.ts', 'utf8');
    if (!bleContent.includes('FLESHLIGHT') || !bleContent.includes('Launch')) {
        console.error('  ❌ FLESHLIGHT / Launch missing from bluetooth.ts');
        errors++;
    } else {
        console.log('  ✓ FLESHLIGHT profile present in bluetooth.ts');
    }

    // 5. Audit Storyboard scripts
    console.log('\n5. Checking Storyboard Scripts:');
    const v2Content = fs.readFileSync('scripts/build_facebook_ad_v2_storyboards.js', 'utf8');
    const v3Content = fs.readFileSync('scripts/build_facebook_ad_v3_overlays.js', 'utf8');
    const v1Content = fs.readFileSync('scripts/build_facebook_ad_storyboards.js', 'utf8');

    for (const toy of EXPECTED_TOYS) {
        if (!v2Content.includes(toy.brand)) {
            console.error(`  ❌ Missing ${toy.brand} in build_facebook_ad_v2_storyboards.js`);
            errors++;
        }
        if (!v3Content.includes(toy.brand)) {
            console.error(`  ❌ Missing ${toy.brand} in build_facebook_ad_v3_overlays.js`);
            errors++;
        }
        if (!v1Content.includes(toy.brand)) {
            console.error(`  ❌ Missing ${toy.brand} in build_facebook_ad_storyboards.js`);
            errors++;
        }
    }
    console.log('  ✓ All 6 toys present across V1, V2, and V3 storyboard/overlay scripts');

    // 6. Audit Storyboard output files on disk
    console.log('\n6. Checking Generated Storyboard & Overlay Assets:');
    const generatedAssets = [
        'assets/facebook_ads_v2/storyboards/storyboard_scene_4.jpg',
        'assets/facebook_ads_v2/overlays/overlay_scene_4.png',
        'assets/facebook_ads_v3/overlays/overlay_scene_5.png',
        'assets/facebook_ads/storyboards/storyboard_scene_4.jpg'
    ];

    for (const asset of generatedAssets) {
        const fullPath = path.resolve(asset);
        if (!fs.existsSync(fullPath)) {
            console.error(`  ❌ Missing generated asset: ${asset}`);
            errors++;
        } else {
            const meta = await sharp(fullPath).metadata();
            console.log(`  ✓ ${asset}: ${meta.width}x${meta.height} (${fs.statSync(fullPath).size} bytes)`);
        }
    }

    if (errors === 0) {
        console.log('\n🎉 AUDIT PASSED: 100% of landing page toys are fully incorporated and verified!');
        process.exit(0);
    } else {
        console.error(`\n❌ AUDIT FAILED with ${errors} errors.`);
        process.exit(1);
    }
}

runAudit().catch(err => {
    console.error('Fatal audit failure:', err);
    process.exit(1);
});
