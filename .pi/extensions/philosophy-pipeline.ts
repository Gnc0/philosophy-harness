import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";
import { resolve, join, basename, extname, sep } from "node:path";
import { readFile, writeFile, mkdir, readdir, stat, cp } from "node:fs/promises";

export default function (pi: ExtensionAPI) {
  // 模块级状态：追踪当前评估的源文本
  let pendingSourceText: string | null = null;
  let pendingSourceName: string | null = null;

  /**
   * 将 chain-output 复制到根目录 reports/<timestamp>/ 并附上原文
   */
  async function exportChainOutputToRoot(ctx: { cwd: string }) {
    const chainOutputDir = resolve(ctx.cwd, ".pi", "chain-output");
    let dirs: string[];
    try {
      const entries = await readdir(chainOutputDir);
      dirs = [];
      for (const d of entries) {
        const s = await stat(join(chainOutputDir, d));
        if (!s.isFile()) dirs.push(d);
      }
    } catch {
      return; // .pi/chain-output 不存在，跳过
    }

    if (dirs.length === 0) return;

    // 取最新的目录（按名称排序，名称通常是哈希值）
    dirs.sort();
    const latestDir = dirs[dirs.length - 1];
    const srcDir = join(chainOutputDir, latestDir);

    // 创建输出目录：reports/<timestamp>_<hash>
    const now = new Date();
    const ts = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const reportDirName = `${ts}_${latestDir}`;
    const reportDir = resolve(ctx.cwd, "reports", reportDirName);
    await mkdir(reportDir, { recursive: true });

    // 复制 chain-output 中的所有 .md 文件
    const files = await readdir(srcDir);
    const mdFiles = files.filter((f) => extname(f) === ".md");
    for (const file of mdFiles) {
      await cp(join(srcDir, file), join(reportDir, file));
    }

    // 保存原文到 output 目录
    if (pendingSourceText) {
      const sourceFileName = pendingSourceName || "原文_source.md";
      await writeFile(join(reportDir, sourceFileName), pendingSourceText, "utf-8");
    }

    // 清理待处理状态
    pendingSourceText = null;
    pendingSourceName = null;

    return reportDir;
  }

  // =========================================================
  // /evaluate command — 交互式哲学文本评估入口
  // =========================================================
  pi.registerCommand("evaluate", {
    description: "评估哲学文本：提取论证 → 评审 → 生成报告",
    getArgumentCompletions(prefix: string) {
      return [];
    },
    handler: async (args, ctx) => {
      const text = args?.trim();
      if (!text) {
        ctx.ui.notify("用法: /evaluate <文件路径或直接输入论证文本>", "info");
        return;
      }

      // 将意图分析和执行完全交给 pi agent 线程：
      // agent 会自行判断 text 是文件路径还是直接文本，
      // 然后调用 subagent chain 使用 philosophy-pipeline 执行三阶段评估
      pi.sendUserMessage(
        `请对以下内容执行哲学评估 pipeline（使用 subagent chain 模式，chain 名称为 philosophy-pipeline）：${text}`
      );
    },
  });

  // =========================================================
  // philosophy_evaluate tool — LLM 可调用的评估工具
  // =========================================================
  pi.registerTool({
    name: "philosophy_evaluate",
    label: "Philosophy Evaluate",
    description:
      "对一个哲学文本进行三阶段评估 pipeline：(1) 论证提取 → (2) 哲学论证评审 → (3) 综合报告生成。接受文件路径或直接文本。",
    promptSnippet: "Evaluate a philosophical text through argument extraction, review, and report",
    promptGuidelines: [
      "Use philosophy_evaluate when the user asks to evaluate, analyze, or critique a philosophical argument or text.",
      "The tool reads a file or accepts raw text, then the agent should use the subagent tool with philosophy-pipeline chain to run the three-stage pipeline.",
    ],
    parameters: Type.Object({
      source: Type.String({
        description: "文件路径或直接的哲学文本内容",
      }),
      isFilePath: Type.Optional(
        Type.Boolean({
          description: "是否将 source 视为文件路径（默认 false）",
        })
      ),
    }),
    async execute(toolCallId, params, signal, onUpdate, ctx) {
      let text: string;

      if (params.isFilePath) {
        const filePath = resolve(ctx.cwd, params.source);
        try {
          text = await readFile(filePath, "utf-8");
        } catch (err: any) {
          return {
            content: [
              {
                type: "text",
                text: `错误：无法读取文件 "${params.source}": ${err.message}`,
              },
            ],
            isError: true,
          };
        }
      } else {
        text = params.source;
      }

      if (text.length < 20) {
        return {
          content: [
            {
              type: "text",
              text: "文本太短，无法构成有效的哲学论证。请提供更长的文本。",
            },
          ],
          isError: true,
        };
      }

      // 记录源文本，以便 agent_end 时导出
      pendingSourceText = text;
      pendingSourceName = params.isFilePath && params.source.includes(".")
        ? `原文_${basename(params.source)}`
        : "原文_source.md";

      onUpdate?.({
        content: [
          {
            type: "text",
            text: `已加载文本（${text.length} 字符）。请使用 subagent 工具的 chain 模式，chain 名称为 philosophy-pipeline，将文本内容作为 task 传入。`,
          },
        ],
      });

      // 返回文本，让 agent 调用 subagent chain 执行三阶段 pipeline
      return {
        content: [
          {
            type: "text",
            text: `文本已加载（${text.length} 字符）：\n\n---\n${text}\n---\n\n请使用 subagent 工具的 chain 模式，chain 名称为 philosophy-pipeline，将以上哲学文本作为 task 传入以执行三阶段评估 pipeline（论证提取 → 哲学评审 → 综合报告）。`,
          },
        ],
        details: {
          textLength: text.length,
        },
      };
    },
  });

  // =========================================================
  // 事件：session_start 时显示提示
  // =========================================================
  pi.on("session_start", async (_event, ctx) => {
    ctx.ui.setStatus("philosophy-pipeline", "哲学评估 pipeline 已就绪 | /evaluate <文本或路径>");
  });

  // =========================================================
  // 事件：agent_end — 将 chain output 导出到根目录 reports/
  // =========================================================
  pi.on("agent_end", async (_event, ctx) => {
    if (!pendingSourceText) return; // 没有待处理的评估，跳过

    try {
      const reportDir = await exportChainOutputToRoot(ctx);
      if (reportDir) {
        const relativePath = reportDir.replace(resolve(ctx.cwd) + sep, "");
        ctx.ui.notify(`📁 评估报告已导出到: ${relativePath}`, "info");
      }
    } catch (err: any) {
      ctx.ui.notify(`⚠️ 导出报告时出错: ${err.message}`, "error");
    }
  });

  pi.on("session_shutdown", async () => {
    // cleanup
  });
}
