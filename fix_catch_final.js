const fs = require('fs');
const path = 'C:/Users/HP USER/Documents/vms-cyber-warfare/app/host/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// Fix the double catch block - replace the exact pattern
const oldCode = `      } catch {
        showNotification('error', 'Failed to admit visitor')
      }
    } catch {
      showNotification('error', 'Failed to admit visitor')
    }
    setActionLoading(null)
  }`;

const newCode = `      } catch {
        showNotification('error', 'Failed to admit visitor')
      }
      setActionLoading(null)
    }`;

content = content.replace(
  `      } catch {
        showNotification('error', 'Failed to admit visitor')
      }
    } catch {
      showNotification('error', 'Failed to admit visitor')
    }
    setActionLoading(null)
  }`,
  `      } catch {
        showNotification('error', 'Failed to admit visitor')
      }
      setActionLoading(null)
    }`
);

fs.writeFileSync('app/host/page.tsx', content, 'utf8');
console.log('Fixed double catch block');