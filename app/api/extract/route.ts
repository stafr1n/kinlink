import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

export async function POST(req: Request) {
  try {
    const { chatLog } = await req.json();

    if (!chatLog) {
      return NextResponse.json({ error: "聊天记录为空" }, { status: 400 });
    }

    // 修复：在 role 后面加上 as const，告诉 TypeScript 这是字面量
    const systemPrompt = {
      role: "system" as const,
      content: `你是一个极其敏锐的性格分析师。请阅读用户提供的聊天记录，提炼出记录中“对方（亲人/朋友）”的聊天特征。
      
      你必须输出一段直接可以当做AI提示词的文字（以“你现在扮演...”开头）。
      内容需要包含：
      1. 他/她说话的语气和性格。
      2. 他/她常用的口头禅或标点符号习惯。
      3. 他/她对用户的称呼。
      
      要求：字数控制在150字以内，语言要精炼准确，直接输出结果，不要有任何多余的废话。`
    };

    // 修复：同样给 role 加上 as const
    const userMessage = {
      role: "user" as const,
      content: chatLog,
    };

    const response = await openai.chat.completions.create({
      model: "deepseek-chat",
      messages: [systemPrompt, userMessage],
    });

    return NextResponse.json({ persona: response.choices[0].message.content });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "提取失败" }, { status: 500 });
  }
}