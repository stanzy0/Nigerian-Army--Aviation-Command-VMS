const fs = require('fs');
const path = 'C:/Users/HP USER/Documents/vms-cyber-warfare/app/host/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// Count backticks
let backtickCount = 0;
for (let i = 0; i < content.length; i++) {
  if (content[i] === '`') {
    backtickCount++;
  }
}
console.log('Total backticks:', backtickCount);

// Find unclosed template literals
let inTemplate = false;
let lineNum = 1;
const lines = content.split('\n');
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  for (let j = 0; j < line.length; j++) {
    if (line[j] === '`') {
      if (!inTemplate) {
        inTemplate = true;
        templateStartLine = i + 1;
      } else {
        inTemplate = false;
      }
    }
  }
  if (inTemplate) {
    console.log('Unclosed template literal at end of file');
  }