require('dotenv').config({ path: '.env.local' });

async function test() {
    const apiKey = process.env.NOVITA_API_KEY;
    const fullPrompt = "photorealistic portrait of a beautiful woman, looking at camera, soft studio lighting, sharp focus, bokeh background, high fidelity, 8k, cinematic";
    const negativePrompt = "cartoon, anime, painting, 3d render, cgi, blurry, watermark, text, child, minor, underage, deformed, ugly, bad anatomy, bad proportions, missing limbs, extra limbs, disjointed limbs, mutated hands, extra fingers, malformed limbs, poorly drawn face, poorly drawn hands, weird eyes, artifacts, artifacts on skin, unnatural, cropped, low quality, worst quality, jpeg artifacts, glitch";

    console.log("Submitting task to Novita...");
    const submitRes = await fetch("https://api.novita.ai/v3/async/txt2img", {
        method: "POST",
        headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            extra: { response_image_type: "jpeg", enterprise_safety: false },
            request: {
                model_name: "epicphotogasm_xPlusPlus_135412.safetensors",
                prompt: fullPrompt,
                negative_prompt: negativePrompt,
                width: 768, height: 1024, image_num: 1, steps: 30, sampler_name: "DPM++ 2M Karras", guidance_scale: 7.5, seed: -1
            }
        })
    });
    
    const submitData = await submitRes.json();
    console.log("Submit Response:", submitData);
    
    if (!submitData.task_id) return;

    let success = false;
    for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const pollRes = await fetch(`https://api.novita.ai/v3/async/task-result?task_id=${submitData.task_id}`, {
            headers: { "Authorization": `Bearer ${apiKey}` }
        });
        const pollData = await pollRes.json();
        console.log("Poll Response status:", pollData.task?.status || pollData.status);
        
        const status = pollData.task?.status || pollData.status;
        if (status === "TASK_STATUS_SUCCEED" || status === "FINISHED" || status === "SUCCESS") {
            console.log("Image URL:", pollData.images?.[0]?.image_url || pollData.task?.results?.[0]?.image_url);
            success = true;
            break;
        } else if (status === "FAILED" || status === "TASK_STATUS_FAILED") {
            console.log("Failed:", pollData);
            break;
        }
    }
}

test();
