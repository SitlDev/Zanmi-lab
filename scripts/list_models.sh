#!/bin/bash
# list_models.sh - List all available checkpoint models on this NovitaAI account

API_KEY="sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0"

echo "Fetching all available checkpoint models..."
curl -s "https://api.novita.ai/v3/model?types=checkpoint&limit=500" \
  -H "Authorization: Bearer $API_KEY" \
  -o /tmp/novita_models.json

echo "--- All Available Models ---"
python3 -c "
import json
with open('/tmp/novita_models.json') as f:
    raw = f.read()

if not raw.strip():
    print('Empty response - trying alternate endpoint...')
    exit(1)

data = json.loads(raw)
# Handle different response shapes
models = data.get('models', data.get('data', data.get('items', [])))
print(f'Total: {len(models)} models found')
print()
for m in sorted(models, key=lambda x: x.get('sd_name','') or x.get('name','')):
    name = m.get('sd_name', m.get('name',''))
    print(name)
"
