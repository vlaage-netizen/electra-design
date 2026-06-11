# Kill processes by PID
$pids = @(51856, 44436, 45028)
foreach ($pid in $pids) {
    Write-Host "Killing PID: $pid"
    Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
}
Write-Host "Checking port 8001..."
Get-NetTCPConnection -LocalPort 8001 -ErrorAction SilentlyContinue | Select-Object OwningProcess | Format-Table
Write-Host "Done"
