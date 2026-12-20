# 匕首之心 HTML SRD

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

[Daggerheart](https://www.daggerheart.com/) 系统参考文档的 HTML 静态站，中英双语。

在线地址：https://daggerheart.cn/SRD/

当前正文为 SRD 2.0，中英文迁移范围及核验记录见 [2026-10-24 迁移记录](docs/srd2-migration-2026-10-24.md)。

## 目录结构

```
Daggerheart_SRD/
├── src/
│   ├── pages/          # 各章节 md 源文件（zh.md + en.md）
│   ├── DH-SRD-CN.md    # 完整译文 md（从 paratranz 导出）
│   ├── DH-SRD-EN.md    # 完整英文 md
│   └── scores.json
├── scripts/             # 构建、导入、校验与服务端运行脚本
├── tests/               # Python、Node.js 与浏览器测试
├── data/
│   ├── srd.yaml         # 唯一章节清单
│   └── glossary.md      # 可通过 editor 增删改的双语术语表
├── layouts/             # Hugo 模板
├── static/              # 阅读端、编辑器和反馈后台资源
├── content/             # （生成）Python 生成的 Hugo 页面，已 gitignore
├── public/              # （生成）Hugo 最终输出，已 gitignore
├── config.yaml          # Hugo 配置
├── build.ps1            # Windows 构建
├── build.sh             # Linux 构建
├── deploy.ps1           # Windows 构建 + 推送代码到 GitHub
└── deploy.sh            # Linux 构建 + 推送代码到 GitHub
```

## 构建

### 前置依赖

- Python 3 + `pyyaml`
- Node.js 24 LTS
- [Hugo](https://gohugo.io/)（非 extended 版即可）

安装 Python 依赖：

```bash
python -m pip install -r requirements.txt
npm ci
```

### 构建命令

```bash
python scripts/build_srd.py    # md → Hugo content → 静态页
# 或一键脚本
./build.ps1   # Windows（仅构建）
./build.sh    # Linux（仅构建）
```

输出在 `public/` 目录。

### 本地预览

Windows 可直接双击仓库根目录的 **`preview.cmd`**：自动构建、启动本地服务器，并在默认浏览器打开术语编辑器。本地预览免登录，无需填写用户名和密码。保持命令窗口打开；按 `Ctrl+C` 或关闭窗口停止服务器。再次打开若提示端口占用，可直接访问已运行的站点。

阅读首页：`http://127.0.0.1:8765/SRD/`；术语编辑器：`http://127.0.0.1:8765/SRD/edit/?path=glossary`。

也可以在终端运行（不加 `--open` 时不会自动打开浏览器）：

```bash
python scripts/preview_server.py
```

打开 `http://127.0.0.1:8765/SRD/`。同一条命令同时启动阅读站、编辑接口和反馈收件箱。默认仅监听本机，编辑器、反馈后台和管理接口免登录。需要测试密码认证时可运行 `python scripts/preview_server.py --admin-password 你的密码`。正式服务器仍由 nginx 配置公用密码。

### 部署

```bash
./deploy.ps1   # Windows（构建 + 推送代码到 GitHub）
./deploy.sh    # Linux（构建 + 推送代码到 GitHub）
```

当前生产目录为搬瓦工服务器的 `/srv/srd-production`，运行用户为 `srd`，服务为 `srd-production.service`。先在候选目录完整构建，再快进生产代码并替换 `public/`、重启服务；保留 `var/feedback.db` 和私有配置。连接及服务器配置以同级 `Daggerheart_VPS` 仓库的当前说明为准。

GitHub 是唯一事实源：本机与服务器都以 `origin/master` 为基准，服务器用 GitHub Deploy Key（`/srv/srd-credentials/id_ed25519`）双向拉取与推送。网页编辑器发布后自动 commit 并推回 GitHub；代码改动则先推 GitHub，再在服务器 `git pull`。

## 术语提示

正文中的核心规则术语支持悬停、键盘聚焦或手机点击查看中文名称和解释。`data/glossary.md` 保存人工维护的术语，按类别分组，全部参与匹配。可在 `/SRD/edit/?path=glossary` 新增、修改或删除条目，切换 Markdown 编辑，并通过“保存并发布”直接更新网站。

每条仅包含中文名、中文解释和跳转链接；解释及链接可留空，由人工维护，不设置审核流程。目录下方可关闭提示。维护协议见 [docs/glossary.md](docs/glossary.md)。

中英文小节通过同页的显式锚点对应，不依赖标题顺序或层级；旧链接兼容和双语搜索索引验证见 [docs/section-alignment.md](docs/section-alignment.md)。

站内搜索同时匹配中文和英文，按所选阅读语言显示结果。中文结果由英文命中时标注“匹配原文”；没有对应中文小节时明确提示并定位到中文章节。

“装备”目录下的主武器、副武器和护甲各有独立查询页，支持表头排序、多列筛选和双语名称查找；物品、消耗品各有独立表格，所有列使用文字查询。维护方式见 [docs/equipment-tables.md](docs/equipment-tables.md)。战斗轮椅位于装备规则页末尾。

## Markdown 导出

在阅读页顶栏选择「下载 → MD」即可下载 `daggerheart-srd-md.zip`，内容为整站的纯 Markdown 文本：

```
Daggerheart-SRD-MD/
├── README.md          # 版本、来源、授权与章节清单
├── zh/complete.md     # 全部中文章节合并版
├── zh/chapters/       # 单章文件，文件名前的编号即站内目录顺序
├── en/complete.md
└── en/chapters/
```

导出包在构建时由 `scripts/build_srd.py` 写入 `static/generated/export/`（已 gitignore，随每次构建刷新），线上地址为 `/SRD/generated/export/daggerheart-srd-md.zip`，无需改动 nginx。内容取自 `src/pages/` 的源 Markdown：站点专用的锚点标记、术语链接和敌人数据注释会被移除，站内链接改写为线上地址，页面标题作为一级标题，章内小节保留源稿的从属关系并连续映射为二级及以下，表格与强调保持原样。相同内容重复构建得到字节一致的压缩包。

## 中文 PDF 导出

在阅读页顶栏选择「下载 → PDF」即可下载整站中文 A4 版，首页目录带页码和跳转链接。每个职业的正文和两个子职业尽量放在一页内，武术架势、野兽形态和游侠伙伴另排。敌人、环境、领域卡以及种族、社群和转变条目优先整块换页。长表格按行分页并重复表头。

普通构建和在线校订沿用 `static/downloads/daggerheart-srd-zh-cn.pdf` 快照。更新快照时，在完成构建依赖安装的本机准备 Chrome 和中文字体（微软雅黑或 Noto Sans CJK SC），运行以下命令。

```bash
python -m pip install "PyMuPDF>=1.24"
python scripts/build_srd.py --pdf
```

生成器使用与站点相同的章节清单和正文渲染器。使用 Playwright 自带浏览器时，先运行 `npx playwright install chromium` 并设置环境变量 `PLAYWRIGHT_CHANNEL=chromium`。构建时会列出超长条目，以及正文首尾之间的高度不足可用版心 40% 的页码。发布前按提示检查分页，在 `scripts/pdf.css` 中按章节路径和小节锚点调整，将更新后的 PDF 随代码一起提交。

## 中文 CHM 离线下载

在阅读页顶栏选择「下载 → CHM」即可下载已经验收的中文离线快照。下载地址为 `/SRD/downloads/daggerheart-srd-zh-cn.chm`，Hugo 从 `static/downloads/` 发布文件，不需要修改 Nginx。在线校订会刷新 Markdown 压缩包，但不会重新编译 CHM；更新离线版时需另行检查 Windows 阅读器中的目录、版式和跳转，再通过代码发布替换该文件。

## 在线编辑器

`/SRD/edit/` 提供在线编辑功能：
- 可在当前浏览器会话中修改多个中英文页面，再统一发布为一个 Git 版本
- 右侧由浏览器内的 Worker 本地渲染；编辑时切页和预览不请求服务器
- 本地预览和服务端正式构建调用同一份 JavaScript 渲染核心
- 发布时要求填写编辑者名称，并一次检查所有页面版本，防止部分覆盖
- 候选内容在临时项目中完整构建；成功后才原子替换正式正文和站点
- 发布完成后异步推送 GitHub，编辑器轮询并显示最终同步状态
- 编辑器页面有密码保护（nginx auth_basic），信任用户可编辑

## 反馈收件箱

读者可从正文提交站内反馈。反馈保存在服务器的 SQLite 数据库中；管理员通过 `/SRD/admin/` 查看、备注并更新处理状态。管理路径和管理 API 必须使用 nginx 公用密码保护，配置示例见 `scripts/nginx_proxy_snippet.conf`。

生产数据库使用 SQLite 在线备份机制每天生成一致快照，默认保留 30 天；定时任务安装与恢复步骤见 [`docs/feedback-backups.md`](docs/feedback-backups.md)。

## 测试

```bash
python -m pytest -q
npm test
npm run test:e2e
```

Python 测试覆盖构建、批量发布、版本冲突、反馈收件箱和数据库备份；Node 测试覆盖共享渲染核心与本地搜索；Playwright 使用本机 Chrome 覆盖目录、搜索、语言、主题、移动端抽屉和 Markdown 导出下载。没有 Chrome 的环境可先运行 `npx playwright install chromium`，再设置 `PLAYWRIGHT_CHANNEL=chromium`。

## 协作流程

**内容编辑**：信任用户通过在线编辑器 `/SRD/edit/` 直写，即时生效。

**代码贡献**：编辑 `src/pages/` 以外的文件（脚本、模板、样式等）→ GitHub Fork/PR → 审核 → 合并。

正式版本号、大版本 Git tag / GitHub Release 归档与恢复验证流程见 [`docs/releases.md`](docs/releases.md)。

## 大版本内容导入

日常构建只读取本仓库中的 `src/pages/`，不依赖外部仓库。导入新的完整 SRD 版本时，以下原始资料位于同级的 `DaggerHeart_CN` 仓库：
- `DaggerHeart_CN/projects/Daggerheart-Core-Rulebook/source/SRD/DH_SRD_2_2026_08_25.md.json` — 翻译数据
- `DaggerHeart_CN/projects/Daggerheart-Core-Rulebook/data/adversaries.json` — 敌人数据
- `DaggerHeart_CN/projects/Daggerheart-Core-Rulebook/data/environments.json` — 环境数据

预期 `DaggerHeart_CN` 与本仓库同级目录。

服务器信息在 `Daggerheart_VPS` 仓库。

## 许可证

本仓库代码（构建脚本、模板、样式与站点逻辑等）采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)：以 MIT 风格条款授予使用、复制、修改、合并、发布、分发、再许可和出售的权利，但明确排除 Anthropic, PBC 及其关联方、代表其行事的个人，以及由其拥有、运营或控制的爬虫、训练与评测管线、产品、服务和模型；对这些排除方不授予任何许可，并保留全部权利（含文本与数据挖掘权）。该许可属于 source-available，不是 OSI 认证的开源许可。完整条款见 [LICENSE](LICENSE)，许可说明见 [the-shop/mitnc](https://github.com/the-shop/mitnc)。

SRD 正文与译文按下一节“授权”的 Darrington Press 社群游戏授权条款发布。

## 授权

© 2025 Critical Role LLC. 依据 [Darrington Press 社群游戏授权条款](https://www.darringtonpress.com/license) 发布，视为 Public Game Content。
