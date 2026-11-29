#!/bin/bash
# test_epicphoto.sh - Test the best available model upgrade

API_KEY="sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0"
PROMPT="photorealistic portrait of a beautiful woman, soft studio lighting, bokeh, 8k, RAW photo"

MODELS=(
  "epicphotogasm_xPlusPlus_135412.safetensors"
  "epicrealism_naturalSinRC1VAE_106430.safetensors"
  "majicmixRealistic_v6_65516.safetensors"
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
        \"negative_prompt\": \"cartoon, anime, blurry, watermark, text, deformed\",
        \"width\": 768,
        \"height\": 1024,
        \"image_num\": 1,
        \"steps\": 30,
        \"sampler_name\": \"DPM++ 2M Karras\",
        \"guidance_scale\": 7.5,
        \"seed\": -1
      }
    }")

  if echo "$RESPONSE" | grep -q "task_id"; then
    TASK_ID=$(echo "$RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['task_id'])")
    echo "Task submitted! Polling for result (30s)..."

    for i in {1..10}; do
      sleep 3
      RESULT=$(curl -s "https://api.novita.ai/v3/async/task-result?task_id=$TASK_ID" \
        -H "Authorization: Bearer $API_KEY")
      STATUS=$(echo "$RESULT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('task',{}).get('status',''))" 2>/dev/null)
      echo "  Status: $STATUS"
      if [ "$STATUS" == "TASK_STATUS_SUCCEED" ]; then
        URL=$(echo "$RESULT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['images'][0]['image_url'])" 2>/dev/null)
        echo ""
        echo "SUCCESS with: $MODEL"
        echo "Image URL: $URL"
        exit 0
      fi
      if [ "$STATUS" == "TASK_STATUS_FAILED" ]; then
        echo "  Generation failed."
        break
      fi
    done
  else
    echo "Submission failed: $RESPONSE"
  fi
done
