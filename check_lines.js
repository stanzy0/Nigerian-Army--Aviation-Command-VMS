const fs = require('fs');
const path = 'app/host/page.tsx';
let content = fs.readFileSync(path, 'utf8');

const lines = content.split('\n');
for (let i = 142; i <= 160; i++) {
  console.log((i+1).toString().padStart(4), JSON.stringify(lines[i]));
}