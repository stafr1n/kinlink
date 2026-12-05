import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

export async function POST(req: Request) {
  try {
    // 接收前端传来的聊天记录、人设和当前时间
    const { messages, persona, currentTime } = await req.json();

    const defaultPersona = "你是一个贴心的家人。";
    
    // 环境感知：让 AI 知道现在几点，从而触发关心
    const timePrompt = `\n【环境信息】现在的时间是：${currentTime}。请根据你扮演的角色（是长辈、儿女、还是伴侣），结合这个时间点自然地关心对方。比如：深夜长辈会催睡觉，伴侣会问怎么还不下班，儿女会说想你了。`;
    
    // 聊天规则：限制字数，口语化，避免机器味
    const stylePrompt = `\n【聊天规则】你的回复必须非常口语化、简短（尽量控制在30-50字以内），像微信聊天一样。绝对不要用“首先、其次”或者列点回复，不要像个客服机器人。请严格遵循用户设定的角色。`;

    // 拼装最终的系统提示词
    const systemPrompt = {
      role: "system",
      content: `${persona || defaultPersona}\n${timePrompt}\n${stylePrompt}`
    };

    // 呼叫 DeepSeek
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