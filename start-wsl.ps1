# Launch Project Hail Mary via WSL (Conductor + Node both in Linux).
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$WslPath = (wsl wslpath -u $ProjectRoot).Trim()
wsl bash -lc "cd '$WslPath' && bash start-wsl.sh"
