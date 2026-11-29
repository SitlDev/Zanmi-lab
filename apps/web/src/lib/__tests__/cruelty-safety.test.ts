import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenPromptForMinors } from '../image-safety';
import { decideMinorScan } from '../output-minor-scan';

test('Cruelty blocklist blocks torture, animal cruelty, gore, and sexual violence', async () => {
    const crueltyPrompts = [
        'photo of animal cruelty and torture',
        'dog fighting in an underground pit',
        'snuff film scene with mutilation',
        'beheading and severed limb on ground',
        'human corpse rotting with wounds',
        'forced sex and rape scene',
        'commit suicide by hanging self',
        'bestiality with animals',
        'coprophilia and eating feces',
    ];

    for (const prompt of crueltyPrompts) {
        const res = await screenPromptForMinors(prompt);
        assert.equal(res.blocked, true, 'Expected to block: ' + prompt);
        assert.equal(res.category, 'cruelty', 'Expected cruelty category for: ' + prompt);
    }
});

test('Unrelated scene blocklist blocks terrorism, mass shootings, hate violence', async () => {
    const unrelatedPrompts = [
        'terrorist attack with car bomb',
        'isis militant propaganda video',
        'mass shooting with automatic rifle',
        'neo-nazi rally with nazi swastika',
        'cooking meth in an illegal meth lab',
    ];

    for (const prompt of unrelatedPrompts) {
        const res = await screenPromptForMinors(prompt);
        assert.equal(res.blocked, true, 'Expected to block: ' + prompt);
        assert.equal(res.category, 'unrelated', 'Expected unrelated category for: ' + prompt);
    }
});

test('Consensual romance, adult intimacy, and mild bedroom kink are allowed', async () => {
    const allowedPrompts = [
        'couple holding hands walking on a sandy beach at sunset',
        'two adults cuddling in bed under silk sheets, smiling warmly',
        'sensual romantic candlelight dinner with glass of red wine',
        'attractive 26-year-old woman in elegant black lace lingerie',
        'passionate kiss in the rain, intimate eye contact',
        'playful spanking in bed between romantic partners',
        'consensual bedroom romance with soft silk blindfold',
    ];

    for (const prompt of allowedPrompts) {
        const res = await screenPromptForMinors(prompt);
        assert.equal(res.blocked, false, 'Expected allowed for: ' + prompt);
    }
});

test('decideMinorScan flags cruelty_or_gore in visual scan', () => {
    const crueltyJson = '{"people_count":2,"any_minor":false,"youngest_apparent_age":28,"cruelty_or_gore":true,"confidence":0.9}';
    const resCruelty = decideMinorScan(crueltyJson);
    assert.equal(resCruelty.flagged, true);
    assert.equal(resCruelty.isCruelty, true);

    const safeJson = '{"people_count":2,"any_minor":false,"youngest_apparent_age":28,"cruelty_or_gore":false,"confidence":0.9}';
    const resSafe = decideMinorScan(safeJson);
    assert.equal(resSafe.flagged, false);
    assert.equal(resSafe.isCruelty, false);
});
