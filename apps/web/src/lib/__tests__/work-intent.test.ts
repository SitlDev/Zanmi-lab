/** Run: npx tsx --test src/lib/__tests__/work-intent.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isShowWorkAsk, extractStatedWork, resolveWorkFocus, buildWorkFocusPrompt, showWorkDirective } from '../work-intent';
import { isPhotoRequest } from '../image-intent';

test('asks to see the companion\'s work are detected', () => {
    const yes = [
        "can you show me the work that you're working on?", "show me what you're working on", 'can I see your work?',
        'show me your work', "Can you show me what you've been working on", 'let me see your latest project',
        "i'd love to see what you made", 'send me your artwork', "how's the zine coming? show me", "can i see what you're painting",
    ];
    for (const m of yes) {
        assert.equal(isShowWorkAsk(m), true, m);
        assert.equal(isPhotoRequest(m), true, `photo turn: ${m}`);
    }
});

test('ordinary chat about work is not a show ask', () => {
    const no = [
        'show me yourself', 'what are you wearing', 'i worked so hard today', 'how was work?', 'my work is stressful',
        'show me how you feel', 'what are you up to?', "i'm working on my resume",
    ];
    for (const m of no) assert.equal(isShowWorkAsk(m), false, m);
});

test('the piece shown is the one the companion already talked about', () => {
    assert.equal(
        extractStatedWork(['I just finished a design project for a new eco-friendly community center. I\'m really proud of it.']),
        'a design project for a new eco-friendly community center',
    );
    assert.equal(
        extractStatedWork(["I'm working on a watercolor of the harbor at sunset"]),
        'a watercolor of the harbor at sunset',
    );
    // Newest message wins.
    assert.equal(
        extractStatedWork(['I was designing the new lobby for the community center.', 'I just finished a design project for a library.']),
        'the new lobby for the community center',
    );
    assert.equal(extractStatedWork(["i'm just finishing up some work in the office. how about you?"]), null);
});

test('falls back to the side project, shown as an object shot', () => {
    const f = resolveWorkFocus(['hey babe'], { sideProject: 'Curating a self-published visual zine combining 35mm film photography and micro-essays' });
    assert.ok(f);
    assert.equal(f!.mode, 'object');
    assert.equal(f!.head, 'zine');
    assert.match(buildWorkFocusPrompt(f!), /^OBJECT: \(a self-published visual zine/);
    assert.match(showWorkDirective(f), /not a photo of you/);
});
