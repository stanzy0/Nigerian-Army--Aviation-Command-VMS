const fs = require('fs');
const path = 'C:\\Users\\HP USER\\Documents\\vms-cyber-warfare\\app\\host\\page.tsx';
let content = fs.readFileSync(path, 'utf8');

// Fix double catch block
content = content.replace(
  /(\s+}\s+catch\s*\{\s*showNotification\('error', 'Failed to admit visitor'\);\s*\}\s+}\s+catch\s*\{\s*showNotification\('error', 'Failed to admit visitor'\);\s*\}\s+setActionLoading\(null\)\s*\n\s*\})/,
  '      } catch {\n        showNotification("error", "Failed to admit visitor")\n      }\n      setActionLoading(null)\n    }'
);

fs.writeFileSync(path, content, 'utf8');
console.log('Fixed double catch block');