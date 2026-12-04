import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

export async function POST(req: Request) {
  try {
    // 现在我们要同时接收 messages（聊天记录）和 persona（用户设定的亲人性格）
    const { messages, persona } = await req.json();

    // 如果用户没填，就给个默认的
    const defaultPersona = "你是一个贴心的家人，说话语气温暖自然。";
    
    // 动态使用用户设定的性格
    const systemPrompt = {
      role: "system",
      content: persona || defaultPersona
    };

    const response = await openai.chat.completions.create({
      model: "deepseek-chat",
      messages: [systemPrompt, ...messages],
    });

    return NextResponse.json({ reply: response.choices[0].message.content });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "AI 出错了" }, { status: 500 });
  }
}