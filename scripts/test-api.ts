import dotenv from 'dotenv';
import path from 'path';
import fetch from 'node-fetch';

// Point to the specific location of the app environment
dotenv.config({ path: path.join(process.cwd(), 'apps/web/.env.local') });

/**
 * Zanmi: Deep API Diagnostic Script
 * Purpose: Test NovitaAI and Fal.ai connectivity directly from your local terminal.
 * Run with: npx ts-node scripts/test-api.ts
 */

const NOVITA_API_KEY = process.env.NOVITA_API_KEY;
const FAL_KEY = process.env.FAL_KEY;

async function testNovita() {
    console.log("--- TESTING NOVITA AI ---");
    if (!NOVITA_API_KEY) {
        console.error("❌ NOVITA_API_KEY not found in .env.local");
        return;
    }

    try {
        console.log("1. Checking NovitaAI Billing Endpoint...");
        const res = await fetch("https://api.novita.ai/openapi/v1/billing/balance/detail", {
            headers: { "Authorization": `Bearer ${NOVITA_API_KEY}` }
        });
        
        if (!res.ok) {
            const error = await res.text();
            throw new Error(`HTTP ${res.status}: ${error}`);
        }
        
        const data = await res.json() as any;
        console.log(`✅ NovitaAI Connected. Balance: $${(parseFloat(data.availableBalance || '0') / 10000).toFixed(4)}`);
        
        console.log("2. Testing Async Txt2Img submission...");
        const submitRes = await fetch("https://api.novita.ai/v3/async/txt2img", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${NOVITA_API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                extra: { response_image_type: "jpeg" },
                request: {
                    model_name: "epicphotogasm_xPlusPlus_135412.safetensors",
                    prompt: "hyper-realistic close-up portrait, detailed eyes, soft natural light, cinematic",
                    width: 768,
                    height: 1024,
                    image_num: 1,
                    steps: 20
                }
            })
        });
        
        const submitData = await submitRes.json() as any;
        if (submitData.task_id) {
            console.log(`✅ Txt2Img Task Created: ${submitData.task_id}`);
        } else {
            console.error(`❌ Task Submission Failed: ${JSON.stringify(submitData)}`);
        }
    } catch (e: any) {
        console.error(`❌ NovitaAI Fatal Error: ${e.message}`);
        console.error("💡 Hint: If it's a DNS error, check if api.novita.ai is reachable from your browser.");
    }
}

async function testFal() {
    console.log("\n--- TESTING FAL AI ---");
    if (!FAL_KEY) {
        console.error("❌ FAL_KEY not found in .env.local");
        return;
    }

    try {
        const res = await fetch("https://fal.run/fal-ai/flux/schnell", {
            method: "POST",
            headers: {
                "Authorization": `Key ${FAL_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                prompt: "hyper-realistic close-up portrait, detailed eyes, soft natural light, cinematic",
                image_size: "portrait_4_3"
            })
        });
        
        if (!res.ok) {
            const error = await res.text();
            throw new Error(`HTTP ${res.status}: ${error}`);
        }
        
        const data = await res.json() as any;
        if (data.images?.[0]?.url) {
            console.log(`✅ Fal.ai Connected. Test Image generated: ${data.images[0].url}`);
        } else {
            console.error(`❌ Fal.ai Response Missing URL: ${JSON.stringify(data)}`);
        }
    } catch (e: any) {
        console.error(`❌ Fal.ai Fatal Error: ${e.message}`);
    }
}

async function runTests() {
    await testNovita();
    await testFal();
}

runTests();
