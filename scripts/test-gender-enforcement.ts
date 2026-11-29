/**
 * Test script for ModelsLab gender enforcement logic
 * 
 * Run with: npx tsx scripts/test-gender-enforcement.ts
 * 
 * Tests:
 * 1. Solo female - correct prefix and negatives
 * 2. Solo male - correct prefix and negatives
 * 3. Male+female couple - both genders in prefix, no gender negatives
 * 4. Same-gender couple (2 women) - correct handling
 * 5. Same-gender couple (2 men) - correct handling
 */

interface TestCase {
    name: string;
    companionGender: 'f' | 'm' | 'nb';
    userGender: 'f' | 'm' | 'nb';
    userMessage: string;
    isJointImage: boolean;
    expectedPrefixContains: string[];
    expectedPrefixNotContains: string[];
    expectedNegativesContains: string[];
    expectedNegativesNotContains: string[];
}

function buildGenderEnforcement(
    companionGender: 'f' | 'm' | 'nb',
    userGender: 'f' | 'm' | 'nb',
    userMessage: string,
    isJointImage: boolean,
    cleanBasePrompt: string = ''
): { genderPrefix: string; genderNegatives: string; isCoupleRequest: boolean } {
    const couplePatterns = /\b(us|together|couple|me and you|you and me|with me|with you|two people|2 people|both of us|we|our|intercourse|sex with|fuck me|make love|holding each other|embrace|cuddling|cuddle with)\b/i;
    const isCoupleRequest = isJointImage || couplePatterns.test(userMessage) || couplePatterns.test(cleanBasePrompt);
    
    const userRequestsMale = /\b(show me a man|photo of a man|picture of a man|image of a man|a man\b|male model|handsome man|hot guy|sexy man)\b/i.test(userMessage);
    const userRequestsFemale = /\b(show me a woman|photo of a woman|picture of a woman|image of a woman|a woman\b|female model|beautiful woman|hot girl|sexy woman)\b/i.test(userMessage);
    
    let effectiveCompanionGender: 'f' | 'm' | 'nb' = companionGender;
    if (!isCoupleRequest) {
        if (userRequestsMale && !userRequestsFemale) {
            effectiveCompanionGender = 'm';
        } else if (userRequestsFemale && !userRequestsMale) {
            effectiveCompanionGender = 'f';
        }
    }
    
    const effectiveUserGender: 'f' | 'm' | 'nb' = userGender;
    
    let genderPrefix: string;
    let genderNegatives: string;
    
    if (isCoupleRequest) {
        const companionNoun = effectiveCompanionGender === 'm' ? 'man' : effectiveCompanionGender === 'nb' ? 'person' : 'woman';
        const userNoun = effectiveUserGender === 'm' ? 'man' : effectiveUserGender === 'nb' ? 'person' : 'woman';
        
        const isSameGender = effectiveCompanionGender === effectiveUserGender;
        
        if (isSameGender) {
            const pluralNoun = effectiveCompanionGender === 'm' ? 'men' : effectiveCompanionGender === 'nb' ? 'people' : 'women';
            genderPrefix = `(2 people:1.4), (2 ${pluralNoun}:1.3), couple, two distinct ${pluralNoun}, `;
        } else {
            genderPrefix = `(2 people:1.4), (1 ${companionNoun} and 1 ${userNoun}:1.3), couple, heterosexual couple, `;
        }
        
        genderNegatives = "solo, 1 person, single person, alone, 3 people, 4 people, extra people, crowd, group, ";
    } else {
        genderPrefix = effectiveCompanionGender === 'm'
            ? "(1 man:1.4), (male:1.3), masculine, solo, single person, "
            : effectiveCompanionGender === 'nb'
            ? "(1 person:1.3), androgynous, solo, single person, "
            : "(1 woman:1.4), (female:1.3), feminine, solo, single person, ";
        
        genderNegatives = effectiveCompanionGender === 'm'
            ? "woman, female, feminine, girl, breasts, feminine features, 2 people, couple, "
            : effectiveCompanionGender === 'nb'
            ? "2 people, couple, "
            : "man, male, masculine, boy, penis, masculine features, beard, stubble, 2 people, couple, ";
    }
    
    return { genderPrefix, genderNegatives, isCoupleRequest };
}

const testCases: TestCase[] = [
    // Solo female companion
    {
        name: "Solo female companion",
        companionGender: 'f',
        userGender: 'm',
        userMessage: "send me a sexy photo",
        isJointImage: false,
        expectedPrefixContains: ["1 woman", "female", "feminine", "solo"],
        expectedPrefixNotContains: ["2 people", "couple"],
        // For female solo: negatives should include male terms (opposite gender)
        expectedNegativesContains: ["male", "masculine", "penis", "beard"],
        expectedNegativesNotContains: ["woman", "female", "feminine"],
    },
    // Solo male companion
    {
        name: "Solo male companion",
        companionGender: 'm',
        userGender: 'f',
        userMessage: "show me a hot picture",
        isJointImage: false,
        expectedPrefixContains: ["1 man", "male", "masculine", "solo"],
        expectedPrefixNotContains: ["2 people", "couple", "woman"],
        // For male solo: negatives should include female terms (opposite gender)
        expectedNegativesContains: ["woman", "female", "feminine", "breasts"],
        expectedNegativesNotContains: ["masculine", "beard", "stubble"],
    },
    // Male+female couple (female companion, male user)
    {
        name: "Male+female couple (F companion, M user)",
        companionGender: 'f',
        userGender: 'm',
        userMessage: "let's take a photo together",
        isJointImage: false, // Should detect from "together"
        expectedPrefixContains: ["2 people", "1 woman and 1 man", "couple"],
        expectedPrefixNotContains: ["solo"],
        // For couples: NO gender-specific negatives (both genders present)
        expectedNegativesContains: ["solo", "1 person", "3 people"],
        expectedNegativesNotContains: ["woman", "female", "masculine", "beard"],
    },
    // Male+female couple (male companion, female user)
    {
        name: "Male+female couple (M companion, F user)",
        companionGender: 'm',
        userGender: 'f',
        userMessage: "us cuddling in bed",
        isJointImage: false, // Should detect from "us" and "cuddling"
        expectedPrefixContains: ["2 people", "1 man and 1 woman", "couple"],
        expectedPrefixNotContains: ["solo"],
        // For couples: NO gender-specific negatives
        expectedNegativesContains: ["solo", "1 person", "3 people"],
        expectedNegativesNotContains: ["woman", "female", "masculine", "beard"],
    },
    // Same-gender couple: 2 women
    {
        name: "Same-gender couple: 2 women",
        companionGender: 'f',
        userGender: 'f',
        userMessage: "me and you making love",
        isJointImage: false, // Should detect from "me and you" and "making love"
        expectedPrefixContains: ["2 people", "2 women", "couple"],
        expectedPrefixNotContains: ["solo", "heterosexual"],
        // For same-gender: NO gender-specific negatives
        expectedNegativesContains: ["solo", "1 person", "3 people"],
        expectedNegativesNotContains: ["woman", "female", "masculine", "beard"],
    },
    // Same-gender couple: 2 men
    {
        name: "Same-gender couple: 2 men",
        companionGender: 'm',
        userGender: 'm',
        userMessage: "both of us in the shower",
        isJointImage: false, // Should detect from "both of us"
        expectedPrefixContains: ["2 people", "2 men", "couple"],
        expectedPrefixNotContains: ["solo", "woman", "heterosexual"],
        // For same-gender: NO gender-specific negatives
        expectedNegativesContains: ["solo", "1 person", "3 people"],
        expectedNegativesNotContains: ["woman", "female", "masculine", "beard"],
    },
    // isJointImage=true should force couple mode
    {
        name: "isJointImage=true forces couple mode",
        companionGender: 'f',
        userGender: 'm',
        userMessage: "a photo", // No couple keywords
        isJointImage: true, // But isJointImage is true
        expectedPrefixContains: ["2 people", "couple"],
        expectedPrefixNotContains: ["solo"],
        expectedNegativesContains: ["solo", "1 person"],
        expectedNegativesNotContains: [],
    },
    // User override in solo: female companion but user asks for a man
    {
        name: "Solo with user override: show me a man",
        companionGender: 'f',
        userGender: 'm',
        userMessage: "show me a handsome man",
        isJointImage: false,
        // Should generate a MAN (user override)
        expectedPrefixContains: ["1 man", "male", "masculine", "solo"],
        expectedPrefixNotContains: ["woman", "female"],
        // Negatives should exclude female (opposite of requested gender)
        expectedNegativesContains: ["woman", "female", "breasts"],
        expectedNegativesNotContains: ["masculine", "beard"],
    },
];

function runTests() {
    console.log('=== Gender Enforcement Test Suite ===\n');

    let passed = 0;
    let failed = 0;
    const failures: { testCase: TestCase; issues: string[] }[] = [];

    for (const tc of testCases) {
        const result = buildGenderEnforcement(
            tc.companionGender,
            tc.userGender,
            tc.userMessage,
            tc.isJointImage
        );

        const issues: string[] = [];

        // Check prefix contains expected
        for (const expected of tc.expectedPrefixContains) {
            if (!result.genderPrefix.toLowerCase().includes(expected.toLowerCase())) {
                issues.push(`Prefix missing: "${expected}"`);
            }
        }

        // Check prefix does NOT contain
        for (const notExpected of tc.expectedPrefixNotContains) {
            if (result.genderPrefix.toLowerCase().includes(notExpected.toLowerCase())) {
                issues.push(`Prefix should NOT contain: "${notExpected}"`);
            }
        }

        // Check negatives contains expected
        for (const expected of tc.expectedNegativesContains) {
            if (!result.genderNegatives.toLowerCase().includes(expected.toLowerCase())) {
                issues.push(`Negatives missing: "${expected}"`);
            }
        }

        // Check negatives does NOT contain
        for (const notExpected of tc.expectedNegativesNotContains) {
            if (result.genderNegatives.toLowerCase().includes(notExpected.toLowerCase())) {
                issues.push(`Negatives should NOT contain: "${notExpected}"`);
            }
        }

        if (issues.length === 0) {
            passed++;
            console.log(`✅ PASS: ${tc.name}`);
            console.log(`   Couple: ${result.isCoupleRequest}`);
            console.log(`   Prefix: ${result.genderPrefix.slice(0, 60)}...`);
            console.log(`   Negatives: ${result.genderNegatives.slice(0, 60)}...\n`);
        } else {
            failed++;
            failures.push({ testCase: tc, issues });
            console.log(`❌ FAIL: ${tc.name}`);
            console.log(`   Couple: ${result.isCoupleRequest}`);
            console.log(`   Prefix: ${result.genderPrefix}`);
            console.log(`   Negatives: ${result.genderNegatives}`);
            console.log(`   Issues:`);
            for (const issue of issues) {
                console.log(`     - ${issue}`);
            }
            console.log('');
        }
    }

    console.log('=== Test Summary ===');
    console.log(`Total: ${testCases.length}, Passed: ${passed}, Failed: ${failed}`);

    if (failures.length > 0) {
        console.log('\n=== Failure Details ===');
        for (const f of failures) {
            console.log(`\n${f.testCase.name}:`);
            console.log(`  Message: "${f.testCase.userMessage}"`);
            console.log(`  Companion: ${f.testCase.companionGender}, User: ${f.testCase.userGender}`);
            console.log(`  Issues:`);
            for (const issue of f.issues) {
                console.log(`    - ${issue}`);
            }
        }
    }

    process.exit(failed > 0 ? 1 : 0);
}

runTests();
