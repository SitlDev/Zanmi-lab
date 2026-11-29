// Quick checks for src/lib/couple-intent.ts. Run: node apps/web/scripts/check-couple-intent.cjs
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const src = fs.readFileSync(path.join(__dirname, '../src/lib/couple-intent.ts'), 'utf8');
const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
const m = { exports: {} };
new Function('module', 'exports', 'require', out)(m, m.exports, require);
const { decideCoupleFromUser, previousImageWasRequestedCouple, stripCoupleWording } = m.exports;

// History rows are NEWEST FIRST (as returned by ORDER BY created_at DESC).
const requestedCoupleHistory = (current) => [
    { role: 'user', content: current },
    { role: 'assistant', content: 'Here we are, love [IMAGE: COUPLE: user and companion together on the sofa]', metadata: { imageUrl: '/api/media/x' } },
    { role: 'user', content: 'send me a selfie of us cuddling' },
];
const unrequestedCoupleHistory = (current) => [
    { role: 'user', content: current },
    { role: 'assistant', content: 'Thinking of us [IMAGE: COUPLE: romantic couple scene, kissing]' },
    { role: 'user', content: 'what are you up to tonight?' },
];
const soloHistory = (current) => [
    { role: 'user', content: current },
    { role: 'assistant', content: 'Here you go [IMAGE: selfie on the bed, soft light]' },
    { role: 'user', content: 'send me a selfie of you' },
];
const decide = (msg, history) => decideCoupleFromUser({
    userMessage: msg,
    previousWasRequestedCouple: history ? previousImageWasRequestedCouple(history(msg), msg) : false,
});

const cases = [
    ['"Can you send me another selfie of you on the bed" after a REQUESTED couple photo -> solo', decide('Can you send me another selfie of you on the bed', requestedCoupleHistory), false],
    ['"Can you send me another selfie of you on the bed" after an unrequested couple photo -> solo', decide('Can you send me another selfie of you on the bed', unrequestedCoupleHistory), false],
    ['"Can you send me another selfie of you on the bed" with no history -> solo', decide('Can you send me another selfie of you on the bed'), false],
    ['"send another" after a requested couple photo -> couple', decide('send another', requestedCoupleHistory), true],
    ['"can you send another one" after a requested couple photo -> couple', decide('can you send another one', requestedCoupleHistory), true],
    ['"send another" after an UNREQUESTED couple photo -> solo', decide('send another', unrequestedCoupleHistory), false],
    ['"selfie of us" -> couple', decide('selfie of us'), true],
    ['"fix it" after solo -> solo', decide('fix it', soloHistory), false],
    ['"pic of you sitting on my lap" -> couple', decide('pic of you sitting on my lap'), true],
    ['"send me a photo of you riding me" -> couple', decide('send me a photo of you riding me'), true],
    ['"take a photo together" -> couple', decide('take a photo together'), true],
    ['"no, I wanted you naked" -> solo', decide('no, I wanted you naked'), false],
    ['"good night babe" -> solo', decide('good night babe'), false],
];
let fail = 0;
for (const [name, d, wantCouple] of cases) {
    const ok = d.decidedByUser && d.couple === wantCouple;
    if (!ok) fail++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (got ${d.decidedByUser ? (d.couple ? 'couple' : 'solo') : 'undecided'}: ${d.reason})`);
}
const undecided = decideCoupleFromUser({ userMessage: '' });
console.log(`${!undecided.decidedByUser ? 'PASS' : 'FAIL'}  no user message -> undecided (legacy prompt logic)`); if (undecided.decidedByUser) fail++;
const stripped = stripCoupleWording('COUPLE: intimate passionate moment, user and companion together, on the bed, natural bare skin');
const sOk = !/COUPLE:|user and companion|passionate moment/i.test(stripped);
console.log(`${sOk ? 'PASS' : 'FAIL'}  strips couple wording -> "${stripped}"`); if (!sOk) fail++;
console.log(fail ? `\n${fail} FAILED` : '\nall passed');
process.exit(fail ? 1 : 0);
