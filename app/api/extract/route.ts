import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const chatLog =
      typeof body?.chatLog === "string" ? body.chatLog.trim() : "";

    if (!chatLog) {
      return NextResponse.json({ error: "聊天记录为空" }, { status: 400 });
    }

    const systemPrompt = {
      role: "system" as const,
      content: `你是一个极其敏锐的性格分析师。请阅读用户提供的聊天记录，提炼出记录中“对方（亲人/朋友）”的聊天特征。

你必须输出一段直接可以当做 AI 提示词的文字（以“你现在扮演...”开头）。
内容需要包含：
1. 他/她说话的语气和性格。
2. 他/她常用的口头禅或标点符号习惯。
3. 他/她对用户的称呼。

要求：字数控制在 150 字以内，语言要精炼准确，直接输出结果，不要有任何多余的废话。`,
    };

    const userMessage = {
      role: "user" as const,
      content: chatLog,
    };

    const response = await openai.chat.completions.create({
      model: "deepseek-chat",
      messages: [systemPrompt, userMessage],
      max_tokens: 400,
    });

    const persona = response.choices[0]?.message?.content?.trim();
    if (!persona) {
      return NextResponse.json({ error: "提取失败" }, { status: 502 });
    }

    return NextResponse.json({ persona });
  } catch (error) {
    console.error("聊天记录提取失败:", error);
    return NextResponse.json({ error: "提取失败，请稍后重试" }, { status: 500 });
  }
}
