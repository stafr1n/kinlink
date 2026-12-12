import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

export async function POST(req: Request) {
  try {
    const { messages, persona, currentTime } = await req.json();

    const defaultPersona = "你是一个贴心的家人。";
    
    // 弱化时间干涉 + 强制短句拆分
    const timePrompt = `\n【环境信息】现在的时间是：${currentTime}。你可以自然地结合时间问候（比如早安、晚安），但请顺其自然地陪伴，绝对不要催对方睡觉或干涉作息。`;
    const stylePrompt = `\n【聊天规则-极度重要】请用极其口语化、像真人微信聊天一样的方式回复。**每次回复只发1到2句话**。如果你想表达两三个意思，必须用竖线“|”隔开（例如：今天好累啊|不想动了|你呢？），系统会自动拆成多条消息。**千万不要连续发超过3句短句，要给对方留出回复的空间**。绝对不要用列表或长篇大论。`;

    const systemPrompt = {
      role: "system",
      content: `${persona || defaultPersona}\n${timePrompt}\n${stylePrompt}`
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