const assert = require('assert');

// Test regex logic from stripImageDescriptionsFromChatText & Message.tsx
const DESCRIPTION_PATTERNS = [
    // "Here is/Here's a photo/picture/selfie/snap of me/us <any words until end of sentence>..."
    /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is)|this is|attached is|i took|i snapped|sharing|sending)\s+(?:a\s+)?(?:photo|picture|selfie|snapshot|pic|image)\s+of\s+(?:me|myself|us|the two of us|both of us)[^.!?\n]*[.!?:]?\s*/gi,
    // "Here is/Here's a photo/picture/selfie for you..." or "Here's a photo of me:"
    /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is)|this is|attached is|i took|i snapped|sharing|sending)\s+(?:a\s+)?(?:photo|picture|selfie|snapshot|pic|image)(?:\s+of\s+(?:me|myself|us))?(?:\s+(?:for you|just now|i took))?[:.]?\s*$/gi,
    // "In this photo/picture/selfie/image, I am/we are/you can see..."
    /(?:^|[.!?\n]|\s)\s*(?:in this (?:photo|picture|selfie|image|shot),?\s*[^.!?\n]*[.!?:]?\s*)/gi,
    // "I'm wearing ... in this photo/picture/selfie"
    /(?:^|[.!?\n]|\s)\s*(?:i(?:'m| am) wearing\s+[^.!?\n]*(?:in this (?:photo|picture|selfie)|for you)[.!?:]?\s*)/gi,
    // Trailing announcements like "Here's a photo:" or "Check this out:"
    /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is) (?:a )?(?:photo|picture|selfie|pic|snapshot)|check this out|take a look)[:.]?\s*$/gi,
];

function cleanDialogue(text) {
    let clean = text.replace(/\[(?:VIDEO|IMAGE):\s*[^\]]+\]/gi, '').replace(/#\.image_caption[^\n]*/gi, '').trim();
    for (const p of DESCRIPTION_PATTERNS) {
        clean = clean.replace(p, '').trim();
    }
    return clean;
}

const tests = [
    {
        name: "Full redundant description with outfit and location",
        input: "Here is a photo of me wearing a red dress at the cafe sipping coffee. [IMAGE: CAFE: woman in red dress, coffee]",
        expectedClean: ""
    },
    {
        name: "Casual conversation + photo description",
        input: "I was just thinking about you today 💕 Here's a photo of me: [IMAGE: selfie in morning light]",
        expectedClean: "I was just thinking about you today 💕"
    },
    {
        name: "Couple photo announcement",
        input: "Here is a picture of us having fun in Paris together! [IMAGE: COUPLE: romantic couple in Paris]",
        expectedClean: ""
    },
    {
        name: "In this photo narrative",
        input: "In this photo, I am smiling on the couch in my favorite sweater. [IMAGE: woman on couch]",
        expectedClean: ""
    },
    {
        name: "Sweet natural dialogue without description",
        input: "Wish you were sitting right here with me 🥰 [IMAGE: beach sunset]",
        expectedClean: "Wish you were sitting right here with me 🥰"
    }
];

let allPassed = true;
for (const t of tests) {
    const result = cleanDialogue(t.input);
    const passed = result === t.expectedClean;
    console.log(`[${passed ? 'PASS' : 'FAIL'}] ${t.name}`);
    console.log(`  Input:    "${t.input}"`);
    console.log(`  Result:   "${result}"`);
    console.log(`  Expected: "${t.expectedClean}"`);
    if (!passed) allPassed = false;
}

if (!allPassed) {
    console.error("Some tests failed!");
    process.exit(1);
} else {
    console.log("\n>>> ALL TESTS PASSED SUCCESSFULLY! 100% CLEAN DIALOGUE! <<<");
}
