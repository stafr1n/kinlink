import { NextResponse } from "next/server";
import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

function bearerToken(req: Request) {
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1] || "";
}

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

    if (!supabaseUrl || !anonKey || !vapidPublicKey || !vapidPrivateKey) {
      return NextResponse.json({ error: "推送服务未配置" }, { status: 503 });
    }

    // 读取别人的推送订阅必须由服务端使用 service_role 权限，普通的匿名客户端会被 RLS 拦截。
    if (!serviceRoleKey) {
      return NextResponse.json(
        { error: "推送服务未配置 SUPABASE_SERVICE_ROLE_KEY" },
        { status: 503 }
      );
    }

    const token = bearerToken(req);
    if (!token) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const {
      data: { user },
      error: userError,
    } = await authClient.auth.getUser(token);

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

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 只允许给已经加为好友的人发通知，避免接口被用来打扰任意用户。
    const { data: friendship, error: friendshipError } = await admin
      .from("friendships")
      .select("id")
      .eq("status", "accepted")
      .or(
        `and(sender_id.eq.${user.id},receiver_id.eq.${targetUserId}),and(sender_id.eq.${targetUserId},receiver_id.eq.${user.id})`
      )
      .limit(1)
      .maybeSingle();

    if (friendshipError) {
      console.error("检查好友关系失败:", friendshipError);
      return NextResponse.json({ error: "推送校验失败" }, { status: 500 });
    }
    if (!friendship) {
      return NextResponse.json({ error: "只能给好友发通知" }, { status: 403 });
    }

    const { data: subscriptionRow, error: subscriptionError } = await admin
      .from("push_subscriptions")
      .select("subscription")
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (subscriptionError) {
      console.error("读取推送订阅失败:", subscriptionError);
      return NextResponse.json({ error: "读取推送订阅失败" }, { status: 500 });
    }
    if (!subscriptionRow?.subscription) {
      return NextResponse.json({ error: "对方尚未订阅通知" }, { status: 404 });
    }

    webpush.setVapidDetails(
      "mailto:your-email@example.com",
      vapidPublicKey,
      vapidPrivateKey
    );

    await webpush.sendNotification(
      subscriptionRow.subscription as webpush.PushSubscription,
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
