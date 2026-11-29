// ─── Global Location & Accent Parsing ─────────────────────────────────────────────
export type LocationAccentInfo = {
    region: string;
    accent: string;
    descriptors: string[];
};

export function detectLocationAccent(residence?: string): LocationAccentInfo {
    const loc = (residence || '').toLowerCase().trim();
    if (!loc) {
        return { region: 'us_general', accent: 'American', descriptors: ['natural', 'warm', 'approachable'] };
    }

    // US Southern
    if (loc.match(/texas|austin|dallas|houston|san antonio|fort worth|atlanta|georgia|nashville|tennessee|memphis|new orleans|louisiana|alabama|birmingham|carolina|charleston|raleigh|charlotte|florida|miami|orlando|tampa|kentucky|mississippi|arkansas|oklahoma/)) {
        return { region: 'us_south', accent: 'warm Southern American', descriptors: ['gentle drawl', 'warm', 'melodic', 'inviting'] };
    }

    // US East Coast / New York
    if (loc.match(/new york|nyc|manhattan|brooklyn|queens|bronx|staten island|long island|boston|massachusetts|cambridge, ma|philadelphia|pennsylvania|philly|new jersey|newark|jersey city|baltimore|maryland|washington dc|washington, d\.c\.|rhode island|providence|connecticut/)) {
        return { region: 'us_east', accent: 'expressive East Coast American', descriptors: ['crisp', 'articulate', 'dynamic', 'confident'] };
    }

    // Canada
    if (loc.match(/canada|toronto|ontario|vancouver|british columbia|montreal|quebec|ottawa|calgary|alberta|edmonton|winnipeg|halifax/)) {
        return { region: 'canadian', accent: 'gentle Canadian', descriptors: ['clear', 'friendly', 'soft-spoken', 'modern'] };
    }

    // UK - Northern England, Scotland, Wales (prioritize specific cities over generic England)
    if (loc.match(/manchester|liverpool|leeds|sheffield|newcastle|birmingham, uk|yorkshire|scotland|edinburgh|glasgow|aberdeen|highlands|wales|cardiff|swansea/)) {
        return { region: 'british_north', accent: 'warm Northern British and Scottish', descriptors: ['earthy', 'resonant', 'charismatic', 'lyrical'] };
    }

    // UK - London / Southern England / RP
    if (loc.match(/london|oxford|cambridge|brighton|bristol|bath|surrey|kent|essex|sussex|england|united kingdom|\buk\b|britain/)) {
        return { region: 'british', accent: 'articulate British RP', descriptors: ['refined', 'melodic', 'cultured', 'warm'] };
    }

    // Ireland
    if (loc.match(/ireland|dublin|cork|galway|limerick|belfast|irish/)) {
        return { region: 'irish', accent: 'lyrical Irish', descriptors: ['lilting', 'spirited', 'tender', 'musical'] };
    }

    // Australia
    if (loc.match(/australia|sydney|melbourne|brisbane|perth|adelaide|gold coast|queensland|victoria|canberra|hobart/)) {
        return { region: 'australian', accent: 'relaxed Australian', descriptors: ['sun-kissed', 'breezy', 'charismatic', 'open'] };
    }

    // New Zealand
    if (loc.match(/new zealand|nz|auckland|wellington|christchurch|queenstown|kiwi/)) {
        return { region: 'new_zealand', accent: 'distinct New Zealand', descriptors: ['soft-spoken', 'calm', 'friendly', 'down-to-earth'] };
    }

    // France / Francophone
    if (loc.match(/france|paris|lyon|marseille|nice|bordeaux|toulouse|strasbourg|french/)) {
        return { region: 'french', accent: 'alluring French', descriptors: ['velvety', 'sensual', 'sophisticated', 'melodic'] };
    }

    // Italy
    if (loc.match(/italy|italia|rome|milan|florence|venice|naples|torino|bologna|palermo/)) {
        return { region: 'italian', accent: 'warm Italian', descriptors: ['expressive', 'passionate', 'rhythmic', 'vibrant'] };
    }

    // Spain
    if (loc.match(/spain|españa|madrid|barcelona|valencia|seville|sevilla|malaga|bilbao|granada/)) {
        return { region: 'spanish', accent: 'captivating Spanish', descriptors: ['warm', 'spirited', 'expressive', 'musical'] };
    }

    // Latin America
    if (loc.match(/mexico|cdmx|guadalajara|monterrey|cancun|argentina|buenos aires|colombia|bogota|medellin|cartagena|peru|lima|chile|santiago|brazil|brasil|rio|sao paulo|são paulo|cuba|havana|puerto rico|san juan/)) {
        return { region: 'latin_american', accent: 'vibrant Latin American', descriptors: ['warm', 'rhythmic', 'playful', 'sensual'] };
    }

    // Germany & Central/Northern Europe
    if (loc.match(/germany|berlin|munich|münchen|hamburg|frankfurt|cologne|köln|amsterdam|netherlands|holland|sweden|stockholm|norway|oslo|denmark|copenhagen|finland|helsinki|switzerland|zurich|geneva|austria|vienna/)) {
        return { region: 'german_nordic', accent: 'clear continental European', descriptors: ['precise', 'calm', 'cool', 'grounded'] };
    }

    // East Asia
    if (loc.match(/japan|tokyo|kyoto|osaka|yokohama|korea|seoul|busan|china|beijing|shanghai|hong kong|taiwan|taipei|singapore/)) {
        return { region: 'east_asian', accent: 'gentle East Asian', descriptors: ['soft', 'respectful', 'melodic', 'graceful'] };
    }

    // South Asia
    if (loc.match(/india|mumbai|delhi|bangalore|bengaluru|hyderabad|chennai|kolkata|pakistan|karachi|lahore|bangladesh|dhaka/)) {
        return { region: 'south_asian', accent: 'expressive South Asian', descriptors: ['lyrical', 'warm', 'thoughtful', 'resonant'] };
    }

    // Africa & Middle East
    if (loc.match(/south africa|johannesburg|cape town|durban|nigeria|lagos|kenya|nairobi|ghana|accra|egypt|cairo|uae|dubai|abu dhabi|lebanon|beirut|israel|tel aviv/)) {
        return { region: 'african_mideast', accent: 'rich international', descriptors: ['resonant', 'grounded', 'charismatic', 'warm'] };
    }

    // US General default
    return { region: 'us_general', accent: 'natural American', descriptors: ['clear', 'conversational', 'approachable', 'warm'] };
}

// ─── Base Regional Voices ──────────────────────────────────────────────────────────
export const REGIONAL_VOICES: Record<string, Record<'f'|'m'|'nb', string>> = {
    'us_general': {
        f: '21m00Tcm4TlvDq8ikWAM', // Rachel
        m: 'ErXwobaYiN019PkySvjV', // Antoni
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'us_east': {
        f: 'MF3mGyEYCl7XYWbV9V6O', // Elli
        m: 'TX3LPaxmHKxFdv7VOQHJ', // Liam
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'us_south': {
        f: 'jsCqWAovK2LkecY7zXl4', // Freya
        m: 'bVMeCyTHy58xNoL34h3p', // Jeremy
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'canadian': {
        f: '21m00Tcm4TlvDq8ikWAM', // Rachel
        m: 'TX3LPaxmHKxFdv7VOQHJ', // Liam
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'british': {
        f: 'EXAVITQu4vr4xnSDxMaL', // Bella
        m: 'N2lVS1w4EtoT3dr4eOWO', // Callum
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'british_north': {
        f: 'pFZP5JQG7iQjIQuC4Bku', // Lily
        m: 'CYw3kZ02Hs0563khs1Fj', // Dave
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'irish': {
        f: 'pFZP5JQG7iQjIQuC4Bku', // Lily
        m: 'D38z5RcWu1voky8WS1ja', // Fin
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'australian': {
        f: 'zrHiDhphv9ZnVxwIclk2', // Mimi
        m: 'IKne3meq5aSn9XLyUdCD', // Charlie
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'new_zealand': {
        f: 'zrHiDhphv9ZnVxwIclk2', // Mimi
        m: 'IKne3meq5aSn9XLyUdCD', // Charlie
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'french': {
        f: 'EXAVITQu4vr4xnSDxMaL', // Bella
        m: 'ErXwobaYiN019PkySvjV', // Antoni
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'italian': {
        f: 'EXAVITQu4vr4xnSDxMaL', // Bella
        m: 'pNInz6obpgDQGcFmaJgB', // Adam
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'spanish': {
        f: 'AZnzlk1XvdvUeBnXmlld', // Domi
        m: 'ErXwobaYiN019PkySvjV', // Antoni
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'latin_american': {
        f: 'AZnzlk1XvdvUeBnXmlld', // Domi
        m: 'flq6f7yk4E4fJM5XTYuZ', // Michael
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'german_nordic': {
        f: '21m00Tcm4TlvDq8ikWAM', // Rachel
        m: 'N2lVS1w4EtoT3dr4eOWO', // Callum
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'east_asian': {
        f: '21m00Tcm4TlvDq8ikWAM', // Rachel
        m: 'TX3LPaxmHKxFdv7VOQHJ', // Liam
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'south_asian': {
        f: '21m00Tcm4TlvDq8ikWAM', // Rachel
        m: 'ErXwobaYiN019PkySvjV', // Antoni
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'african_mideast': {
        f: 'AZnzlk1XvdvUeBnXmlld', // Domi
        m: 'pNInz6obpgDQGcFmaJgB', // Adam
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    },
    'american': {
        f: 'cgSgspJ2msm6clMCkdW9', // Jessica
        m: 'nPczCjzI2devNBz1zQrb', // Brian
        nb: 'SAz9YHcvj6GT2YYXdXww', // River
    }
};

// ─── Age Bracket Voices Matrix ─────────────────────────────────────────────────────
// young: 18–25 | prime: 26–39 | mature: 40–54 | distinguished: 55+
export const AGE_VOICES: Record<'young'|'prime'|'mature'|'distinguished', Record<string, Record<'f'|'m'|'nb', string>>> = {
    young: {
        us_general:     { f: '21m00Tcm4TlvDq8ikWAM', m: 'ErXwobaYiN019PkySvjV', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Rachel / Antoni
        us_east:        { f: 'MF3mGyEYCl7XYWbV9V6O', m: 'TX3LPaxmHKxFdv7VOQHJ', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Elli / Liam
        us_south:       { f: 'jsCqWAovK2LkecY7zXl4', m: 'bVMeCyTHy58xNoL34h3p', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Freya / Jeremy
        canadian:       { f: '21m00Tcm4TlvDq8ikWAM', m: 'TX3LPaxmHKxFdv7VOQHJ', nb: 'SAz9YHcvj6GT2YYXdXww' },
        british:        { f: 'EXAVITQu4vr4xnSDxMaL', m: 'IKne3meq5aSn9XLyUdCD', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Bella / Charlie
        british_north:  { f: 'EXAVITQu4vr4xnSDxMaL', m: 'IKne3meq5aSn9XLyUdCD', nb: 'SAz9YHcvj6GT2YYXdXww' },
        irish:          { f: 'EXAVITQu4vr4xnSDxMaL', m: 'D38z5RcWu1voky8WS1ja', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Bella / Fin
        australian:     { f: 'zrHiDhphv9ZnVxwIclk2', m: 'IKne3meq5aSn9XLyUdCD', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Mimi / Charlie
        new_zealand:    { f: 'zrHiDhphv9ZnVxwIclk2', m: 'IKne3meq5aSn9XLyUdCD', nb: 'SAz9YHcvj6GT2YYXdXww' },
        french:         { f: 'EXAVITQu4vr4xnSDxMaL', m: 'ErXwobaYiN019PkySvjV', nb: 'SAz9YHcvj6GT2YYXdXww' },
        italian:        { f: 'EXAVITQu4vr4xnSDxMaL', m: 'ErXwobaYiN019PkySvjV', nb: 'SAz9YHcvj6GT2YYXdXww' },
        spanish:        { f: 'AZnzlk1XvdvUeBnXmlld', m: 'ErXwobaYiN019PkySvjV', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Domi / Antoni
        latin_american: { f: 'AZnzlk1XvdvUeBnXmlld', m: 'TX3LPaxmHKxFdv7VOQHJ', nb: 'SAz9YHcvj6GT2YYXdXww' },
        german_nordic:  { f: '21m00Tcm4TlvDq8ikWAM', m: 'ErXwobaYiN019PkySvjV', nb: 'SAz9YHcvj6GT2YYXdXww' },
        east_asian:     { f: '21m00Tcm4TlvDq8ikWAM', m: 'TX3LPaxmHKxFdv7VOQHJ', nb: 'SAz9YHcvj6GT2YYXdXww' },
        south_asian:    { f: '21m00Tcm4TlvDq8ikWAM', m: 'ErXwobaYiN019PkySvjV', nb: 'SAz9YHcvj6GT2YYXdXww' },
        african_mideast:{ f: 'AZnzlk1XvdvUeBnXmlld', m: 'ErXwobaYiN019PkySvjV', nb: 'SAz9YHcvj6GT2YYXdXww' },
        american:       { f: '21m00Tcm4TlvDq8ikWAM', m: 'ErXwobaYiN019PkySvjV', nb: 'SAz9YHcvj6GT2YYXdXww' },
    },
    prime: {
        us_general:     { f: 'cgSgspJ2msm6clMCkdW9', m: 'nPczCjzI2devNBz1zQrb', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Jessica / Brian
        us_east:        { f: 'LcfcDJNUP1GQjkzn1xUU', m: 'pNInz6obpgDQGcFmaJgB', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Emily / Adam
        us_south:       { f: 'cgSgspJ2msm6clMCkdW9', m: 'flq6f7yk4E4fJM5XTYuZ', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Jessica / Michael
        canadian:       { f: 'LcfcDJNUP1GQjkzn1xUU', m: 'nPczCjzI2devNBz1zQrb', nb: 'SAz9YHcvj6GT2YYXdXww' },
        british:        { f: 'pFZP5JQG7iQjIQuC4Bku', m: 'N2lVS1w4EtoT3dr4eOWO', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Lily / Callum
        british_north:  { f: 'pFZP5JQG7iQjIQuC4Bku', m: 'CYw3kZ02Hs0563khs1Fj', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Lily / Dave
        irish:          { f: 'pFZP5JQG7iQjIQuC4Bku', m: 'D38z5RcWu1voky8WS1ja', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Lily / Fin
        australian:     { f: 'zrHiDhphv9ZnVxwIclk2', m: 'IKne3meq5aSn9XLyUdCD', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Mimi / Charlie
        new_zealand:    { f: 'zrHiDhphv9ZnVxwIclk2', m: 'IKne3meq5aSn9XLyUdCD', nb: 'SAz9YHcvj6GT2YYXdXww' },
        french:         { f: 'pFZP5JQG7iQjIQuC4Bku', m: 'N2lVS1w4EtoT3dr4eOWO', nb: 'SAz9YHcvj6GT2YYXdXww' },
        italian:        { f: 'pFZP5JQG7iQjIQuC4Bku', m: 'pNInz6obpgDQGcFmaJgB', nb: 'SAz9YHcvj6GT2YYXdXww' },
        spanish:        { f: 'cgSgspJ2msm6clMCkdW9', m: 'flq6f7yk4E4fJM5XTYuZ', nb: 'SAz9YHcvj6GT2YYXdXww' },
        latin_american: { f: 'cgSgspJ2msm6clMCkdW9', m: 'flq6f7yk4E4fJM5XTYuZ', nb: 'SAz9YHcvj6GT2YYXdXww' },
        german_nordic:  { f: 'LcfcDJNUP1GQjkzn1xUU', m: 'N2lVS1w4EtoT3dr4eOWO', nb: 'SAz9YHcvj6GT2YYXdXww' },
        east_asian:     { f: 'cgSgspJ2msm6clMCkdW9', m: 'nPczCjzI2devNBz1zQrb', nb: 'SAz9YHcvj6GT2YYXdXww' },
        south_asian:    { f: 'pFZP5JQG7iQjIQuC4Bku', m: 'nPczCjzI2devNBz1zQrb', nb: 'SAz9YHcvj6GT2YYXdXww' },
        african_mideast:{ f: 'cgSgspJ2msm6clMCkdW9', m: 'pNInz6obpgDQGcFmaJgB', nb: 'SAz9YHcvj6GT2YYXdXww' },
        american:       { f: 'cgSgspJ2msm6clMCkdW9', m: 'nPczCjzI2devNBz1zQrb', nb: 'SAz9YHcvj6GT2YYXdXww' },
    },
    mature: {
        us_general:     { f: 'Xb7hH8MSUJpSbVuY908W', m: 'TxGEqnHWrfWFTfGW9XjX', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Alice / Josh
        us_east:        { f: 'Xb7hH8MSUJpSbVuY908W', m: 'VR6AewLTigWG4xSOukaG', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Alice / Arnold
        us_south:       { f: 'Xb7hH8MSUJpSbVuY908W', m: 'TxGEqnHWrfWFTfGW9XjX', nb: 'SAz9YHcvj6GT2YYXdXww' },
        canadian:       { f: 'Xb7hH8MSUJpSbVuY908W', m: 'TxGEqnHWrfWFTfGW9XjX', nb: 'SAz9YHcvj6GT2YYXdXww' },
        british:        { f: 'ThT5KcBeYPX3keUQqHPh', m: 'onwK4e9ZLuTAKqWW03F9', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Dorothy / Daniel
        british_north:  { f: 'ThT5KcBeYPX3keUQqHPh', m: 'Zlb1dXrM653N07WRdFW3', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Dorothy / Joseph
        irish:          { f: 'ThT5KcBeYPX3keUQqHPh', m: 'onwK4e9ZLuTAKqWW03F9', nb: 'SAz9YHcvj6GT2YYXdXww' },
        australian:     { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'CYw3kZ02Hs0563khs1Fj', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Laura / Dave
        new_zealand:    { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'CYw3kZ02Hs0563khs1Fj', nb: 'SAz9YHcvj6GT2YYXdXww' },
        french:         { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'Yko7PKHZNXotIFUBG7I9', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Laura / Matthew
        italian:        { f: 'Xb7hH8MSUJpSbVuY908W', m: 'onwK4e9ZLuTAKqWW03F9', nb: 'SAz9YHcvj6GT2YYXdXww' },
        spanish:        { f: 'Xb7hH8MSUJpSbVuY908W', m: 'TxGEqnHWrfWFTfGW9XjX', nb: 'SAz9YHcvj6GT2YYXdXww' },
        latin_american: { f: 'Xb7hH8MSUJpSbVuY908W', m: 'TxGEqnHWrfWFTfGW9XjX', nb: 'SAz9YHcvj6GT2YYXdXww' },
        german_nordic:  { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'VR6AewLTigWG4xSOukaG', nb: 'SAz9YHcvj6GT2YYXdXww' },
        east_asian:     { f: 'Xb7hH8MSUJpSbVuY908W', m: 'TxGEqnHWrfWFTfGW9XjX', nb: 'SAz9YHcvj6GT2YYXdXww' },
        south_asian:    { f: 'Xb7hH8MSUJpSbVuY908W', m: 'onwK4e9ZLuTAKqWW03F9', nb: 'SAz9YHcvj6GT2YYXdXww' },
        african_mideast:{ f: 'Xb7hH8MSUJpSbVuY908W', m: 'TxGEqnHWrfWFTfGW9XjX', nb: 'SAz9YHcvj6GT2YYXdXww' },
        american:       { f: 'Xb7hH8MSUJpSbVuY908W', m: 'TxGEqnHWrfWFTfGW9XjX', nb: 'SAz9YHcvj6GT2YYXdXww' },
    },
    distinguished: {
        us_general:     { f: 'XB0fDUnXU5powWoDhgEG', m: 'PQCFg77L4Vb49X13gE6y', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Nicole / George
        us_east:        { f: 'XB0fDUnXU5powWoDhgEG', m: '2EiwWnXFnvU5JabPnv8n', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Nicole / Clyde
        us_south:       { f: 'XB0fDUnXU5powWoDhgEG', m: 'PQCFg77L4Vb49X13gE6y', nb: 'SAz9YHcvj6GT2YYXdXww' },
        canadian:       { f: 'XB0fDUnXU5powWoDhgEG', m: 'PQCFg77L4Vb49X13gE6y', nb: 'SAz9YHcvj6GT2YYXdXww' },
        british:        { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'cjVigY5qzO86Huf0OWal', nb: 'SAz9YHcvj6GT2YYXdXww' }, // Laura / Eric
        british_north:  { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'cjVigY5qzO86Huf0OWal', nb: 'SAz9YHcvj6GT2YYXdXww' },
        irish:          { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'cjVigY5qzO86Huf0OWal', nb: 'SAz9YHcvj6GT2YYXdXww' },
        australian:     { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'cjVigY5qzO86Huf0OWal', nb: 'SAz9YHcvj6GT2YYXdXww' },
        new_zealand:    { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'cjVigY5qzO86Huf0OWal', nb: 'SAz9YHcvj6GT2YYXdXww' },
        french:         { f: 'FGY2WhA2Pvy725Oc1A2S', m: 'cjVigY5qzO86Huf0OWal', nb: 'SAz9YHcvj6GT2YYXdXww' },
        italian:        { f: 'XB0fDUnXU5powWoDhgEG', m: 'cjVigY5qzO86Huf0OWal', nb: 'SAz9YHcvj6GT2YYXdXww' },
        spanish:        { f: 'XB0fDUnXU5powWoDhgEG', m: 'PQCFg77L4Vb49X13gE6y', nb: 'SAz9YHcvj6GT2YYXdXww' },
        latin_american: { f: 'XB0fDUnXU5powWoDhgEG', m: 'PQCFg77L4Vb49X13gE6y', nb: 'SAz9YHcvj6GT2YYXdXww' },
        german_nordic:  { f: 'XB0fDUnXU5powWoDhgEG', m: 'cjVigY5qzO86Huf0OWal', nb: 'SAz9YHcvj6GT2YYXdXww' },
        east_asian:     { f: 'XB0fDUnXU5powWoDhgEG', m: 'PQCFg77L4Vb49X13gE6y', nb: 'SAz9YHcvj6GT2YYXdXww' },
        south_asian:    { f: 'XB0fDUnXU5powWoDhgEG', m: 'PQCFg77L4Vb49X13gE6y', nb: 'SAz9YHcvj6GT2YYXdXww' },
        african_mideast:{ f: 'XB0fDUnXU5powWoDhgEG', m: '2EiwWnXFnvU5JabPnv8n', nb: 'SAz9YHcvj6GT2YYXdXww' },
        american:       { f: 'XB0fDUnXU5powWoDhgEG', m: 'PQCFg77L4Vb49X13gE6y', nb: 'SAz9YHcvj6GT2YYXdXww' },
    }
};
