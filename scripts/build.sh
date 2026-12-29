#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
rm -rf dist
mkdir -p dist/server dist/.openai
cp .openai/hosting.json dist/.openai/hosting.json
cp -r drizzle dist/drizzle
node --input-type=module - <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
const files = [['HTML','frontend/index.html'],['CSS','frontend/styles.css'],['JS','frontend/app.js']];
const contents = files.map(([name,path]) => 'const '+name+' = '+JSON.stringify(readFileSync(path,'utf8'))+';').join('\n');
writeFileSync('dist/server/index.js', contents+'\n'+readFileSync('backend/worker.js','utf8'));
JS
echo "Built dist"
