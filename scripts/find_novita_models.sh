#!/bin/bash
# find_novita_models.sh - Find the correct Juggernaut model name from the API

API_KEY="sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0"

echo "Querying NovitaAI models for 'juggernaut'..."
curl -s -X GET "https://api.novita.ai/v3/models?filter.types=checkpoint" \
  -H "Authorization: Bearer $API_KEY" | grep -i "juggernaut" | python3 -m json.tool | head -n 50
