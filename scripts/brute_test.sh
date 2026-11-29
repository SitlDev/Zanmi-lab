#!/bin/bash
# brute_test.sh - Try common Juggernaut XL names on NovitaAI

API_KEY="sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0"
PROMPT="photorealistic portrait of a woman, soft lighting, 8k"

MODELS=(
  "juggernaut_reborn.safetensors"
  "juggernautXL_v9.safetensors"
  "JuggernautXL_v9_RunDiffusionPhoto_v2.safetensors"
  "juggernaut_xl.safetensors"
  "juggernautXL_v8Rundiffusion.safetensors"
  "realisticVisionV51_v51VAE_94301.safetensors"
)

for MODEL in "${MODELS[@]}"; do
  echo ""
  echo "--- Testing: $MODEL ---"
  RESPONSE=$(curl -s -X POST "https://api.novita.ai/v3/async/txt2img" \
    -H "Authorization: Bearer $API_KEY" \
    -H "Content-Type: application/json" \
    -d "{
      \"extra\": { \"enterprise_safety\": false },
      \"request\": {
        \"model_name\": \"$MODEL\",
        \"prompt\": \"$PROMPT\",
        \"negative_prompt\": \"cartoon, blurry\",
        \"width\": 1024,
        \"height\": 1024,
        \"image_num\": 1,
        \"steps\": 20,
        \"sampler_name\": \"DPM++ 2M Karras\",
        \"guidance_scale\": 7.5,
        \"seed\": -1
      }
    }")

  if echo "$RESPONSE" | grep -q "task_id"; then
    echo "SUCCESS with: $MODEL"
    echo "$RESPONSE"
    exit 0
  else
    echo "Failed: $RESPONSE"
  fi
done

echo ""
echo "All models failed. Fetching full NovitaAI model list (look for juggernaut)..."
curl -s "https://api.novita.ai/v3/model?types=checkpoint&limit=200" \
  -H "Authorization: Bearer $API_KEY" \
  -o /tmp/models.json

python3 -c "
import json
with open('/tmp/models.json') as f:
    data = json.load(f)
models = data.get('models', data.get('data', data.get('items', [])))
print(f'Total models: {len(models)}')
print('--- Juggernaut / SDXL matches ---')
for m in models:
    name = str(m.get('sd_name','')) + str(m.get('name',''))
    if any(k in name.lower() for k in ['juggernaut','xl','sdxl']):
        print(m.get('sd_name', m.get('name','')))
"
