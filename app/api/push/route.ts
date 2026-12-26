import { NextResponse } from "next/server";
import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

function getBearerToken(req: Request) {
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1] || "";
}

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

    if (!supabaseUrl || !supabaseAnonKey || !vapidPublicKey || !vapidPrivateKey) {
      return NextResponse.json({ error: "推送服务未配置" }, { status: 503 });
    }

    const token = getBearerToken(req);
    if (!token) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }

    // 使用当前登录用户的 access_token 访问 Supabase；
    // 数据库函数会在内部校验登录身份和好友关系，不需要 service_role 密钥。
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return NextResponse.json({ error: "登录已失效" }, { status: 401 });
    }

    const payload = await req.json().catch(() => null);
    const { targetUserId, title, body, url } = payload || {};
    if (typeof targetUserId !== "string" || !targetUserId) {
      return NextResponse.json({ error: "缺少接收者" }, { status: 400 });
    }
    if (targetUserId === user.id) {
      return NextResponse.json({ success: true, skipped: "self" });
    }

    const { data: subscription, error: lookupError } = await supabase.rpc(
      "get_friend_push_subscription",
      { target_user_id: targetUserId }
    );

    if (lookupError) {
      console.error("读取推送订阅失败:", lookupError);
      return NextResponse.json(
        {
          error:
            lookupError.code === "PGRST202"
              ? "数据库还未执行推送相关 SQL，请先运行迁移脚本"
              : "读取推送订阅失败",
        },
        { status: lookupError.code === "PGRST202" ? 503 : 500 }
      );
    }

    // 函数只对“已接受的好友”返回订阅；未订阅或非好友都返回空。
    if (!subscription) {
      return NextResponse.json(
        { error: "对方尚未订阅通知，或你们还不是好友" },
        { status: 404 }
      );
    }

    webpush.setVapidDetails(
      "mailto:your-email@example.com",
      vapidPublicKey,
      vapidPrivateKey
    );

    await webpush.sendNotification(
      subscription as webpush.PushSubscription,
      JSON.stringify({
        title: title || "新消息",
        body: body || "你有一条新消息",
        url: url || "/",
      })
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("推送接口报错:", error);
    return NextResponse.json(
      { error: error?.message || "推送失败" },
      { status: 500 }
    );
  }
}
