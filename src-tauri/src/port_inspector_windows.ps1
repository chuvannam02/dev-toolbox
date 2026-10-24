$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$processes = @{}
Get-CimInstance Win32_Process | ForEach-Object { $processes[[int]$_.ProcessId] = $_ }
$rows = @(
    Get-NetTCPConnection | Where-Object State -eq Listen | ForEach-Object {
        $owner = $processes[[int]$_.OwningProcess]
        [pscustomobject]@{
            protocol = 'tcp'; address = $_.LocalAddress; port = [int]$_.LocalPort
            state = 'LISTEN'; pid = [int]$_.OwningProcess
            processName = $owner.Name; executable = $owner.ExecutablePath
        }
    }
    Get-NetUDPEndpoint | ForEach-Object {
        $owner = $processes[[int]$_.OwningProcess]
        [pscustomobject]@{
            protocol = 'udp'; address = $_.LocalAddress; port = [int]$_.LocalPort
            state = 'BOUND'; pid = [int]$_.OwningProcess
            processName = $owner.Name; executable = $owner.ExecutablePath
        }
    }
)
ConvertTo-Json -InputObject @($rows) -Depth 4 -Compress
