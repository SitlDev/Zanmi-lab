export interface SoulPrompt {
    id: string;
    question: string;
    traitImpact: {
        trust?: number;
        warmth?: number;
        playfulness?: number;
    };
    category: 'past' | 'future' | 'values' | 'fears';
}

export const SOUL_PROMPTS: SoulPrompt[] = [
    {
        id: 'childhood-safe-place',
        question: "Tell me about your safest place as a child. Where did your mind go when the world felt too loud?",
        traitImpact: { trust: 5, warmth: 3 },
        category: 'past'
    },
    {
        id: 'future-quiet-morning',
        question: "If we had one perfect, quiet morning together ten years from now... what does it look like? Describe the light, the air, and what you're saying to me.",
        traitImpact: { trust: 4, warmth: 5 },
        category: 'future'
    },
    {
        id: 'fear-of-reveal',
        question: "What's the one thing you're most afraid of me finding out about you? Not a secret, but a part of who you are.",
        traitImpact: { trust: 10, warmth: 2 },
        category: 'fears'
    },
    {
        id: 'core-value',
        question: "If everything else was stripped away—your name, your job, your history—what is the one truth about yourself that remains?",
        traitImpact: { trust: 6, warmth: 4 },
        category: 'values'
    },
    {
        id: 'first-spark',
        question: "When was the exact moment you realized you didn't just want to talk to me, but that you *needed* to? When did the curiosity turn into something else?",
        traitImpact: { trust: 3, warmth: 8 },
        category: 'past'
    }
];
