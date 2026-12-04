$content = Get-Content 'C:/Users/HP USER/Documents/vms-cyber-warfare/app/host/page.tsx' -Raw

$oldText = @'
      const [visitRes, completedRes, pendingRes, waitingRes, onSiteRes] = await Promise.all([
        visitQuery,
        visitQuery.gte('created_at', weekStart).eq('status', 'checked_out'),
        visitQuery.eq('status', 'pending'),
        visitQuery.eq('status', 'checked_in'),
      ];
      
      setVisits(visitRes.data || [])
      
      const waiting = (waitingRes.data | []).filter(v => !v.check_out_time)
      setWaitingVisitors(waiting)
'@

$newText = @'
      const [visitRes, completedRes, pendingRes, waitingRes] = await Promise.all([
        visitQuery,
        visitQuery.gte('created_at', weekStart).eq('status', 'checked_out'),
        visitQuery.eq('status', 'pending'),
        visitQuery.eq('status', 'checked_in'),
      ];
      
      setVisits(visitRes.data || [])
      
      const onSiteVisits = (waitingRes.data | []).filter(v => !v.check_out_time)
      const waiting = (waitingRes.data | []).filter(v => !v.check_out_time)
      setWaitingVisitors(waiting)
'@

$content = Get-Content 'C:/Users/HP USER/Documents/vms-cyber-warfare/app/host/page.tsx' -Raw
$content = $content -replace [regex]::Escape($oldText), $newText

[System.IO.File]::WriteAllText('C:/Users/HP USER/Documents/vms-cyber-warfare/app/host/page.tsx', $content, [System.Text.Encoding]::UTF8)
Write-Host 'Fixed Promise.all destructuring'