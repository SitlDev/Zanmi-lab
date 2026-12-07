/**
 * Is the recent conversation explicit? Used to route text turns (explicit turns skip the
 * mainstream model and go to the uncensored chain) and to judge image prompts.
 *
 * Before Dec 2026 this scanned the last 8 messages, the companion's own replies included,
 * with everyday phrases in the lists ("take me", "in me", "so hard", "grind", "bound",
 * "master", "naughty", "throbbing"). "Believe in me", "take me to the beach", "work has been
 * so hard", "master's degree", "the daily grind" or "my head is throbbing" each flagged the
 * conversation as explicit for the next 8 turns and moved ordinary chat off the best model.
 *
 * Now:
 *  - the user's own messages are read with the full lists, minus those everyday phrases;
 *  - the companion's replies count only when they use unambiguous explicit wording.
 */
import { containsExplicitWording } from './explicit-intent';

const NUDITY_SIGNAL = /\b(lingerie|thong|panties|bra)\b/i;

const SUBTLE_EROTIC = /\b(suck me|ride me|inside me|make love|eat me out|cum inside|horny|wet and|aroused|turned on|make you moan|moan for me|touch yourself|touch me there|feel you inside|slide inside|slipping inside|deep inside|push inside|spread your legs|open for me|between your legs|between my legs|edge me|edging|come for me|make me come|make you come|so wet|gushing|drenched|spank|straddle|grinding on|lap dance)\b/i;

const KINK_BDSM = /\b(pin me|tie me up|handcuffs|blindfold|kinky|dirty talk|erotic roleplay|submissive|domme|mistress|slave|punish me)\b/i;

const PHOTO_BODY_COMBOS = /\b(send|show|take|give|share)\b.*\b(photo|pic|picture|selfie|snapshot|view)\b.*\b(body|chest|cleavage|legs|thighs|butt|ass|booty|hips|abs|skin|bed|sheets|shower|bath)\b/i;

const INTIMATE_CONTEXT = /\b(in|on|under)\b.*\b(bed|sheets|blanket|shower|bath|couch)\b.*\b(naked|undressed|touching|kissing|rubbing|caressing)\b/i;

function userTextIsExplicit(text: string): boolean {
    return containsExplicitWording(text)
        || NUDITY_SIGNAL.test(text)
        || SUBTLE_EROTIC.test(text)
        || KINK_BDSM.test(text)
        || PHOTO_BODY_COMBOS.test(text)
        || INTIMATE_CONTEXT.test(text);
}

export function isExplicitContent(messages: { role: string; content: string }[]): boolean {
    return messages.slice(-8).some(m => {
        const text = m.content || '';
        if (m.role === 'assistant') return containsExplicitWording(text.replace(/\[[^\]]*\]/g, ' '));
        return userTextIsExplicit(text);
    });
}
