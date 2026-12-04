@echo off
cd /d "C:\Users\HP USER\Documents\vms-cyber-warfare"
node -e "const fs=require('fs');const content=fs.readFileSync('app/host/page.tsx','utf8');let count=0;for(let i=0;i<content.length;i++)if(content[i]==='`')count++;console.log('Total backticks:',count);if(count%%2!==0)console.log('ODD number of backticks!');"