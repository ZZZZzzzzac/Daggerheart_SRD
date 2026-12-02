# 定时跑 ParaTranz ↔ 站点一致性检查；只有内容真变了才提交并推送。
# 只读 ParaTranz：不写站点正文、不写 ParaTranz。由 Windows 计划任务调用。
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
if ($code -eq 2) {
    # 接口偶发 5xx：等一分钟重试一次，免得一次抖动白等一个周期
    "$stamp 接口失败，60 秒后重试" | Out-File -Append -Encoding utf8 $log
    Start-Sleep -Seconds 60
    python scripts/sync_para.py check 2>&1 | Out-File -Append -Encoding utf8 $log
    $code = $LASTEXITCODE
}
"$stamp 退出码 $code" | Out-File -Append -Encoding utf8 $log
if ($code -eq 2) {
    "$stamp 检查失败，跳过提交" | Out-File -Append -Encoding utf8 $log
    exit 2
}

# 每次检查都会刷新时间戳；判断「有没有真变化」时把这些时间戳抹掉再比。
function Get-Normalized([string]$text) {
    if ($null -eq $text) { return '' }
    $text = $text -replace '("generatedAt":\s*")[^"]*(")', '$1$2'
    $text = $text -replace '(?m)^# ParaTranz ↔ SRD 站 同步检查 .*$', '# 同步检查'
    $text = $text -replace '(?m)^最近一次检查：.*$', '最近一次检查'
    return ($text -replace "`r`n", "`n")
}

$changed = @()
foreach ($name in @('baseline.json', 'conflicts.md', 'latest.json', 'latest.md')) {
    $path = "data/para-sync/$name"
    $head = git show "HEAD:$path" 2>$null | Out-String
    $work = Get-Content -Raw -Encoding utf8 $path
    if ((Get-Normalized $head) -ne (Get-Normalized $work)) { $changed += $name }
}

if ($changed.Count -eq 0) {
    # 只有时间戳在动：把文件退回提交状态，保持工作树干净
    git checkout -- data/para-sync 2>&1 | Out-File -Append -Encoding utf8 $log
    "$stamp 无变化，跳过提交" | Out-File -Append -Encoding utf8 $log
    exit $code
}

"$stamp 有变化：$($changed -join ', ')" | Out-File -Append -Encoding utf8 $log
git commit -q -m "sync: $(Get-Date -Format 'yyyy-MM-dd HH:mm') 状态检查" -- data/para-sync 2>&1 | Out-File -Append -Encoding utf8 $log
git push -q 2>&1 | Out-File -Append -Encoding utf8 $log
exit $code
