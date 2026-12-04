$content = Get-Content "app/host/page.tsx" -Raw
$content = $content -replace '(?s)\}\s+catch\s*\{\s*showNotification\(''error'',\s*''Failed to admit visitor''\);\s*\}\s*\}\s*catch\s*\{\s*showNotification\(''error'',\s*''Failed to admit visitor''\);\s*\}',
'      } catch {
        showNotification("error", "Failed to admit visitor")
      }
      setActionLoading(null)
    }'
$content | Set-Content -Path "app/host/page.tsx" -Encoding UTF8
Write-Host "Fixed double catch block"