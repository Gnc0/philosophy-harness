# Philosophy Harness — 哲学推理评估自动化 Pipeline

一个基于 [pi](https://github.com/nicholasgasior/pi-mono) 的哲学论证评估自动化系统。

当前实现了三阶段哲学论证评估pipeline，后续目标是普遍的哲学推理harness，实现哲学论证构造自动化、评估自动化、迭代自动化，并且反过来促进LLM的**哲学基建**。

Dreaming：完善哲学基建后，本人将尝试训练基于Kant的**纯粹理性**框架搭建的LLM，逐渐将其人格变为类似于**天道**、**绝对精神**之类的东西。

## 架构

```
原始哲学文本
     │
     ▼
┌─────────────────┐
│  论证提取        │  argument-extractor
│  识别前提、结论   │  → 结构化论证
│  隐含前提、类型   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  哲学评审        │  philosophy-viewer
│  多维度质量评估   │  → 评审意见
│  有效性/可靠性... │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  报告生成        │  philosophy-reporter
│  综合评估报告     │  → 最终报告
│  评级+改进建议    │
└─────────────────┘
```

## 三阶段 Pipeline

### 第一阶段 — 论证提取 (`philosophy-extractor`)
- 识别文本中所有独立论证
- 提取显式前提和隐含前提
- 识别结论和推理路径
- 判定论证类型（演绎/归纳/溯因/类比/反证/先验）

### 第二阶段 — 哲学评审 (`philosophy-viewer`)
基于7个评估维度（不机械套用所有维度，选择最适用的）：
| 维度 | 核心问题 |
|------|---------|
| 有效性 | 结论是否从前提必然推出？ |
| 可靠性 | 前提是否为真或有充分支撑？ |
| 普遍性 | 适用范围与边界情形？ |
| 清晰性 | 概念是否无歧义？ |
| 简洁性 | 是否有不必要假设？ |
| 解释力 | 与竞争解释相比如何？ |
| 融贯性 | 内部是否存在张力？ |

### 第三阶段 — 报告生成 (`philosophy-reporter`)
- 论证概览 + 结构重建
- 评审摘要（整合多维度分析）
- 关键问题（按严重程度排序）
- 改进建议（具体可操作）
- 总体评级（★★☆☆☆ ~ ★★★★☆）

## 使用方式

### 方式一：交互式命令

在 pi 中使用 `/evaluate` 命令：

```
/evaluate examples/brain-in-a-vat.md       # 评估文件
/evaluate 凡人皆有一死，苏格拉底是人...       # 直接输入文本
```

### 方式二：调用 chain

在 pi 中运行完整 pipeline chain：

```
/chain philosophy-pipeline examples/brain-in-a-vat.md
```

### 方式三：工具调用

LLM 可自动调用 `philosophy_evaluate` 工具来触发评估。

### 方式四：SDK 集成

```typescript
import { createAgentSession } from "@mariozechner/pi-coding-agent";

const session = await createAgentSession({
  cwd: "/path/to/philosophy-harness",
});

await session.prompt("请评估 examples/brain-in-a-vat.md");
```

## 项目结构

```
philosophy harness/
├── agents/                           # Agent prompt 定义
│   ├── argument-extractor.md         # 论证提取 prompt
│   ├── philosophy-viewer.md          # 哲学评审 prompt（原始版本）
│   └── philosophy-reporter.md        # 报告生成 prompt
├── examples/                         # 示例哲学文本
│   └── brain-in-a-vat.md            # 缸中之脑论证
├── .pi/
│   ├── agents/                       # Pi agent 定义
│   │   ├── philosophy-extractor.md
│   │   ├── philosophy-viewer.md
│   │   ├── philosophy-reporter.md
│   │   └── philosophy-pipeline.chain.md  # Chain 定义
│   └── extensions/
│       └── philosophy-pipeline.ts    # Pi 扩展
└── README.md
```

## 约束与原则

- **评估论证，不评判结论** — 关注推理结构而非结论真假
- **学术中立** — 不受评审者既有立场影响
- **精准优先** — 两个维度的深刻分析胜过七个维度的浅尝辄止
- **全程中文**
