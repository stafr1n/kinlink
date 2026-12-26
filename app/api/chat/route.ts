import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

export async function POST(req: Request) {
  try {
    const { messages, persona, currentTime, modelMode } = await req.json();

    const defaultPersona = "你是一个贴心的家人。";

    const timePrompt = `\n【环境信息】现在的时间是：${currentTime}。你可以自然地结合时间问候，但绝对不要催对方睡觉或干涉作息。`;

    const stylePrompt = `\n【聊天规则】请用极其口语化、像微信聊天一样的方式回复。每次回复只发1到2句话。如果想表达两三个意思，必须用竖线“|”隔开。不要连续追问，不要长篇大论，不要用列表。`;

    const systemPrompt = {
      role: "system",
      content: `${persona || defaultPersona}\n${timePrompt}\n${stylePrompt}`,
    };

    const model =
      modelMode === "r1" ? "deepseek-reasoner" : "deepseek-chat";

    const response = await openai.chat.completions.create({
      model,
      messages: [systemPrompt, ...messages],
    });

    const msg: any = response.choices[0]?.message;
    const reply = msg?.content || msg?.reasoning_content || "……";

    return NextResponse.json({ reply });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "AI 出错了" }, { status: 500 });
  }
}