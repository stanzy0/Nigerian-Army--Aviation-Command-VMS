const fs = require('fs');
const path = 'C:/Users/HP USER/Documents/vms-cyber-warfare/app/host/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// Fix the double catch block by replacing the exact pattern with a more flexible regex
content = content.replace(
  /(\s+}\s+catch\s*\{\s*showNotification\('error', 'Failed to admit visitor'\);\s*\}\s+}\s+catch\s*\{\s*showNotification\('error', 'Failed to admit visitor'\);\s*\})/g,
  '      } catch {\n        showNotification("error", "Failed to admit visitor")\n      }\n      setActionLoading(null)\n    }'
);

fs.writeFileSync('app/host/page.tsx', content, 'utf8');
console.log('Fixed double catch block');