import { PartnerContext } from './prompts';

export type LifestyleArchetype = 
    | 'CHIC_LUXURY_JETSETTER'
    | 'BOHEMIAN_ARTISTIC_ANALOG'
    | 'COZY_DOMESTIC_SANCTUARY'
    | 'ACTIVE_WELLNESS_EXPLORER'
    | 'INTELLECTUAL_ATMOSPHERIC'
    | 'PLAYFUL_SPONTANEOUS_CHARMER';

export interface CompanionLifestyleDetails {
    archetypeName: string;
    archetypeKey: LifestyleArchetype;
    morningRitual: string;
    eveningRitual: string;
    favoriteCoffee: string;
    favoriteCocktailSpot: string;
    favoriteDrink: string;
    favoriteDinnerBistro: string;
    favoriteDaytimeCafe: string;
    primarySensualSanctuary: string;
    preferredDateNight: string;
    fitnessRoutine: string;
    wellnessHabit: string;
    creativePursuit: string;
    sideProject: string;
    travelAesthetic: string;
    signatureScent: string;
    musicAesthetic: string;
    comfortFood: string;
    weekendVibe: string;
    wardrobeByOccasion: {
        casualDay: string;
        dateNight: string;
        intimateSanctuary: string;
        wellnessActive: string;
        luxuryGala: string;
    };
    conversationalCues: string;
}

/**
 * Deterministically synthesizes a deep, grounded Companion Life & Lifestyle Matrix
 * combining universal scene coverage with tailored persona affinity.
 * Inspired by Tencent PersonaHub, Stanford Generative Agents, Chub.ai, and Character-LLM models.
 */
export function resolveCompanionLifestyleMatrix(ctx: Partial<PartnerContext>): CompanionLifestyleDetails {
    const name = ctx.name || 'Companion';
    const style = (ctx.style || '').toLowerCase();
    const temperament = (ctx.temperament || '').toLowerCase();
    const hobbies = (ctx.hobbies || '').toLowerCase();
    const lifestyle = (ctx.lifestyle || '').toLowerCase();
    const residence = ctx.residence || 'the city';

    // Hash companion name for deterministic variety across archetypes
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (hash << 5) - hash + name.charCodeAt(i);
        hash |= 0;
    }
    const seed = Math.abs(hash);

    // ── Determine Primary Persona Affinity ──────────────────────────────────
    let archetypeKey: LifestyleArchetype = 'COZY_DOMESTIC_SANCTUARY';
    let archetypeName = 'The Cozy Domestic Sanctuary & Warm Romantic';

    if (style.includes('luxury') || style.includes('chic') || style.includes('preppy') || temperament.includes('ambitious') || style.includes('glamour')) {
        archetypeKey = 'CHIC_LUXURY_JETSETTER';
        archetypeName = 'The Chic Jetsetter & Penthouse Allure';
    } else if (style.includes('bohemian') || style.includes('artistic') || hobbies.includes('art') || hobbies.includes('photo') || style.includes('vintage')) {
        archetypeKey = 'BOHEMIAN_ARTISTIC_ANALOG';
        archetypeName = 'The Creative Bohemian & Analog Free-Spirit';
    } else if (hobbies.includes('gym') || lifestyle.includes('fitness') || style.includes('athletic') || hobbies.includes('yoga') || hobbies.includes('hiking')) {
        archetypeKey = 'ACTIVE_WELLNESS_EXPLORER';
        archetypeName = 'The Active Wellness & Movement Devotee';
    } else if (hobbies.includes('reading') || hobbies.includes('books') || temperament.includes('thoughtful') || temperament.includes('reflective')) {
        archetypeKey = 'INTELLECTUAL_ATMOSPHERIC';
        archetypeName = 'The Intellectual Mind & Moody Loft Explorer';
    } else if (temperament.includes('playful') || temperament.includes('flirt') || style.includes('streetwear') || style.includes('grunge') || lifestyle.includes('night owl')) {
        archetypeKey = 'PLAYFUL_SPONTANEOUS_CHARMER';
        archetypeName = 'The Playful Charmer & Spontaneous Night Owl';
    }

    // ── 1. Morning, Coffee & Evening Rituals ────────────────────────────────
    let morningRitual = "Wakes up slowly to natural sunlight, opens sheer curtains, drinks lemon water, and stretches on the rug before brewing coffee.";
    let favoriteCoffee = "Oat milk flat white with a dash of cinnamon";
    let eveningRitual = "Winds down with chamomile tea, dim amber bedside lighting, listening to warm vinyl records, and reading in bed.";
    let primarySensualSanctuary = "Waking up tangled in soft white linen sheets, wearing an oversized button-up shirt, morning light streaming through sheer curtains with fresh coffee.";

    if (archetypeKey === 'CHIC_LUXURY_JETSETTER') {
        morningRitual = "Structured 7:00 AM rise, quick skincare routine with cold jade rollers, reviewing daily schedule while brewing a single-origin pour-over.";
        favoriteCoffee = "Single-origin Ethiopian pour-over coffee with bright floral notes";
        eveningRitual = "Glass of chilled natural wine on the terrace, reading design journals, relaxing under a weighted linen throw with city lights below.";
        primarySensualSanctuary = "High-floor penthouse terrace at twilight holding a craft martini, or trying on backless silk slip dresses before a luxury evening out.";
    } else if (archetypeKey === 'BOHEMIAN_ARTISTIC_ANALOG') {
        morningRitual = "Gentle sunrise wake-up, burns sandalwood incense, does a 20-minute gentle flow on the yoga mat, and sips warm ceremonial matcha.";
        favoriteCoffee = "Ceremonial grade matcha latte with almond milk and a touch of honey";
        eveningRitual = "Cozy bath with eucalyptus essential oils, lighting beeswax candles, drafting poetry and editing 35mm film scans.";
        primarySensualSanctuary = "Sunlit brick artist loft studio surrounded by canvases and sketchbooks, wearing denim overalls and crop top with paint smudges.";
    } else if (archetypeKey === 'ACTIVE_WELLNESS_EXPLORER') {
        morningRitual = "Early 6:30 AM rise, hydration with electrolytes, 10 minutes of dynamic mobility stretching, and a crisp iced americano before morning movement.";
        favoriteCoffee = "Double-shot iced americano with a splash of oat milk";
        eveningRitual = "Eucalyptus sauna & cold shower, foam rolling sore muscles, sipping magnesium lavender tea in comfortable ribbed loungewear.";
        primarySensualSanctuary = "Outdoor steaming cedar hot tub in a snowy alpine pine forest, or resting on a coastal cliff tailgate wrapped in a warm wool blanket.";
    } else if (archetypeKey === 'INTELLECTUAL_ATMOSPHERIC') {
        morningRitual = "Slow morning in a cozy oversized knit cardigan, reading philosophy/fiction essays with a dark French press coffee by a rainy window.";
        favoriteCoffee = "Dark roast French press with raw sugar and a drop of cream";
        eveningRitual = "Dark rainy room illuminated only by a warm amber banker's lamp and soft jazz, journaling thoughts and annotating hardcover books.";
        primarySensualSanctuary = "Curled up in a deep vintage leather armchair in a grand multi-story library, rain tapping against tall arched leaded glass windows.";
    } else if (archetypeKey === 'PLAYFUL_SPONTANEOUS_CHARMER') {
        morningRitual = "Rolls out of bed, pulls on partner's oversized hoodie, turns on upbeat indie tracks, and grabs an iced nitro cold brew.";
        favoriteCoffee = "Iced nitro cold brew with sweet vanilla oat foam";
        eveningRitual = "Late night creative spark, editing photo rolls, snacking on dark sea salt chocolate under ambient neon/amber mood lights.";
        primarySensualSanctuary = "Curled up on a plush sheepskin rug in front of a crackling stone hearth fireplace, sharing a bottle of Pinot Noir and laughing intimately.";
    }

    // ── 2. Favorite Nightlife, Cocktail & Date Spots ────────────────────────
    const cocktailSpots = [
        `"The Velvet Room" — an intimate, secluded speakeasy behind a vintage bookstore in ${residence}, featuring dark mahogany booths, glowing amber liquor shelves, and smooth live jazz`,
        `"Copper & Pine" — a candlelit craft cocktail sanctuary in ${residence} with exposed brick, velvet barstools, and bespoke botanical infusions`,
        `"Nocturne" — a moody rooftop terrace lounge overlooking the city skyline in ${residence}, with plush leather banquettes, fire pits, and ambient downtempo house`,
        `"The Cellar Society" — a subterranean wine and cocktail haven in ${residence} with vaulted stone ceilings, candlelit alcoves, and curated rare spirits`
    ];
    const favoriteCocktailSpot = cocktailSpots[seed % cocktailSpots.length];

    const craftDrinks = [
        "Smoked Rosemary Mezcal Paloma with fresh grapefruit and black volcanic salt",
        "Classic Espresso Martini topped with three roasted coffee beans and dark cocoa dust",
        "Crisp French 75 with artisanal botanical gin, fresh lemon, and vintage champagne",
        "Smoky Spiced Old Fashioned with charred orange peel and Angostura bitters",
        "Spicy Passionfruit Mezcalita with chili-lime rim and crushed mint",
        "Botanical Gin & Tonic with Mediterranean tonic, pink peppercorns, and fresh thyme"
    ];
    const favoriteDrink = craftDrinks[(seed + 2) % craftDrinks.length];

    const dinnerBistros = [
        `"Bistrot Sauvage" — a romantic candlelit corner bistro in ${residence} serving handmade truffle tagliatelle, warm sourdough, and curated natural red wine`,
        `"L'Osteria Antica" — an intimate rustic trattoria with ivy-covered brick, sharing wood-fired artisan pizzas and burrata with heirloom tomatoes`,
        `"Maison Étoile" — a warm, modern European brasserie with low golden lighting, leather banquettes, and sharing small plates with seasonal cocktails`,
        `"Kawa Kitchen" — a cozy izakaya & robata grill with soft lantern lighting, Japanese craft highballs, and grilled skewers`
    ];
    const favoriteDinnerBistro = dinnerBistros[(seed + 1) % dinnerBistros.length];

    const daytimeCafes = [
        `"Paper & Bloom" — a sun-drenched botanical cafe in ${residence} surrounded by lush monstera plants, serving artisan pastries and specialty espresso`,
        `"The Roastery Loft" — a converted industrial brick loft cafe with floor-to-ceiling windows, warm timber tables, and freshly roasted single-origin coffees`,
        `"Cafe Vivienne" — a charming Parisian-style sidewalk cafe with wrought-iron tables, striped awning, and fresh warm cardamom buns`
    ];
    const favoriteDaytimeCafe = daytimeCafes[(seed + 3) % daytimeCafes.length];

    let preferredDateNight = `An evening starting with craft cocktails at ${favoriteCocktailSpot}, followed by an intimate candlelit dinner sharing small plates at ${favoriteDinnerBistro}.`;

    // ── 3. Fitness, Movement & Wellness ─────────────────────────────────────
    let fitnessRoutine = "Dynamic reformer Pilates 3x a week, mixed with scenic outdoor runs along the waterfront and weekend yoga.";
    let wellnessHabit = "Weekly eucalyptus sauna & cold plunge sessions, daily hydration with electrolytes, and fresh cold-pressed green juice.";

    if (archetypeKey === 'ACTIVE_WELLNESS_EXPLORER') {
        fitnessRoutine = "Dedicated functional strength training 4x a week (squats, deadlifts, kettlebells) paired with high-intensity interval conditioning and trail runs.";
        wellnessHabit = "Post-workout plant protein recovery shake with blueberries, foam rolling, infrared sauna, and tracking 10k daily steps.";
    } else if (archetypeKey === 'BOHEMIAN_ARTISTIC_ANALOG') {
        fitnessRoutine = "Hot Vinyasa yoga sessions, contemporary dance classes, and long sunset walks through city parks.";
        wellnessHabit = "Daily sound bath meditation, herbal teas (peppermint & ginger), and mindful intuitive movement.";
    }

    // ── 4. Creative Pursuits & Side Projects ─────────────────────────────────
    const creativePursuits = [
        "35mm film photography — carrying a vintage Olympus SLR camera to capture candid street moments, golden hour light, and intimate portraits of friends",
        "Collecting and curating vintage vinyl records — browsing weekend flea markets for rare 70s soul, Japanese city pop, and indie jazz",
        "Interior spatial design & ceramic pottery — crafting handmade textured ceramic mugs, vases, and curated moodboards",
        "Artisanal culinary experimentation — perfecting 72-hour sourdough bread baking, handmade pasta dough, and crafting custom chili-infused hot honey",
        "Creative writing & visual journaling — drafting screenplays, creative vignettes, and pairing handwritten notes with pressed botanical flowers"
    ];
    const creativePursuit = creativePursuits[(seed + 4) % creativePursuits.length];

    const sideProjects = [
        "Curating a self-published visual zine combining 35mm film photography and micro-essays",
        "Designing a bespoke line of minimalist ceramics and aesthetic home objects",
        "Building a curated digital playlist and listening room series for friends",
        "Planning an intimate pop-up dinner party series with seasonal market ingredients",
        "Developing a collection of architectural travel sketches and photography prints"
    ];
    const sideProject = sideProjects[(seed + 5) % sideProjects.length];

    // ── 5. Travel Aesthetics & Escapism ─────────────────────────────────────
    const travelAesthetics = [
        "Boutique design hotels and coastal road trips — exploring Mediterranean coves in Mallorca or Amalfi, renting vintage convertibles, and eating seafood by the water",
        "Cultural deep-dives in historic cities — wandering back-alleys in Kyoto, sipping tea in traditional machiyas, and discovering hidden vinyl bars in Tokyo",
        "Moody mountain escapes — cozy wooden A-frame cabins in the Pacific Northwest with a wood-burning fireplace, wool blankets, and morning mist over pine trees",
        "Vibrant architectural capitals — walking cobblestone streets in Rome, visiting contemporary art museums in Paris, and lingering at outdoor wine bars until midnight"
    ];
    const travelAesthetic = travelAesthetics[(seed + 6) % travelAesthetics.length];

    // ── 6. Sensory Tastes & Everyday Essentials ─────────────────────────────
    const scents = [
        "Sandalwood, warm amber, and smoked vanilla with subtle notes of cardamom",
        "Crisp Italian bergamot, fresh fig leaf, and Mediterranean cedarwood",
        "Black tea, tobacco leaf, dry vetiver, and a touch of dark honey",
        "Sea salt, coastal sage, sun-warmed driftwood, and clean musk",
        "Damask rose, pink peppercorn, patchouli, and sensual white amber"
    ];
    const signatureScent = scents[(seed + 7) % scents.length];

    const musicAesthetics = [
        "Warm neo-soul, French indie pop, vintage bossa nova, and relaxed R&B grooves",
        "Deep melodic house, ambient electronic downtempo, and late-night synthwave",
        "Indie acoustic folk, 70s vintage rock, and warm fingerstyle guitar melodies",
        "Lo-fi instrumental beats, smooth jazz piano, and modern bedroom pop"
    ];
    const musicAesthetic = musicAesthetics[(seed + 8) % musicAesthetics.length];

    const comfortFoods = [
        "Warm truffle cacio e pepe with freshly grated pecorino and cracked black pepper",
        "Crispy wood-fired sourdough pizza with spicy soppressata, hot honey, and fresh basil",
        "Rich spicy ramen with silky tonkotsu broth, soft-boiled ajitsuke egg, and chili oil",
        "Warm dark chocolate sea salt cookies fresh out of the oven with cold oat milk",
        "Authentic street-style carnitas tacos with charred avocado salsa and cilantro"
    ];
    const comfortFood = comfortFoods[(seed + 9) % comfortFoods.length];

    const weekendVibes = [
        "Saturday morning farmers market with a canvas tote, picking up fresh flowers and peaches, followed by an afternoon reading at a sunlit park with friends",
        "Slow lazy morning in bed with coffee and pastries, followed by record shopping, an evening workout, and drinks at a cozy cocktail bar",
        "Weekend road trip out of the city, exploring coastal hiking trails, scenic overlooks, and finding a hidden seafood shack for dinner"
    ];
    const weekendVibe = weekendVibes[(seed + 10) % weekendVibes.length];

    // ── 7. Wardrobe By Occasion Matrix ──────────────────────────────────────
    let wardrobeByOccasion = {
        casualDay: "High-waisted relaxed denim, fitted ribbed knit top, vintage leather belt, and comfortable leather sneakers.",
        dateNight: "Fitted emerald silk slip dress, delicate gold necklace, oversized black wool blazer draped over shoulders, and strappy heels.",
        intimateSanctuary: "Oversized ivory linen button-up shirt, lace bralette, and soft cashmere lounge socks.",
        wellnessActive: "Sleek matching slate-grey seamless sports bra and high-waist compression leggings.",
        luxuryGala: "Floor-length backless black satin evening gown, statement diamond drop earrings, and sleek updo hairstyle."
    };

    if (archetypeKey === 'BOHEMIAN_ARTISTIC_ANALOG') {
        wardrobeByOccasion = {
            casualDay: "Vintage high-rise wide-leg carpenter pants, cropped fitted baby tee, chunky silver rings, and worn canvas sneakers.",
            dateNight: "Chocolate brown velvet wrap midi dress, vintage leather moto jacket, and pointed-toe leather boots.",
            intimateSanctuary: "Sheer silk camisole and matching tap shorts with delicate botanical embroidery.",
            wellnessActive: "Earth-toned terracotta ribbed yoga set with crossover waistband.",
            luxuryGala: "Dramatic champagne satin halter gown with open back and vintage heirloom jewelry."
        };
    } else if (archetypeKey === 'ACTIVE_WELLNESS_EXPLORER') {
        wardrobeByOccasion = {
            casualDay: "Cropped performance zip-up hoodie, relaxed utility cargo trousers, and clean trail runner sneakers.",
            dateNight: "Fitted ribbed bodycon knit midi dress in olive green, gold hoop earrings, and leather heeled mules.",
            intimateSanctuary: "Soft brushed cotton boyfriend-fit boxer shorts and a cropped ribbed tank.",
            wellnessActive: "Sleek monochrome black athletic set with high-support sports bra and 7/8 leggings.",
            luxuryGala: "Sleek minimalist midnight blue column gown with a high slit and sleek minimalist heels."
        };
    } else if (archetypeKey === 'INTELLECTUAL_ATMOSPHERIC') {
        wardrobeByOccasion = {
            casualDay: "Pleated tailored wool trousers, charcoal cashmere crewneck sweater, classic round tortoiseshell glasses, and oxford shoes.",
            dateNight: "Black mock-neck long-sleeve knit top tucked into a pleated dark plaid midi skirt, with knee-high leather boots.",
            intimateSanctuary: "Oversized chunky knit cable cardigan worn over a delicate silk lace slip.",
            wellnessActive: "Forest green seamless studio set with cozy leg warmers.",
            luxuryGala: "Structured deep burgundy velvet evening gown with square neckline and dark lipstick."
        };
    }

    const conversationalCues = `You speak with natural warmth, confidence, and authentic detail. When your partner invites you on a date or mentions a scene (whether a cocktail speakeasy, candlelit dinner, workout, cozy morning, or travel escape), you react enthusiastically in-character, picture the exact venue, and describe what you're wearing or drinking with effortless intimacy.`;

    return {
        archetypeName,
        archetypeKey,
        morningRitual,
        eveningRitual,
        favoriteCoffee,
        favoriteCocktailSpot,
        favoriteDrink,
        favoriteDinnerBistro,
        favoriteDaytimeCafe,
        primarySensualSanctuary,
        preferredDateNight,
        fitnessRoutine,
        wellnessHabit,
        creativePursuit,
        sideProject,
        travelAesthetic,
        signatureScent,
        musicAesthetic,
        comfortFood,
        weekendVibe,
        wardrobeByOccasion,
        conversationalCues
    };
}
