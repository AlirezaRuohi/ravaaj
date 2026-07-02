# Frees TCP port 3005 from Hyper-V/Docker's dynamic reserved range so the dev
# server can bind to it. Run elevated. Logs to free-port-3005.log next to it.
$log = Join-Path $PSScriptRoot 'free-port-3005.log'
"=== $(Get-Date -Format o) ===" | Out-File $log -Encoding utf8
try {
  "stopping winnat..." | Out-File $log -Append -Encoding utf8
  (net stop winnat 2>&1) | Out-File $log -Append -Encoding utf8
  "adding persistent exclusion for 3005..." | Out-File $log -Append -Encoding utf8
  (netsh int ipv4 add excludedportrange protocol=tcp startport=3005 numberofports=1 store=persistent 2>&1) | Out-File $log -Append -Encoding utf8
  "starting winnat..." | Out-File $log -Append -Encoding utf8
  (net start winnat 2>&1) | Out-File $log -Append -Encoding utf8
  "DONE" | Out-File $log -Append -Encoding utf8
} catch {
  "ERROR: $_" | Out-File $log -Append -Encoding utf8
}
