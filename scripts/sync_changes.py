#!/usr/bin/env python3
"""把 ParaTranz 与站点的修改记录汇总到 data/para-sync/changes.md。

脚本只收集、只呈现，不做任何判断和写入：判断与同步交给人工或定时巡查的 agent。
ParaTranz 侧取 /history（每条含 from/to 全文、时间、用户），站点侧取 git 对
src/pages 的提交，两侧按时间倒序排在一起，正文只保留逐行差异。
"""

from __future__ import annotations

import argparse
import difflib
import json
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import sync_para as sp

CHANGES_MD = sp.SYNC_DIR / "changes.md"
CHANGES_JSON = sp.SYNC_DIR / "changes.json"

DEFAULT_DAYS = 7
MAX_RECORDS = 120          # 超过就按时间截断，并在文件里写明
MAX_PAGES = 40             # 每页 50 条，最多翻 2000 条
MAX_DIFF_LINES = 60
MAX_DIFF_CHARS = 3000

HEADER = """<!-- 给定时巡查的 agent：读这个文件判断两侧该不该同步。

1. 每条记录标了来源：ParaTranz 是翻译平台上的词条修订，站点是 src/pages 的提交。
2. 判断用「谁改了」：只有一边改、另一边没动，就把改动同步过去；两边都改过同一处，
   先比对语义（可跑 python scripts/sync_para.py check 看当前差异）再定。
3. 写回方式：站点用编辑流程或 apply --to-site，ParaTranz 用 apply --to-para；
   裁决完跑 snapshot 重建基线，下次 check 就会干净。
4. 这个文件由脚本生成，不要手改；要补信息请改脚本或写进 judgement 日志。
5. 没有新记录说明这段时间两侧都没人动，不要凭它推断站点状态。
-->
"""


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def unified(old: str, new: str) -> str:
    """只保留逐行差异，超长时截断。"""
    lines = list(difflib.unified_diff(
        (old or "").splitlines(), (new or "").splitlines(), lineterm="", n=1))
    body = [line for line in lines if not line.startswith(("---", "+++", "@@"))]
    text = "\n".join(body[:MAX_DIFF_LINES])
    if len(body) > MAX_DIFF_LINES:
        text += f"\n…（另有 {len(body) - MAX_DIFF_LINES} 行差异未展示）"
    if len(text) > MAX_DIFF_CHARS:
        text = text[:MAX_DIFF_CHARS] + "\n…（已截断）"
    return text.strip()


def fetch_history(session, since: datetime) -> list[dict]:
    """从最新一页往回翻，直到记录早于 since。"""
    out: list[dict] = []
    for page in range(1, MAX_PAGES + 1):
        payload = session.get(f"{sp.API}/history?page={page}&pageSize=50", timeout=120).json()
        rows = payload.get("results") or []
        if not rows:
            break
        stop = False
        for row in rows:
            stamp = row.get("createdAt") or ""
            if stamp and datetime.fromisoformat(stamp.replace("Z", "+00:00")) < since:
                stop = True
                break
            out.append(row)
        if stop or page >= payload.get("pageCount", 1):
            break
    return out


def para_records(session, since: datetime) -> list[dict]:
    rows = fetch_history(session, since)
    if not rows:
        return []
    # tid → 词条 key，只为了报告里能看出改的是哪条
    translations = sp.fetch_para(session)
    id_to_key = {row["id"]: key for key, row in translations.items()}
    out = []
    for row in rows:
        if row.get("field") != "translation":
            continue
        diff = unified(row.get("from") or "", row.get("to") or "")
        if not diff:
            continue
        user = row.get("user")
        name = user.get("username") if isinstance(user, dict) else None
        out.append({
            "side": "para",
            "time": row.get("createdAt"),
            "key": id_to_key.get(row.get("tid"), f"id:{row.get('tid')}"),
            "operator": name or str(row.get("uid") or ""),
            "operation": row.get("operation") or "",
            "diff": diff,
        })
    return out


def git_records(since: datetime) -> list[dict]:
    fmt = "%H%x1f%aI%x1f%an%x1f%s"
    log = subprocess.run(
        ["git", "log", f"--since={since.isoformat()}", f"--format={fmt}", "--", "src/pages"],
        cwd=sp.REPO, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if log.returncode != 0:
        raise SystemExit(f"错误：读取 git 记录失败：{(log.stderr or log.stdout).strip()}")
    out = []
    for line in log.stdout.splitlines():
        if not line.strip():
            continue
        sha, stamp, author, subject = (line.split("\x1f") + ["", "", "", ""])[:4]
        shown = subprocess.run(
            ["git", "show", "--format=", "--unified=1", "--no-color", sha, "--", "src/pages"],
            cwd=sp.REPO, capture_output=True, text=True, encoding="utf-8", errors="replace")
        files = [l[6:].strip() for l in shown.stdout.splitlines() if l.startswith("+++ b/")]
        diff = "\n".join(l for l in shown.stdout.splitlines()
                         if l[:1] in "+-" and not l.startswith(("+++", "---")))
        if not diff:
            continue
        if len(diff.splitlines()) > MAX_DIFF_LINES:
            diff = "\n".join(diff.splitlines()[:MAX_DIFF_LINES]) + "\n…（已截断）"
        out.append({
            "side": "site",
            "time": stamp,
            "key": sha[:9],
            "operator": author,
            "operation": subject,
            "files": files,
            "diff": diff[:MAX_DIFF_CHARS],
        })
    return out


def render(records: list[dict], window_days: int, truncated: bool) -> str:
    records.sort(key=lambda r: r.get("time") or "", reverse=True)
    lines = [f"# ParaTranz ↔ SRD 修改记录 {now()}", "",
             f"- 时间窗口：最近 {window_days} 天",
             f"- 记录数：{len(records)} 条（ParaTranz {sum(1 for r in records if r['side']=='para')} / "
             f"站点 {sum(1 for r in records if r['side']=='site')}）"]
    if truncated:
        lines.append(f"- 已超过 {MAX_RECORDS} 条上限，只保留最近的部分")
    lines += ["", HEADER]
    if not records:
        lines += ["## 记录", "", "这段时间两侧都没有改动。"]
        return "\n".join(lines) + "\n"
    for rec in records:
        stamp = (rec.get("time") or "")[:19].replace("T", " ")
        side = "ParaTranz" if rec["side"] == "para" else "站点"
        title = f"### {stamp} UTC · {side} · {rec['key']}"
        meta = f"- 操作者：{rec.get('operator') or '未知'}；{rec.get('operation') or ''}".rstrip("；")
        lines += [title, meta]
        if rec.get("files"):
            lines.append(f"- 文件：{', '.join(rec['files'])}")
        lines += ["", "```diff", rec["diff"], "```", ""]
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="汇总两侧修改记录")
    parser.add_argument("--days", type=int, default=DEFAULT_DAYS)
    args = parser.parse_args()

    since = datetime.now(timezone.utc) - timedelta(days=args.days)
    session = sp.para_session()
    try:
        records = para_records(session, since) + git_records(since)
    except sp.requests.RequestException as exc:
        print(f"错误：接口请求失败 {exc}", file=sys.stderr)
        return 2

    truncated = len(records) > MAX_RECORDS
    if truncated:
        records = sorted(records, key=lambda r: r.get("time") or "", reverse=True)[:MAX_RECORDS]

    sp.SYNC_DIR.mkdir(parents=True, exist_ok=True)
    CHANGES_MD.write_text(render(records, args.days, truncated), encoding="utf-8")
    CHANGES_JSON.write_text(json.dumps({"generatedAt": now(), "windowDays": args.days,
                                        "records": records}, ensure_ascii=False, indent=1) + "\n",
                            encoding="utf-8")
    print(f"记录 {len(records)} 条（窗口 {args.days} 天）→ {CHANGES_MD.relative_to(sp.REPO)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
