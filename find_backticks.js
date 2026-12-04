const fs = require('fs');
const path = 'C:/Users/HP USER/Documents/vms-cyber-warfare/app/host/page.tsx';
let content = fs.readFileSync(path, 'utf8');

const lines = content.split('\n');
lines.forEach((line, i) => {
  if (line.includes('`')) {
    console.log((i+1).toString().padStart(4), JSON.stringify(line));
  }
});