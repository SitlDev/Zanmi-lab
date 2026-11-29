#!/bin/bash
# test_novita.sh - Test the Juggernaut XL model on NovitaAI from terminal

API_KEY="sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0"
MODEL="civitai_133005"
PROMPT="photorealistic portrait of a woman, soft lighting, 8k"

echo "[1/2] Submitting txt2img task to NovitaAI..."
SUBMIT_RESPONSE=$(curl -s -X POST "https://api.novita.ai/v3/async/txt2img" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"extra\": { \"response_image_type\": \"jpeg\", \"enterprise_safety\": false },
    \"request\": {
      \"model_name\": \"$MODEL\",
      \"prompt\": \"$PROMPT\",
      \"width\": 1024,
      \"height\": 1024,
      \"image_num\": 1,
      \"steps\": 30,
      \"sampler_name\": \"DPM++ 2M Karras\",
      \"guidance_scale\": 7.5,
      \"seed\": -1
    }
  }")

TASK_ID=$(echo $SUBMIT_RESPONSE | grep -o '"task_id":"[^"]*' | cut -d'"' -f4)

if [ -z "$TASK_ID" ]; then
  echo "FAILED: Task creation failed."
  echo "Response: $SUBMIT_RESPONSE"
  exit 1
fi

echo "Task Created: $TASK_ID. Polling for results..."

for i in {1..10}; do
  sleep 3
  RESULT=$(curl -s "https://api.novita.ai/v3/async/task-result?task_id=$TASK_ID" \
    -H "Authorization: Bearer $API_KEY")
  
  STATUS=$(echo $RESULT | grep -o '"status":"[^"]*' | cut -d'"' -f4)
  echo "Status: $STATUS"
  
  if [ "$STATUS" == "TASK_STATUS_SUCCEED" ]; then
    URL=$(echo $RESULT | grep -o '"image_url":"[^"]*' | cut -d'"' -f4)
    echo "SUCCESS: Image generated!"
    echo "URL: $URL"
    exit 0
  fi
  
  if [ "$STATUS" == "TASK_STATUS_FAILED" ]; then
    echo "FAILED: Generation failed."
    echo "Full Result: $RESULT"
    exit 1
  fi
done

echo "Timeout reached safely."
