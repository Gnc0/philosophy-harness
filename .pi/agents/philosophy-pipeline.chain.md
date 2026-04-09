---
name: philosophy-pipeline
description: 三阶段哲学文本评估 pipeline：论证提取 → 哲学评审 → 综合报告生成
---

## philosophy-extractor
output: extraction

请从以下哲学文本中提取并结构化所有论证。对每个论证，识别结论、前提（包括隐含前提）、论证类型、哲学领域、推理路径，并给出论证强度的初步判断。

---
{task}
---

## philosophy-viewer
output: evaluation

以下是从哲学文本中提取的结构化论证，请按照你的评估框架对其进行多维度评审（论证识别 → 维度选择 → 逐维度分析 → 关键聚焦 → 综合评述）。

---
{previous}
---

## philosophy-reporter

请基于以下论证提取结果和哲学评审意见，综合整理为一份完整的哲学论证评估报告（包含：论证概览、论证结构重建、评审摘要、关键问题、改进建议、总体评级）。

## 论证提取结果
来自第一阶段的提取结果已包含在上面的上下文中。

## 哲学评审意见
{previous}
