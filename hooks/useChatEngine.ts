"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { ChatMessage, Friend } from "../lib/types";
import { splitReply, getTypingDelay } from "../lib/prompts";

type UseChatEngineProps = {
  session: any;
  myInfo: any;
  activeChat: any;
  setActiveChat: (v: any) => void;
};

export function useChatEngine({
  session,
  myInfo,
  activeChat,
}: UseChatEngineProps) {
  const [chatMode, setChatMode] = useState<"human" | "ai">("human");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [idleTime, setIdleTime] = useState(0);
  const channelRef = useRef<any>(null);

  const buildFriendAiPersona = (friend: Friend) => {
    const displayName = friend.remark_name || friend.display_name;
    let p =
      friend.ai_prompt ||
      `你现在扮演我的好朋友【${displayName}】。请用朋友的口吻回复我。`;

    if (friend.user_profile_prompt) {
      p += `\n【${displayName} 的自我档案（这是你本人）】\n${friend.user_profile_prompt}`;
    }
    if (friend.mbti) p += `\n你的MBTI：${friend.mbti}`;
    if (friend.user_mood) p += `\n你最近的心情：${friend.user_mood}`;
    if (friend.user_dialect) p += `\n你的方言/口癖：${friend.user_dialect}`;

    if (myInfo?.user_profile_prompt) {
      p += `\n【对话对象的自我档案（这是正在和你聊天的人）】\n${myInfo.user_profile_prompt}`;
    }
    return p;
  };

  // 记住每个好友的模式
  useEffect(() => {
    if (activeChat?.type === "friend" && activeChat?.data?.user_id) {
      localStorage.setItem(
        `kinlink_mode_${activeChat.data.user_id}`,
        chatMode
      );
    }
  }, [chatMode, activeChat]);

  useEffect(() => {
    if (!session || !activeChat) {
      setMessages([]);
      return;
    }

    setMessages([]);
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    if (activeChat.type === "ai") {
      supabase
        .from("messages")
        .select("role, content")
        .eq("character_id", activeChat.data.id)
        .eq("user_id", session.user.id)
        .order("created_at")
        .then(({ data }) => {
          const msgs: ChatMessage[] = (data || []).map((m) => ({
            role: m.role,
            content: m.content,
            isMe: m.role === "user",
            isImage: m.content.includes("[图片]"),
          }));

          const hasSpoken = sessionStorage.getItem("guide_spoken");
          if (!hasSpoken && activeChat.data.name === "星火异人") {
            const welcome =
              "你好呀，我是星火异人！欢迎来到亲连。你可以点击左下角的「唤醒 AI」克隆亲人性格，或者输入 6 位 ID 加好友。当好友不在线时，可以使用「AI 代聊」。今天想聊点什么？";
            const greetings = [
              "我是星火异人，今天过得怎么样？",
              "又见面啦，今天想聊点什么？",
              "嗨，我是星火，随时为你服务哦！",
            ];
            msgs.push({
              role: "assistant",
              content:
                !hasSpoken && msgs.length === 0
                  ? welcome
                  : greetings[Math.floor(Math.random() * greetings.length)],
              isMe: false,
              isImage: false,
            });
            sessionStorage.setItem("guide_spoken", "true");
          }

          setMessages(msgs);
        });
    } else if (activeChat.type === "friend") {
      if (chatMode === "human") {
        supabase
          .from("direct_messages")
          .select("*")
          .or(
            `and(sender_id.eq.${session.user.id},receiver_id.eq.${activeChat.data.user_id}),and(sender_id.eq.${activeChat.data.user_id},receiver_id.eq.${session.user.id})`
          )
          .eq("chat_mode", "human")
          .order("created_at")
          .then(({ data }) => {
            if (data) {
              setMessages(
                data.map((m) => ({
                  role: m.sender_id === session.user.id ? "user" : "assistant",
                  content: m.content,
                  isMe: m.sender_id === session.user.id,
                  isImage: m.content.includes("[图片]"),
                }))
              );
            }
          });

        const roomName = [session.user.id, activeChat.data.user_id]
          .sort()
          .join("-");
        const channel = supabase.channel(`chat_${roomName}`);

        channel
          .on("broadcast", { event: "new_message" }, (payload) => {
            const newMsg = payload.payload;
            if (newMsg.sender_id !== session.user.id) {
              setMessages((prev) => [
                ...prev,
                {
                  role: "assistant",
                  content: newMsg.content,
                  isMe: false,
                  isImage: newMsg.content.includes("[图片]"),
                },
              ]);
            }
          })
          .subscribe();

        channelRef.current = channel;
      } else {
        // AI 代聊是每个人各自的对话，只加载“我发给这位好友的 AI 代聊”，
        // 不能把对方和其他人的 AI 代聊内容混进来。
        supabase
          .from("direct_messages")
          .select("*")
          .eq("sender_id", session.user.id)
          .eq("receiver_id", activeChat.data.user_id)
          .eq("chat_mode", "ai")
          .order("created_at")
          .then(({ data }) => {
            if (data) {
              setMessages(
                data.map((m) => {
                  const isAi = !!m.is_ai;
                  return {
                    role: isAi ? "assistant" : "user",
                    content: m.content,
                    isMe: !isAi && m.sender_id === session.user.id,
                    isImage: m.content.includes("[图片]"),
                  };
                })
              );
            }
          });
      }
    }

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [activeChat, chatMode, session]);

  useEffect(() => {
    setIdleTime(0);
  }, [messages, activeChat, chatMode]);

  const triggerActiveMessage = async () => {
    if (!activeChat || !session) return;
    if (activeChat.type === "friend" && chatMode === "human") return;

    // 好友 AI 代聊：用户还没开口，不主动发
    if (activeChat.type === "friend" && chatMode === "ai") {
      if (!messages.some((m) => m.isMe)) return;
    }

    let consecutiveAiMsgs = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") consecutiveAiMsgs++;
      else break;
    }
    if (consecutiveAiMsgs >= 4) return;

    setLoading(true);
    try {
      const prompts = [
        "假装刚睡醒或者刚忙完，迷糊地问候一下对方。直接输出内容，不超过20字。",
        "突然想到一件生活中的小事（比如吃饭、天气、好玩的），直接跟对方分享一下。不超过20字。",
        "随便发一句简短的话试探一下对方在不在，或者发个颜文字。不超过15字。",
        "关心一下对方是不是在忙，表达一下想念。不超过20字。",
      ];
      const randomPrompt =
        prompts[Math.floor(Math.random() * prompts.length)];

      const persona =
        activeChat.type === "ai"
          ? activeChat.data.persona_prompt
          : buildFriendAiPersona(activeChat.data);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: randomPrompt }],
          persona,
          currentTime: new Date().toLocaleString(),
        }),
      });

      const data = await res.json();
      const splitReplies = splitReply(data.reply || "");
      if (!splitReplies.length) {
        setLoading(false);
        return;
      }

      if (activeChat.type === "ai") {
        const insertData = splitReplies.map((text) => ({
          character_id: activeChat.data.id,
          user_id: session.user.id,
          role: "assistant",
          content: text,
        }));
        await supabase.from("messages").insert(insertData);
      } else {
        const insertData = splitReplies.map((text) => ({
          sender_id: session.user.id,
          receiver_id: activeChat.data.user_id,
          content: text,
          chat_mode: "ai",
          is_ai: true,
        }));
        const { error } = await supabase
          .from("direct_messages")
          .insert(insertData);
        if (error) console.error("AI代聊主动消息入库失败:", error);
      }

      let cumulative = 0;
      splitReplies.forEach((text, idx) => {
        cumulative += getTypingDelay(text);
        setTimeout(() => {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: text, isMe: false },
          ]);
          if (idx === splitReplies.length - 1) setLoading(false);
        }, cumulative);
      });
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!activeChat || loading) return;
    const timer = setInterval(() => {
      setIdleTime((prev) => {
        if (prev + 1 >= 60) {
          triggerActiveMessage();
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeChat, loading, messages, chatMode, myInfo]);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activeChat || !session) return;
    if (activeChat.type !== "friend" || chatMode !== "human") return;

    setLoading(true);

    const rawExt = file.name.split(".").pop() || "png";
    const ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    const fileName = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    const { error } = await supabase.storage
      .from("chat_images")
      .upload(fileName, file);

    if (error) {
      alert("图片上传失败：" + error.message);
      setLoading(false);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("chat_images").getPublicUrl(fileName);

    const imgMsg = `[图片]${publicUrl}`;
    setMessages((prev) => [
      ...prev,
      { role: "user", content: imgMsg, isMe: true, isImage: true },
    ]);

    await supabase.from("direct_messages").insert([
      {
        sender_id: session.user.id,
        receiver_id: activeChat.data.user_id,
        content: imgMsg,
        chat_mode: "human",
        is_ai: false,
      },
    ]);

    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "new_message",
        payload: { content: imgMsg, sender_id: session.user.id },
      });
    }

    fetch("/api/push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        targetUserId: activeChat.data.user_id,
        title: "收到新图片",
        body: "对方给你发送了一张图片",
        url: "/",
      }),
    }).catch(console.error);

    setLoading(false);
  };

  const sendMessage = async () => {
    if (!input.trim() || loading || !session || !activeChat) return;

    if (activeChat.type === "ai") {
      const newMsg = { role: "user", content: input };
      setMessages((prev) => [
        ...prev,
        { role: "user", content: input, isMe: true },
      ]);
      setInput("");
      setLoading(true);

      try {
        await supabase.from("messages").insert([
          {
            character_id: activeChat.data.id,
            user_id: session.user.id,
            role: "user",
            content: input,
          },
        ]);

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [...messages, newMsg],
            persona: activeChat.data.persona_prompt,
            currentTime: new Date().toLocaleString(),
          }),
        });

        const data = await res.json();
        const splitReplies = splitReply(data.reply || "");
        if (!splitReplies.length) {
          setLoading(false);
          return;
        }

        const insertData = splitReplies.map((text) => ({
          character_id: activeChat.data.id,
          user_id: session.user.id,
          role: "assistant",
          content: text,
        }));
        await supabase.from("messages").insert(insertData);

        let cumulative = 0;
        splitReplies.forEach((text, idx) => {
          cumulative += getTypingDelay(text);
          setTimeout(() => {
            setMessages((prev) => [
              ...prev,
              { role: "assistant", content: text, isMe: false },
            ]);
            if (idx === splitReplies.length - 1) setLoading(false);
          }, cumulative);
        });
      } catch (e) {
        console.error(e);
        setLoading(false);
      }
    } else if (activeChat.type === "friend") {
      const msgContent = input;
      setInput("");

      if (chatMode === "human") {
        setMessages((prev) => [
          ...prev,
          { role: "user", content: msgContent, isMe: true },
        ]);

        await supabase.from("direct_messages").insert([
          {
            sender_id: session.user.id,
            receiver_id: activeChat.data.user_id,
            content: msgContent,
            chat_mode: "human",
            is_ai: false,
          },
        ]);

        if (channelRef.current) {
          channelRef.current.send({
            type: "broadcast",
            event: "new_message",
            payload: { content: msgContent, sender_id: session.user.id },
          });
        }

        fetch("/api/push", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            targetUserId: activeChat.data.user_id,
            title: `来自 ${myInfo?.display_name || "好友"} 的消息`,
            body: msgContent,
            url: "/",
          }),
        }).catch(console.error);
      } else {
        // AI 代聊：用户消息用当前用户 sender_id 入库，is_ai=false
        setMessages((prev) => [
          ...prev,
          { role: "user", content: msgContent, isMe: true },
        ]);
        setLoading(true);

        try {
          await supabase.from("direct_messages").insert([
            {
              sender_id: session.user.id,
              receiver_id: activeChat.data.user_id,
              content: msgContent,
              chat_mode: "ai",
              is_ai: false,
            },
          ]);

          // 真人直连记录作为素材
          const { data: humanHistory } = await supabase
            .from("direct_messages")
            .select("*")
            .or(
              `and(sender_id.eq.${session.user.id},receiver_id.eq.${activeChat.data.user_id}),and(sender_id.eq.${activeChat.data.user_id},receiver_id.eq.${session.user.id})`
            )
            .eq("chat_mode", "human")
            .order("created_at", { ascending: false })
            .limit(15);

          let contextMessages: { role: string; content: string }[] = [];

          if (humanHistory?.length) {
            const humanContext = [...humanHistory]
              .reverse()
              .map((m) => ({
                role: m.sender_id === session.user.id ? "user" : "assistant",
                content: m.content,
              }));
            contextMessages = [...humanContext];
          }

          const aiMsgs = [...messages, { role: "user", content: msgContent }].map(
            (m: any) => ({
              role: m.isMe || m.role === "user" ? "user" : "assistant",
              content: m.content,
            })
          );

          contextMessages = [...contextMessages, ...aiMsgs];

          const persona = buildFriendAiPersona(activeChat.data);

          const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              messages: contextMessages,
              persona,
              currentTime: new Date().toLocaleString(),
            }),
          });

          const data = await res.json();
          const splitReplies = splitReply(data.reply || "");
          if (!splitReplies.length) {
            setLoading(false);
            return;
          }

          // AI 回复也用当前用户 sender_id 入库，is_ai=true，绕开 RLS
          const insertData = splitReplies.map((text) => ({
            sender_id: session.user.id,
            receiver_id: activeChat.data.user_id,
            content: text,
            chat_mode: "ai",
            is_ai: true,
          }));
          const { error } = await supabase
            .from("direct_messages")
            .insert(insertData);
          if (error) console.error("AI代聊回复入库失败:", error);

          let cumulative = 0;
          splitReplies.forEach((text, idx) => {
            cumulative += getTypingDelay(text);
            setTimeout(() => {
              setMessages((prev) => [
                ...prev,
                { role: "assistant", content: text, isMe: false },
              ]);
              if (idx === splitReplies.length - 1) setLoading(false);
            }, cumulative);
          });
        } catch (e) {
          console.error(e);
          setLoading(false);
        }
      }
    }
  };

  return {
    chatMode,
    setChatMode,
    messages,
    input,
    setInput,
    loading,
    sendMessage,
    handleImageUpload,
    buildFriendAiPersona,
  };
}
