const fs = require('fs');
const content = fs.readFileSync('app/host/page.tsx', 'utf8');
let inTemplate = false;
let startLine = 0;
const lines = content.split('\n');
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  for (let j = 0; j < line.length; j++) {
    if (line[j] === '`') {
      if (!inTemplate) {
        inTemplate = true;
        startLine = i + 1;
      } else {
        inTemplate = false;
      }
    }
  }
  if (inTemplate) {
    console.log('Unclosed template literal at end, started at line', startLine);
  } else {
    console.log('All template literals are closed');
  }
}