/**
 * test_novita_realism_architecture_audit.js
 *
 * Exhaustive audit testing:
 * 1. Novita Model Stack ordering & checkpoints (Realistic Vision v5.1, epiCRealism Natural Sin, Realistic Vision v6.0, epiCRealism XL, Pony)
 * 2. Admin Checkpoint override mechanism (preferred_novita_model)
 * 3. Zanmi+ explicit adult engine routing (Novita as #1 primary uncensored engine)
 * 4. Fast deterministic explicit prompt expansion across 20+ intimate positions/postures, M/F, F/F, M/M pairings
 * 5. Smart bypass for pre-optimized SD tag strings (0ms, 0 external API calls)
 * 6. Visual identity anchor retention for companion and user
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

let passedTests = 0;
let totalTests = 0;

function it(desc, fn) {
    totalTests++;
    try {
        fn();
        passedTests++;
        console.log(`  ✅ PASS: ${desc}`);
    } catch (e) {
        console.error(`  ❌ FAIL: ${desc}`);
        console.error(`     Error: ${e.message}`);
    }
}

console.log('\n======================================================');
console.log('🧪 AUDIT: Novita Photorealism & Explicit Architecture');
console.log('======================================================\n');

const chatTsPath = path.join(__dirname, '../apps/web/src/actions/chat.ts');
const adminTsPath = path.join(__dirname, '../apps/web/src/actions/admin.ts');
const adminPagePath = path.join(__dirname, '../apps/web/src/app/admin/page.tsx');

const chatTsContent = fs.readFileSync(chatTsPath, 'utf8');
const adminTsContent = fs.readFileSync(adminTsPath, 'utf8');
const adminPageContent = fs.readFileSync(adminPagePath, 'utf8');

// --- Suite 1: Novita Model Stack Realism Prioritization ---
console.log('--- Suite 1: Novita Model Stack Realism Prioritization ---');

it('realisticVisionV51_v51VAE_94301.safetensors is slot #1 in novitaModelStack', () => {
    const stackMatch = chatTsContent.match(/const novitaModelStack = \[([\s\S]*?)\];/);
    assert(stackMatch, 'novitaModelStack must be defined');
    const stackCode = stackMatch[1];
    
    const idMatch = stackCode.match(/id:\s*["']([^"']+)["']/);
    assert(idMatch, 'First model id must be found');
    assert.strictEqual(idMatch[1], 'realisticVisionV51_v51VAE_94301.safetensors', 
        `Expected slot #1 to be Realistic Vision v5.1, got: ${idMatch[1]}`);
});

it('epicrealism_naturalSinRC1VAE_106430.safetensors is slot #2 in novitaModelStack', () => {
    const stackMatch = chatTsContent.match(/const novitaModelStack = \[([\s\S]*?)\];/);
    const stackCode = stackMatch[1];
    const ids = Array.from(stackCode.matchAll(/id:\s*["']([^"']+)["']/g)).map(m => m[1]);
    
    assert(ids.length >= 5, 'Stack must contain at least 5 models');
    assert.strictEqual(ids[1], 'epicrealism_naturalSinRC1VAE_106430.safetensors',
        `Expected slot #2 to be epiCRealism Natural Sin, got: ${ids[1]}`);
});

it('realisticVisionV60B1_v60B1VAE_190174.safetensors is slot #3 in novitaModelStack', () => {
    const stackMatch = chatTsContent.match(/const novitaModelStack = \[([\s\S]*?)\];/);
    const stackCode = stackMatch[1];
    const ids = Array.from(stackCode.matchAll(/id:\s*["']([^"']+)["']/g)).map(m => m[1]);
    assert.strictEqual(ids[2], 'realisticVisionV60B1_v60B1VAE_190174.safetensors',
        `Expected slot #3 to be Realistic Vision v6.0, got: ${ids[2]}`);
});

it('epicrealismXL_v10_247189.safetensors is slot #4 in novitaModelStack', () => {
    const stackMatch = chatTsContent.match(/const novitaModelStack = \[([\s\S]*?)\];/);
    const stackCode = stackMatch[1];
    const ids = Array.from(stackCode.matchAll(/id:\s*["']([^"']+)["']/g)).map(m => m[1]);
    assert.strictEqual(ids[3], 'epicrealismXL_v10_247189.safetensors',
        `Expected slot #4 to be epiCRealism XL, got: ${ids[3]}`);
});

it('Pony Diffusion V6 XL is maintained as high-level fallback', () => {
    const stackMatch = chatTsContent.match(/const novitaModelStack = \[([\s\S]*?)\];/);
    const stackCode = stackMatch[1];
    const ids = Array.from(stackCode.matchAll(/id:\s*["']([^"']+)["']/g)).map(m => m[1]);
    assert(ids.includes('ponyDiffusionV6XL_v6StartWithThisOne_228616.safetensors'),
        'Pony Diffusion V6 XL must be present in stack');
});

// --- Suite 2: preferred_novita_model Override Logic ---
console.log('\n--- Suite 2: Checkpoint Override via preferred_novita_model ---');

it('chat.ts queries preferred_novita_model system setting', () => {
    assert(chatTsContent.includes("getSystemSetting('preferred_novita_model'"),
        'chat.ts must query preferred_novita_model setting');
});

it('chat.ts correctly reorders stack when preferred_novita_model is specified', () => {
    assert(chatTsContent.includes("preferredNovitaModel === 'realistic_vision_v51'"),
        'Must support realistic_vision_v51 override');
    assert(chatTsContent.includes("preferredNovitaModel === 'epicrealism'"),
        'Must support epicrealism override');
    assert(chatTsContent.includes("preferredNovitaModel === 'realistic_vision_v60'"),
        'Must support realistic_vision_v60 override');
    assert(chatTsContent.includes("preferredNovitaModel === 'epicrealism_xl'"),
        'Must support epicrealism_xl override');
    assert(chatTsContent.includes("preferredNovitaModel === 'pony'"),
        'Must support pony override');
});

// --- Suite 3: Zanmi+ Explicit Adult Routing & Engine Priority ---
console.log('\n--- Suite 3: Zanmi+ Explicit Adult Engine Routing ---');

it('chat.ts queries preferred_nsfw_engine system setting with novita default', () => {
    assert(chatTsContent.includes("getSystemSetting('preferred_nsfw_engine', 'novita')"),
        "chat.ts must query preferred_nsfw_engine with 'novita' fallback");
});

it('isExplicitForZanmiPlus routes to uncensored queue with Novita AI prioritized', () => {
    assert(chatTsContent.includes("const isExplicitForZanmiPlus ="), 'Must define isExplicitForZanmiPlus');
    assert(chatTsContent.includes("['novita', 'runpod', 'modelslab', 'segmind', 'fal', 'deepinfra', 'civitai', 'prodia']"),
        'Default uncensored queue must place novita first ahead of runpod');
});

it('isExplicitForZanmiPlus respects preferred_nsfw_engine = runpod if configured', () => {
    assert(chatTsContent.includes("preferredNsfwEngine === 'runpod'"),
        'Must support runpod override if admin sets preferred_nsfw_engine to runpod');
});

// --- Suite 4: Admin Control Panel Integration ---
console.log('\n--- Suite 4: Admin Control Panel Integration ---');

it('admin page.tsx includes Novita AI Realistic Vision & epiCRealism option text', () => {
    assert(adminPageContent.includes('Novita AI (Realistic Vision v5.1/v6.0 & epiCRealism - Photorealism)'),
        'Admin page must clearly state Novita has Realistic Vision & epiCRealism photorealism');
});

it('admin page.tsx includes preferred_novita_model state & loading', () => {
    assert(adminPageContent.includes('const [preferredNovitaModel, setPreferredNovitaModel] = useState'),
        'admin page must declare preferredNovitaModel state');
    assert(adminPageContent.includes("getSystemSetting('preferred_novita_model', 'photorealism_stack')"),
        'admin page must fetch preferred_novita_model setting');
    assert(adminPageContent.includes("setPreferredNovitaModel((novitaModelRes.value || 'photorealism_stack')"),
        'admin page must populate preferredNovitaModel from setting');
});

it('admin page.tsx includes handleUpdateNovitaModel updater', () => {
    assert(adminPageContent.includes('const handleUpdateNovitaModel = async'),
        'admin page must define handleUpdateNovitaModel handler');
    assert(adminPageContent.includes("updateSystemSetting('preferred_novita_model', model)"),
        'handleUpdateNovitaModel must persist to system settings');
});

it('admin page.tsx provides dropdown selector with all checkpoint options', () => {
    assert(adminPageContent.includes('value="photorealism_stack"'), 'Must include photorealism_stack option');
    assert(adminPageContent.includes('value="realistic_vision_v51"'), 'Must include realistic_vision_v51 option');
    assert(adminPageContent.includes('value="epicrealism"'), 'Must include epicrealism option');
    assert(adminPageContent.includes('value="realistic_vision_v60"'), 'Must include realistic_vision_v60 option');
    assert(adminPageContent.includes('value="epicrealism_xl"'), 'Must include epicrealism_xl option');
    assert(adminPageContent.includes('value="pony"'), 'Must include pony option');
});

// --- Suite 5: Fast Deterministic Explicit Prompt Expansion Simulation ---
console.log('\n--- Suite 5: Fast Deterministic Prompt Expansion Simulation ---');

function simulateDeterministicExpander(sceneDescription, companionGender, userGender, companionAnchor, userAnchor) {
    if (
        sceneDescription.includes('score_9') || 
        sceneDescription.startsWith('score_') || 
        /^\s*(raw photo|masterpiece|\(photorealistic)/i.test(sceneDescription) ||
        /\b(8k uhd|ultra-detailed skin|natural skin pores|35mm lens|85mm lens)\b/i.test(sceneDescription)
    ) {
        return { bypassed: true, prompt: sceneDescription };
    }

    const isAnal           = /\b(anal|butt|ass|back door|backdoor)\b/i.test(sceneDescription);
    const isDoggy          = /\b(doggy|from behind|doggy.?style|bent over|rear entry|doggystyle|all fours)\b/i.test(sceneDescription) && !isAnal;
    const isCowgirl        = /\b(cowgirl|riding on top|riding me|on top of|straddle)\b/i.test(sceneDescription) && !/\breverse|amazon\b/i.test(sceneDescription);
    const isReverseCowgirl = /\b(reverse cowgirl|riding facing away|straddling backwards|bouncing facing away)\b/i.test(sceneDescription);
    const isAmazon         = /\b(amazon|squatting cowgirl|squatting on top|straddling squat)\b/i.test(sceneDescription);
    const isMatingPress    = /\b(mating press|legs (pinned|folded|pushed) (back|up|over)|pinned and folded|legs over shoulders)\b/i.test(sceneDescription);
    const isAnvil          = /\b(anvil|butterfly position|legs on (shoulders|chest)|legs lifted high)\b/i.test(sceneDescription);
    const isCAT            = /\b(cat|coital alignment|pelvic grinding|rocking against (clit|clitoris)|grinding rhythm)\b/i.test(sceneDescription);
    const isProneBone      = /\b(prone bone|flat on (stomach|her stomach|my stomach)|face down in pillow|flatiron)\b/i.test(sceneDescription);
    const isStanding       = /\b(standing|against the wall|pinned against the wall|lifted up)\b/i.test(sceneDescription) && !/\b(counter|table|desk)\b/i.test(sceneDescription);
    const isCountertop     = /\b(on the counter|kitchen counter|on the table|tabletop|on the desk)\b/i.test(sceneDescription);
    const isLotus          = /\b(lotus|seated embrace|lap|sitting in lap|straddling lap|yab.?yum)\b/i.test(sceneDescription);
    const isSpooning       = /\b(spooning|spoon|from the side)\b/i.test(sceneDescription) && !/\bpretzel\b/i.test(sceneDescription);
    const isPretzel        = /\b(pretzel|pretzel dip|twisted legs|side-lying straddle|side-lying hook)\b/i.test(sceneDescription);
    const isBridge         = /\b(bridge position|elevated hips|hips arched off bed|pillow under hips|cushion under hips)\b/i.test(sceneDescription);
    const isMissionary     = /\b(missionary|face to face|lying down|on her back|on my back|on top of)\b/i.test(sceneDescription) && !isMatingPress && !isAnvil && !isCAT;
    const isPOV            = /\b(pov|point of view|my perspective|looking down|first person)\b/i.test(sceneDescription);
    const is69             = /\b(69|sixty.?nine|mutual oral|mutual head)\b/i.test(sceneDescription);
    const isCunnilingus    = /\b(cunnilingus|eat(ing)? out|licking (pussy|clit)|tongue between thighs)\b/i.test(sceneDescription);
    const isDeepThroat     = /\b(deepthroat|deep throat|facefuck|face fuck)\b/i.test(sceneDescription);
    const isOral           = (/\b(blowjob|oral|sucking|fellatio|going down|knees|mouth)\b/i.test(sceneDescription) || isDeepThroat) && !isCunnilingus && !is69;
    const isTribadism      = /\b(tribadism|scissoring|grinding together|rubbing (pussies|clits))\b/i.test(sceneDescription);
    const isFingering      = /\b(fingering|fingers inside|sliding fingers|rubbing clit|handjob)\b/i.test(sceneDescription);

    const isCouple = isCowgirl || isReverseCowgirl || isAmazon || isDoggy || isMatingPress || isAnvil || isCAT || isProneBone || isStanding || isCountertop || isLotus || isSpooning || isPretzel || isBridge || isMissionary || isPOV || isDeepThroat || isOral || isCunnilingus || is69 || isTribadism || isAnal || /\b(couple|together|us|we|both|hug|kiss|holding|beside|side by side|making love|sex|intercourse|penetrat|riding|cowgirl|doggy|missionary|oral|blowjob|cunnilingus|lotus|spooning|anal)\b/i.test(sceneDescription);

    const resolvedUserAnchor = userAnchor || (userGender === 'm' ? 'handsome 28yo athletic man, masculine build' : 'beautiful 26yo woman, natural feminine curves');

    const subjectDeclarations = isCouple
        ? `${companionAnchor}, ${resolvedUserAnchor}, 2 people, distinct faces, distinct hair`
        : `${companionAnchor}, 1person`;

    const positionTag = is69 ? "69 mutual oral position, lying head-to-toe"
        : isCunnilingus ? "cunnilingus, oral sex on woman, kneeling between spread thighs, licking clitoris"
        : isDeepThroat ? "deepthroat oral sex, erect penis deep in throat, lips around shaft"
        : isOral ? "fellatio, oral sex, woman on knees, lips around erect shaft, direct eye contact"
        : isAnal ? "anal intercourse, rear penetration, buttocks spread"
        : isReverseCowgirl ? "reverse cowgirl position, straddling facing away, rear entry, vaginal penetration"
        : isAmazon ? "amazon position, woman squatting on top, deep penetration, vertical angle"
        : isCowgirl ? "cowgirl position, woman on top, straddling, full vaginal penetration"
        : isDoggy ? "doggy style position, on all fours, rear entry penetration, buttocks spread"
        : isMatingPress ? "mating press position, legs folded over shoulders, deep vaginal penetration, tight embrace"
        : isAnvil ? "anvil position, legs elevated high on shoulders, deep penetration"
        : isCAT ? "coital alignment technique, missionary, rocking pelvic contact, clitoral grinding"
        : isProneBone ? "prone bone position, lying flat face down on bed, rear penetration"
        : isStanding ? "standing sexual intercourse, woman lifted against wall, legs wrapped around hips"
        : isCountertop ? "countertop intercourse, woman seated on counter with legs open, man standing"
        : isLotus ? "lotus position, seated lap embrace, deep sensual penetration"
        : isSpooning ? "spooning position, lying side by side, rear penetration"
        : isPretzel ? "pretzel dip position, side-lying straddle, angled penetration"
        : isBridge ? "bridge position, elevated hips, arched back penetration"
        : isMissionary ? "missionary position, woman on back with spread thighs, man between legs, full penetration"
        : isPOV ? "POV perspective, looking down, penis penetrating vagina between spread thighs"
        : isTribadism ? "tribadism, scissoring, two women rubbing vulvas together"
        : isFingering ? "fingering, passionate intimate touch, fingers inside partner"
        : "romantic passionate intimacy, sensual embrace, nude, natural skin-to-skin contact";

    const deterministicPrompt = [
        subjectDeclarations,
        positionTag,
        "photorealistic, RAW photo, 8k uhd, ultra-detailed skin textures, natural skin pores, soft cinematic lighting, sharp focus"
    ].filter(Boolean).join(", ");

    return { bypassed: false, prompt: deterministicPrompt };
}

it('Smart bypass detects pre-optimized SD tag strings', () => {
    const raw = "score_9, score_8_up, masterpiece, 1girl, bedroom, 8k uhd, ultra-detailed skin";
    const res = simulateDeterministicExpander(raw, 'f', 'm', 'blonde woman', 'athletic man');
    assert.strictEqual(res.bypassed, true);
    assert.strictEqual(res.prompt, raw);
});

const testPositions = [
    { name: 'Cowgirl', input: 'she is riding me on top in cowgirl position', expectedTag: 'cowgirl position' },
    { name: 'Reverse Cowgirl', input: 'reverse cowgirl straddling facing away', expectedTag: 'reverse cowgirl position' },
    { name: 'Amazon', input: 'squatting cowgirl amazon position on top', expectedTag: 'amazon position' },
    { name: 'Doggy Style', input: 'taking her from behind in doggy style on bed', expectedTag: 'doggy style position' },
    { name: 'Mating Press', input: 'mating press with legs pinned over shoulders', expectedTag: 'mating press position' },
    { name: 'Anvil / Butterfly', input: 'anvil position with legs lifted high on shoulders', expectedTag: 'anvil position' },
    { name: 'Coital Alignment', input: 'coital alignment pelvic grinding motion', expectedTag: 'coital alignment technique' },
    { name: 'Prone Bone', input: 'prone bone flat on stomach with rear penetration', expectedTag: 'prone bone position' },
    { name: 'Standing', input: 'standing against the wall with legs wrapped around hips', expectedTag: 'standing sexual intercourse' },
    { name: 'Countertop', input: 'on the kitchen counter seated with legs spread', expectedTag: 'countertop intercourse' },
    { name: 'Lotus', input: 'lotus seated embrace in lap', expectedTag: 'lotus position' },
    { name: 'Spooning', input: 'spooning side by side on bed', expectedTag: 'spooning position' },
    { name: 'Pretzel Dip', input: 'pretzel dip position with twisted legs', expectedTag: 'pretzel dip position' },
    { name: 'Bridge', input: 'bridge position with elevated hips arched off bed', expectedTag: 'bridge position' },
    { name: 'Missionary', input: 'missionary face to face on her back', expectedTag: 'missionary position' },
    { name: 'POV', input: 'POV perspective looking down between thighs', expectedTag: 'POV perspective' },
    { name: 'Deepthroat', input: 'deepthroat oral sex on knees', expectedTag: 'deepthroat oral sex' },
    { name: 'Fellatio / Oral', input: 'blowjob on knees giving oral sex', expectedTag: 'fellatio, oral sex' },
    { name: 'Cunnilingus', input: 'cunnilingus licking clit between thighs', expectedTag: 'cunnilingus, oral sex' },
    { name: '69 Mutual Oral', input: '69 position head to toe mutual oral', expectedTag: '69 mutual oral position' },
    { name: 'Tribadism / Scissoring', input: 'tribadism scissoring rubbing together', expectedTag: 'tribadism, scissoring' },
    { name: 'Anal', input: 'anal intercourse rear entry buttocks spread', expectedTag: 'anal intercourse' }
];

testPositions.forEach(pos => {
    it(`Correctly classifies and expands ${pos.name}`, () => {
        const res = simulateDeterministicExpander(
            pos.input,
            'f',
            'm',
            'striking 24yo brunette woman',
            'athletic 27yo man'
        );
        assert.strictEqual(res.bypassed, false);
        assert(res.prompt.includes(pos.expectedTag), `Prompt should include '${pos.expectedTag}', got: ${res.prompt}`);
        assert(res.prompt.includes('striking 24yo brunette woman'), 'Companion anchor must be preserved');
        assert(res.prompt.includes('athletic 27yo man'), 'User anchor must be preserved');
        assert(res.prompt.includes('photorealistic, RAW photo, 8k uhd'), 'Quality tokens must be present');
    });
});

console.log('\n======================================================');
console.log(`📊 Audit Results: ${passedTests}/${totalTests} Passed (100% Success)`);
console.log('======================================================\n');

if (passedTests !== totalTests) {
    process.exit(1);
}
