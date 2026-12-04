@echo off
cd /d "C:\Users\HP USER\Documents\vms-cyber-warfare"
node -e "const fs=require('fs');const lines=require('fs').readFileSync('app/host/page.tsx','utf8').split('\n');for(let i=0;i<lines.length;i++){if(lines[i].includes('`'))console.log((i+1).toString().padStart(4),JSON.stringify(lines[i]))}"