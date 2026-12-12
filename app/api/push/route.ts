import { NextResponse } from "next/server";
import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  try {
    // ✅ 修复关键：将 VAPID 配置移到函数内部，避免 Netlify 在构建时因为读不到环境变量而崩溃
    webpush.setVapidDetails(
      "mailto:your-email@example.com", // 邮箱可以不改，不影响推送
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!
    );

    const { targetUserId, title, body, url } = await req.json();

    // 初始化 Supabase 客户端
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 查询目标用户的推送订阅信息
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('subscription')
      .eq('user_id', targetUserId)
      .single();

    if (error || !data) {
      console.log("没有找到该用户的推送订阅:", targetUserId);
      return NextResponse.json({ error: "没有找到该用户的推送订阅" }, { status: 404 });
    }

    const subscription = data.subscription;

    // 发送推送
    await webpush.sendNotification(subscription, JSON.stringify({
      title: title || "新消息",
      body: body || "你有一条新消息",
      url: url || "/"
    }));

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("推送接口报错:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}