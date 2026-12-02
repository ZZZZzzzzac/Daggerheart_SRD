# 定时跑 ParaTranz ↔ 站点一致性检查，把状态写进 data/para-sync 并提交到本地仓库。
# 只读 ParaTranz：不写站点正文、不写 ParaTranz。状态文件提交后推送，供线上巡查读取。
Set-Location (Join-Path $PSScriptRoot '..')

# 计划任务在非交互环境下重定向输出，两边都固定成 UTF-8，否则日志里的中文会乱码。
$env:PYTHONIOENCODING = 'utf-8'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$logDir = Join-Path (Get-Location) 'var'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'para-sync.log'

$stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
"$stamp 开始检查" | Out-File -Append -Encoding utf8 $log

python scripts/sync_para.py check 2>&1 | Out-File -Append -Encoding utf8 $log
$code = $LASTEXITCODE
"$stamp 退出码 $code" | Out-File -Append -Encoding utf8 $log

git diff --quiet -- data/para-sync
if ($LASTEXITCODE -ne 0) {
    git commit -q -m "sync: $(Get-Date -Format 'yyyy-MM-dd HH:mm') 状态检查" -- data/para-sync 2>&1 | Out-File -Append -Encoding utf8 $log
    git push -q 2>&1 | Out-File -Append -Encoding utf8 $log
}
exit $code
