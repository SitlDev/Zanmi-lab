const fs = require('fs');
const path = require('path');
const assert = require('assert');

function runAudit() {
    console.log('🔍 Auditing Mobile Chat Vertical-Only Scroll Enforcement (100% Traceability)...\n');
    let errors = 0;

    // 1. Audit globals.css
    console.log('1. Checking apps/web/src/app/globals.css:');
    const cssPath = path.resolve('apps/web/src/app/globals.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    const cssChecks = [
        { name: 'html, body rule exists', check: cssContent.includes('html, body') },
        { name: 'max-width: 100vw on html, body', check: cssContent.includes('max-width: 100vw;') },
        { name: 'overflow-x: hidden on html, body', check: cssContent.includes('overflow-x: hidden;') },
        { name: 'touch-action: pan-y on html, body', check: cssContent.includes('touch-action: pan-y;') },
        { name: 'overscroll-behavior-x: none on html, body', check: cssContent.includes('overscroll-behavior-x: none;') }
    ];

    for (const c of cssChecks) {
        if (!c.check) {
            console.error(`  ❌ Failed: ${c.name}`);
            errors++;
        } else {
            console.log(`  ✓ Passed: ${c.name}`);
        }
    }

    // 2. Audit app/layout.tsx
    console.log('\n2. Checking apps/web/src/app/app/layout.tsx:');
    const layoutPath = path.resolve('apps/web/src/app/app/layout.tsx');
    const layoutContent = fs.readFileSync(layoutPath, 'utf8');

    const layoutChecks = [
        { name: 'App root container has overflow-x-hidden', check: layoutContent.includes('overflow-x-hidden w-full max-w-full touch-pan-y overscroll-x-none') },
        { name: 'Main element has touch-pan-y and overscroll-x-none', check: layoutContent.includes('main className="flex-1 flex flex-col relative overflow-hidden overflow-x-hidden pb-16 md:pb-0 w-full max-w-full touch-pan-y overscroll-x-none"') }
    ];

    for (const c of layoutChecks) {
        if (!c.check) {
            console.error(`  ❌ Failed: ${c.name}`);
            errors++;
        } else {
            console.log(`  ✓ Passed: ${c.name}`);
        }
    }

    // 3. Audit app/chat/page.tsx
    console.log('\n3. Checking apps/web/src/app/app/chat/page.tsx:');
    const chatPath = path.resolve('apps/web/src/app/app/chat/page.tsx');
    const chatContent = fs.readFileSync(chatPath, 'utf8');

    const chatChecks = [
        { name: 'Chat root container has touch-pan-y and overflow-x-hidden', check: chatContent.includes('overflow-hidden overflow-x-hidden touch-pan-y overscroll-x-none') },
        { name: 'Header has overflow-x-hidden', check: chatContent.includes('<header className="px-4 py-3 md:px-8 md:py-5 flex items-center justify-between z-30 sticky top-0 backdrop-blur-3xl border-b transition-colors duration-500 bg-bg-primary/[0.15] border-rose-500/10 text-text-primary w-full max-w-full overflow-x-hidden">') },
        { name: 'Partner name in header is truncated for mobile', check: chatContent.includes('truncate max-w-[130px] xs:max-w-[180px] sm:max-w-none') },
        { name: 'Message feed scrollRef has overflow-y-auto, overflow-x-hidden, touch-pan-y, overscroll-x-none, overscroll-y-contain', check: 
            chatContent.includes('overflow-y-auto overflow-x-hidden w-full max-w-full touch-pan-y overscroll-x-none overscroll-y-contain') 
        },
        { name: 'Message rows have w-full max-w-full overflow-hidden', check: chatContent.includes('flex flex-col group w-full max-w-full overflow-hidden') },
        { name: 'Message bubbles have break-words and overflow-wrap:anywhere', check: chatContent.includes('break-words [overflow-wrap:anywhere] max-w-full overflow-hidden') },
        { name: 'Image cards have w-full max-w-full', check: chatContent.includes('w-full max-w-full sm:max-w-sm bg-black/20 cursor-pointer group min-h-[160px]') },
        { name: 'Video cards have w-full max-w-full', check: chatContent.includes('w-full max-w-full sm:max-w-sm bg-black/20 cursor-pointer') },
        { name: 'Mobile bottom nav bar has overflow-x-hidden and touch-pan-y', check: chatContent.includes('bg-bg-primary/80 backdrop-blur-2xl w-full max-w-full overflow-x-hidden touch-pan-y overscroll-x-none') },
        { name: 'Floating input bar has overflow-x-hidden and touch-pan-y', check: chatContent.includes('bg-gradient-to-t from-bg-primary via-bg-primary/90 to-transparent w-full max-w-full overflow-x-hidden touch-pan-y overscroll-x-none') },
        { name: 'Textarea input wraps words safely', check: chatContent.includes('break-words [overflow-wrap:anywhere]') }
    ];

    for (const c of chatChecks) {
        if (!c.check) {
            console.error(`  ❌ Failed: ${c.name}`);
            errors++;
        } else {
            console.log(`  ✓ Passed: ${c.name}`);
        }
    }

    console.log('\n=========================================');
    if (errors === 0) {
        console.log('🎉 AUDIT PASSED: 100% of mobile vertical-only scroll checks passed successfully!');
        process.exit(0);
    } else {
        console.error(`❌ AUDIT FAILED with ${errors} error(s).`);
        process.exit(1);
    }
}

runAudit();
