const fs = require('fs');
const path = 'C:/Users/HP USER/Documents/vms-cyber-warfare/app/host/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// Fix the double catch block by reading line by line and removing the duplicate
const lines = content.split('\n');
const newLines = [];
let i = 0;
while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '} catch {' && 
        i + 5 < lines.length &&
        lines[i + 1].trim() === "showNotification('error', 'Failed to admit visitor')" &&
        lines[i + 1].trim() === '}' &&
        lines[i + 1].trim() === '}' &&
        lines[i + 1].trim() === '} catch {' &&
        lines[i + 1].trim().includes('showNotification') &&
        lines[i + 2].trim() === '}' &&
        lines[i + 2].trim() === 'setActionLoading(null)') {
        // Skip the duplicate catch block
        newLines.push('      } catch {');
        newLines.push('        showNotification(\'error\', \'Failed to admit visitor\')');
        newLines.push('      }');
        newLines.push('      setActionLoading(null)');
        newLines.push('    }');
        i += 6; // Skip the duplicate catch block lines
        continue;
    }
    newLines.push(line);
    i++;
}
fs.writeFileSync('app/host/page.tsx', newLines.join('\n'), 'utf8');
console.log('Fixed double catch block');