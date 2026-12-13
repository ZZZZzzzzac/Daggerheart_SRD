# ParaTranz ↔ SRD 修改记录 2026-12-13T11:03:35Z

- 时间窗口：最近 7 天
- 记录数：3 条（ParaTranz 0 / 站点 3）

<!-- 给定时巡查的 agent：读这个文件判断两侧该不该同步。

1. 每条记录标了来源：ParaTranz 是翻译平台上的词条修订，站点是 src/pages 的提交。
2. 判断用「谁改了」：只有一边改、另一边没动，就把改动同步过去；两边都改过同一处，
   先比对语义（可跑 python scripts/sync_para.py check 看当前差异）再定。
3. 写回方式：站点用编辑流程或 apply --to-site，ParaTranz 用 apply --to-para；
   裁决完跑 snapshot 重建基线，下次 check 就会干净。
4. 这个文件由脚本生成，不要手改；要补信息请改脚本或写进 judgement 日志。
5. 没有新记录说明这段时间两侧都没人动，不要凭它推断站点状态。
-->

### 2026-12-11 10:45:38 UTC · 站点 · 0d46483f9
- 操作者：ZinGer_KyoN；feat: 汇总两侧修改记录到 changes.md；修站点 For For the Realm! 重复词
- 文件：src/pages/adversaries-and-environments/adversary-data/zh.md

```diff
-- *为了王国！For For the Realm! - 动作：* 标记 1 压力点，聚焦 1d4+1 个盟友。其在以这种方式被聚焦时进行的攻击造成一半伤害。
+- *为了王国！For the Realm! - 动作：* 标记 1 压力点，聚焦 1d4+1 个盟友。其在以这种方式被聚焦时进行的攻击造成一半伤害。
```

### 2026-12-11 10:24:45 UTC · 站点 · f330a3839
- 操作者：ZinGer_KyoN；fix: 表格按行首+列名逐格比对，同步装备表 2 处修订
- 文件：src/pages/core-mechanics/equipment/primary-weapons/zh.md, src/pages/core-mechanics/equipment/secondary-weapons/zh.md

```diff
-| 闪击之锤 Blitz Hammer | 力量 | 近战 | d10+7 物理 | 双手 | 加速 Accelerator：每场景一次，标记 1 压力点移动至远距离范围处后发动攻击；此次攻击获得+1加值，加在你的熟练值上。 |
+| 闪击之锤 Blitz Hammer | 力量 | 近战 | d10+7 物理 | 双手 | 加速 Accelerator：每场景一次，标记 1 压力点移动至远距离范围处后发动攻击；此次攻击的熟练值获得+1加值。 |
-| 莫比乌斯之球 Möbius Orb | 知识 | 近战 | d8+6 魔法 | 单手 | 递归 Recursive：当你的一枚伤害骰掷出最大值时，额外掷出一枚伤害骰，并将骰值加入本次伤害骰。此特性可反复触发。 |
+| 莫比乌斯之球 Möbius Orb | 知识 | 近战 | d8+6 魔法 | 单手 | 递归 Recursive：当你掷骰一枚伤害骰掷出最大值时，额外掷骰一枚伤害骰，并将骰值加入本次伤害骰。此特性可反复触发。 |
```

### 2026-12-10 16:01:20 UTC · 站点 · 5b666af40
- 操作者：ZinGer_KyoN；fix: 表格行参与同步配对，修复难度基准表漏字
- 文件：src/pages/running-a-game/zh.md

```diff
-| 15 | 赢得谨慎陌生人或说服进入贵族的派对。 | 在低端酒馆获得食宿或给一大群人留下深刻印象。 | 欺骗一位普通商人。 |
+| 15 | 赢得谨慎陌生人的信任或说服进入贵族的派对。 | 在低端酒馆获得食宿或给一大群人留下深刻印象。 | 欺骗一位普通商人。 |
```

