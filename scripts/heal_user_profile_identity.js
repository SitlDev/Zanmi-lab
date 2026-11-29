const fs = require('fs');
const path = require('path');
let envFile = path.resolve('./apps/web/.env.local');
if (!fs.existsSync(envFile)) envFile = path.resolve('./apps/web/.env');
require('dotenv').config({ path: envFile });
const postgres = require('postgres');
const sql = postgres(process.env.DATABASE_URL);

function flattenMeta(obj) {
    if (!obj || typeof obj !== 'object') return {};
    let result = {};
    if (Array.isArray(obj)) {
        for (const item of obj) {
            let parsed = item;
            if (typeof parsed === 'string') {
                try { parsed = JSON.parse(parsed); } catch {}
            }
            Object.assign(result, flattenMeta(parsed));
        }
        return result;
    }
    for (const [k, v] of Object.entries(obj)) {
        if (/^\d+$/.test(k)) {
            let parsed = v;
            if (typeof parsed === 'string') {
                try { parsed = JSON.parse(parsed); } catch {}
            }
            Object.assign(result, flattenMeta(parsed));
        } else {
            result[k] = v;
        }
    }
    return result;
}

async function heal() {
    console.log("=== Healing User Profile Identity ===");
    const userId = 'd0cbeda1-365e-4e07-ad4b-a175e374eac9';
    const userRows = await sql`SELECT id, name, gender, metadata FROM users WHERE id = ${userId} LIMIT 1`;
    if (userRows.length === 0) {
        console.error("User not found!");
        process.exit(1);
    }

    let rawMeta = userRows[0].metadata;
    if (typeof rawMeta === 'string') {
        try { rawMeta = JSON.parse(rawMeta); } catch {}
    }

    const flatMeta = flattenMeta(rawMeta);

    // Resolve traits from user_uploaded_images
    const uploaded = await sql`
        SELECT metadata FROM user_uploaded_images 
        WHERE user_id = ${userId}
        ORDER BY created_at DESC LIMIT 5
    `;
    let selfieTraits = {};
    for (const img of uploaded) {
        let uMeta = img.metadata;
        if (typeof uMeta === 'string') {
            try { uMeta = JSON.parse(uMeta); } catch {}
        }
        if (uMeta?.traits) {
            selfieTraits = uMeta.traits;
            break;
        }
    }

    const canonicalAvatar = flatMeta.canonical_user_avatar || 
        flatMeta.user_reference_avatar_url || 
        'https://zanmi.app/api/media/8af2f81e-51f4-4426-8dfb-45dfe0041594';

    const healedMetadata = {
        ...flatMeta,
        user_hair: 'completely bald',
        user_is_bald: true,
        user_facial_hair: 'short salt-and-pepper beard',
        user_has_mustache: false,
        user_skin_tone: selfieTraits.skin_tone || 'deep brown skin',
        user_ethnicity: selfieTraits.ethnicity || 'Black / African American',
        user_build: selfieTraits.build || 'average to muscular build',
        user_eyes: selfieTraits.eyes || 'dark brown eyes',
        user_age: selfieTraits.approximate_age || 45,
        canonical_user_avatar: canonicalAvatar,
        user_reference_avatar_url: canonicalAvatar,
        user_appearance: "smiling 40s Black man with completely bald head, deep brown skin, dark brown eyes, and a short salt-and-pepper beard, wearing a grey t-shirt."
    };

    // Clean out numeric index keys
    for (const k of Object.keys(healedMetadata)) {
        if (/^\d+$/.test(k)) {
            delete healedMetadata[k];
        }
    }

    await sql`
        UPDATE users 
        SET metadata = ${JSON.stringify(healedMetadata)}::jsonb,
            gender = 'Male'
        WHERE id = ${userId}
    `;

    console.log("✓ User metadata healed and flattened successfully!");
    console.log("Healed keys:", Object.keys(healedMetadata));
    console.log("Hair:", healedMetadata.user_hair);
    console.log("Is Bald:", healedMetadata.user_is_bald);
    console.log("Facial Hair:", healedMetadata.user_facial_hair);
    console.log("Skin Tone:", healedMetadata.user_skin_tone);
    console.log("Canonical Avatar:", healedMetadata.canonical_user_avatar);

    await sql.end();
}

heal().catch(e => {
    console.error("Healing failed:", e);
    process.exit(1);
});
