import { NextResponse } from "next/server";
import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

// 配置推送
webpush.setVapidDetails(
  "mailto:your-email@example.com", // 这里随便填个邮箱
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
);

export async function POST(req: Request) {
  try {
    const { targetUserId, title, body, url } = await req.json();

    // 注意：这里用 service_role 是为了绕过 RLS 查对方的订阅信息
    // 但你如果没有 service_role 秘钥，这段逻辑我们后期通过 RPC 函数解决。
    // 为了先跑通，我们通过 Supabase 客户端直查（由于你配了 anon，如果查不到可能需要放宽 RLS 策略）
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('subscription')
      .eq('user_id', targetUserId)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "没有找到该用户的推送订阅" }, { status: 404 });
    }

    const subscription = data.subscription;

    // 发送推送
    await webpush.sendNotification(subscription, JSON.stringify({
      title,
      body,
      url: url || "/"
    }));

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("推送失败:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}