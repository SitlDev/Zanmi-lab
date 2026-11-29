require('dotenv').config({ path: '.env.local' });

async function test() {
    const apiKey = process.env.NOVITA_API_KEY;
    console.log("Using API Key:", apiKey ? "Present" : "Missing");

    const fullPrompt = "photorealistic portrait of a beautiful woman, looking at camera";
    const negativePrompt = "cartoon, anime, 3d render, cg, paintings, sketches, illustration, drawing, (worst quality:2), (low quality:2), lowres, ((monochrome)), ((grayscale)), skin spots, acnes, skin blemishes, age spot, glans, extra fingers, fewer fingers, strange fingers, bad hand, bare toes, different hair color, different eye color, different skin tone, changed hairstyle, different person, inconsistent features, character inconsistency, morphed face, face swap, different identity, multiple people, bad anatomy, bad proportions, missing limbs, extra limbs, disjointed limbs, mutated hands, malformed limbs, poorly drawn face, poorly drawn hands, weird eyes, artifacts, artifacts on skin, unnatural, cropped, jpeg artifacts, glitch";

    const submitRes = await fetch("https://api.novita.ai/v3/async/txt2img", {
        method: "POST",
        headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            extra: { response_image_type: "jpeg", enterprise_safety: false },
            request: {
                model_name: "ponyDiffusionV6XL_v6StartWithThisOne.safetensors",
                prompt: "score_9, score_8_up, score_7_up, rating_safe, photorealistic, realistic skin texture, " + fullPrompt,
                negative_prompt: "score_6, score_5, score_4, source_furry, source_pony, " + negativePrompt,
                width: 832, height: 1024, image_num: 1, steps: 30, sampler_name: "Euler a", guidance_scale: 6.5, seed: -1
            }
        })
    });
    const data = await submitRes.json();
    console.log("Novita response:", data);
}

test();
