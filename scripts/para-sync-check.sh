#!/bin/bash
# 定时跑 ParaTranz ↔ 站点一致性检查；只有内容真变了才提交并推送。
# 只读 ParaTranz：不写站点正文、不写 ParaTranz。由 srd-para-sync.timer 调用。

set -u
cd "$(dirname "$0")/.." || exit 1

export PYTHONIOENCODING=utf-8
python_bin=${PARA_SYNC_PYTHON:-python3}

log_dir=var
mkdir -p "$log_dir"
log="$log_dir/para-sync.log"
stamp=$(date '+%F %T')

echo "$stamp 开始检查" >> "$log"
"$python_bin" scripts/sync_para.py check >> "$log" 2>&1
code=$?

if [ "$code" -eq 2 ]; then
    # 接口偶发 5xx：等一分钟重试一次，免得一次抖动白等一个周期
    echo "$stamp 接口失败，60 秒后重试" >> "$log"
    sleep 60
    "$python_bin" scripts/sync_para.py check >> "$log" 2>&1
    code=$?
fi
echo "$stamp 退出码 $code" >> "$log"

if [ "$code" -eq 2 ]; then
    echo "$stamp 检查失败，跳过提交" >> "$log"
    exit 2
fi

# 每次检查都会刷新时间戳；判断「有没有真变化」时把这些时间戳抹掉再比。
normalize() {
    sed -E -e 's/("generatedAt": *")[^"]*"/\1"/' \
        -e 's/^# ParaTranz ↔ SRD 站 同步检查 .*$/# 同步检查/' \
        -e 's/^最近一次检查：.*$/最近一次检查/' "$1"
}

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

changed=""
for name in baseline.json conflicts.md latest.json latest.md; do
    path="data/para-sync/$name"
    git show "HEAD:$path" > "$tmp/head" 2>/dev/null || : > "$tmp/head"
    normalize "$tmp/head" > "$tmp/head.norm"
    normalize "$path" > "$tmp/work.norm"
    if ! cmp -s "$tmp/head.norm" "$tmp/work.norm"; then
        changed="$changed $name"
    fi
done

if [ -z "$changed" ]; then
    # 只有时间戳在动：把文件退回提交状态，保持工作树干净
    git checkout -- data/para-sync >> "$log" 2>&1
    echo "$stamp 无变化，跳过提交" >> "$log"
    exit "$code"
fi

echo "$stamp 有变化：$changed" >> "$log"
git commit -q -m "sync: $(date '+%F %H:%M') 状态检查" -- data/para-sync >> "$log" 2>&1
git push -q >> "$log" 2>&1
exit "$code"
