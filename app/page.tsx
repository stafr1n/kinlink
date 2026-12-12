"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import QuestionForm from "./QuestionForm";
import ReactMarkdown from "react-markdown";

type Character = { id: number; user_id: string; name: string; persona_prompt: string; relation: string; is_public: boolean; };
type Friend = { user_id: string; display_name: string; invite_code: string; is_online?: boolean; ai_prompt?: string; remark_name?: string; is_pinned?: boolean; };
type FriendRequest = { id: number; sender_id: string; sender_name: string; };

// 用于转换 PWA 订阅的密钥格式
function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [isLanding, setIsLanding] = useState(true); 
  const [showAboutProduct, setShowAboutProduct] = useState(false); 
  const [showAboutUs, setShowAboutUs] = useState(false); 
  const [viewTab, setViewTab] = useState<"chats" | "inbox">("chats");
  
  const [characters, setCharacters] = useState<Character[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [myInfo, setMyInfo] = useState<any>(null);
  
  const [activeChat, setActiveChat] = useState<any>(null);
  const [chatMode, setChatMode] = useState<"human" | "ai">("human");
  const [messages, setMessages] = useState<{ role: string; content: string, isMe?: boolean, isImage?: boolean }[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [idleTime, setIdleTime] = useState(0);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState(""); 
  const [isLogin, setIsLogin] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [showFriendAI, setShowFriendAI] = useState(false);
  const [showMyProfile, setShowMyProfile] = useState(false);
  const [showRemark, setShowRemark] = useState(false);
  
  const [aiForm, setAiForm] = useState<any>({ name: "", relation: "长辈", other: "" });
  const [friendAiForm, setFriendAiForm] = useState<any>({ name: "", relation: "平辈/朋友", other: "" });
  const [myForm, setMyForm] = useState<any>({ mbti: "", dialect: "", mood: "", self_desc: "" });
  
  const [chatLog, setChatLog] = useState("");
  const [friendChatLog, setFriendChatLog] = useState("");
  const [searchCode, setSearchCode] = useState("");
  const [remarkInput, setRemarkInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);
  const presenceRef = useRef<any>(null);

  // ================= 1. 初始化与 PWA 订阅 =================
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => subscription.unsubscribe();
  }, []);

  // PWA 推送注册
  useEffect(() => {
    if (!session || typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    
    const registerSW = async () => {
      try {
        // 如果是本地 localhost，部分浏览器不支持推送，线上 HTTPS 才生效
        const registration = await navigator.serviceWorker.register('/sw.js');
        
        // 请求通知权限
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') return;

        // 订阅推送
        const subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '')
        });

        // 将订阅信息保存到 Supabase
        await supabase.from('push_subscriptions').upsert({
          user_id: session.user.id,
          subscription: subscription.toJSON()
        }, { onConflict: 'user_id' });

      } catch (error) {
        console.error("推送注册失败:", error);
      }
    };
    registerSW();
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const presenceChannel = supabase.channel('global_presence', { config: { presence: { key: session.user.id } } });
    presenceChannel.on('presence', { event: 'sync' }, () => {
      const onlineIds = Object.keys(presenceChannel.presenceState());
      setFriends(prev => prev.map(f => ({ ...f, is_online: onlineIds.includes(f.user_id) })));
    }).subscribe(async (status) => {
      if (status === 'SUBSCRIBED') await presenceChannel.track({ online_at: new Date().toISOString() });
    });
    presenceRef.current = presenceChannel;
    initUserAndLoadData();
    return () => { supabase.removeChannel(presenceChannel); };
  }, [session]);

  const initUserAndLoadData = async () => {
    let { data: info } = await supabase.from('user_info').select('*').eq('user_id', session.user.id).single();
    if (!info) {
      const newCode = Math.floor(100000 + Math.random() * 900000).toString();
      const { data: newInfo } = await supabase.from('user_info').insert([{ user_id: session.user.id, display_name: session.user.email.split('@')[0], invite_code: newCode }]).select().single();
      info = newInfo;
    }
    setMyInfo(info);
    loadData();
  };

  const loadData = async () => {
    let { data: chars } = await supabase.from('characters').select('*').eq('user_id', session.user.id).order('created_at');
    if (!chars || chars.length === 0) {
      const defaultPrompt = `你现在扮演“星火异人”。你是用户的专属向导。说话风格：热情、简短、爱用感叹号！`;
      const { data: newChar } = await supabase.from('characters').insert([{ user_id: session.user.id, name: "星火异人", relation: "指引向导", persona_prompt: defaultPrompt }]).select();
      chars = newChar;
    }
    setCharacters(chars || []);
    if (chars && chars.length > 0 && !activeChat) setActiveChat({ type: 'ai', data: chars[0] });

    const { data: reqs } = await supabase.from('friendships').select('id, sender_id').eq('receiver_id', session.user.id).eq('status', 'pending');
    if (reqs) {
      const formattedReqs = [];
      for (let r of reqs) {
        const { data: senderInfo } = await supabase.from('user_info').select('display_name, invite_code').eq('user_id', r.sender_id).single();
        formattedReqs.push({ id: r.id, sender_id: r.sender_id, sender_name: senderInfo?.display_name || senderInfo?.invite_code || "未知用户" });
      }
      setRequests(formattedReqs);
    }

    const { data: fds } = await supabase.from('friendships').select('sender_id, receiver_id').or(`sender_id.eq.${session.user.id},receiver_id.eq.${session.user.id}`).eq('status', 'accepted');
    if (fds) {
      const friendIds = fds.map(f => f.sender_id === session.user.id ? f.receiver_id : f.sender_id);
      if (friendIds.length > 0) {
        const { data: friendInfos } = await supabase.from('user_info').select('*').in('user_id', friendIds);
        const { data: mySettings } = await supabase.from('friend_settings').select('*').eq('user_id', session.user.id);
        const state = presenceRef.current?.presenceState() || {};
        const onlineIds = Object.keys(state);
        
        let mappedFriends = (friendInfos || []).map(f => {
          const setting = mySettings?.find(s => s.friend_id === f.user_id);
          return { ...f, is_online: onlineIds.includes(f.user_id), ai_prompt: setting?.persona_prompt || "", remark_name: setting?.remark_name || "", is_pinned: setting?.is_pinned || false };
        });
        mappedFriends.sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0));
        setFriends(mappedFriends);
      } else { setFriends([]); }
    }
  };

  // ================= 2. 消息监听与发送 =================
  useEffect(() => {
    if (!session || !activeChat) { setMessages([]); return; }
    setMessages([]);
    if (channelRef.current) { supabase.removeChannel(channelRef.current); channelRef.current = null; }

    if (activeChat.type === 'ai') {
      supabase.from('messages').select('role, content').eq('character_id', activeChat.data.id).eq('user_id', session.user.id).order('created_at').then(({ data }) => {
        let msgs = (data || []).map(m => ({ role: m.role, content: m.content, isMe: m.role === 'user', isImage: m.content.includes('[图片]') }));
        const hasSpoken = sessionStorage.getItem('guide_spoken');
        if (!hasSpoken && activeChat.data.name === "星火异人") {
          const welcome = "你好呀，我是星火异人！欢迎来到亲连。你可以点击左下角的「唤醒 AI」克隆亲人性格，或者输入 6 位 ID 加好友。当好友不在线时，可以使用「AI 代聊」。今天想聊点什么？";
          const greetings = ["我是星火异人，今天过得怎么样？", "又见面啦，今天想聊点什么？", "嗨，我是星火，随时为你服务哦！"];
          msgs.push({ role: "assistant", content: !hasSpoken && msgs.length === 0 ? welcome : greetings[Math.floor(Math.random() * greetings.length)], isMe: false, isImage: false });
          sessionStorage.setItem('guide_spoken', 'true');
        }
        setMessages(msgs);
      });
    } else if (activeChat.type === 'friend') {
      if (chatMode === 'human') {
        supabase.from('direct_messages').select('*').or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${activeChat.data.user_id}),and(sender_id.eq.${activeChat.data.user_id},receiver_id.eq.${session.user.id})`).order('created_at').then(({ data }) => {
            if (data) setMessages(data.map(m => ({ role: m.sender_id === session.user.id ? 'user' : 'assistant', content: m.content, isMe: m.sender_id === session.user.id, isImage: m.content.includes('[图片]') })));
        });
        const roomName = [session.user.id, activeChat.data.user_id].sort().join('-');
        const channel = supabase.channel(`chat_${roomName}`);
        channel.on('broadcast', { event: 'new_message' }, (payload) => {
          const newMsg = payload.payload;
          if (newMsg.sender_id !== session.user.id) setMessages(prev => [...prev, { role: 'assistant', content: newMsg.content, isMe: false, isImage: newMsg.content.includes('[图片]') }]);
        }).subscribe();
        channelRef.current = channel;
      } else {
        setMessages([{ role: 'assistant', content: `[AI模式] 已同步对方档案和聊天上下文。`, isMe: false, isImage: false }]);
      }
    }
  }, [activeChat, chatMode, session]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);
  useEffect(() => { setIdleTime(0); }, [messages, activeChat]);

  useEffect(() => {
    if (!activeChat || loading) return; 
    const timer = setInterval(() => {
      setIdleTime(prev => {
        const newTime = prev + 1;
        if (newTime >= 60) { triggerActiveMessage(); return 0; }
        return newTime;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeChat, loading, messages]);

  const triggerActiveMessage = async () => {
    if (!activeChat) return;
    
    // 真人直连模式绝对不主动触发
    if (activeChat.type === 'friend' && chatMode === 'human') return;

    // 连续 4 条 AI 发的，就不发了
    let consecutiveAiMsgs = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') consecutiveAiMsgs++;
      else break;
    }
    if (consecutiveAiMsgs >= 4) return;

    setLoading(true);
    const prompts = [
      "假装刚睡醒或者刚忙完，迷糊地问候一下对方。直接输出内容，不超过20字。",
      "突然想到一件生活中的小事（比如吃饭、天气、好玩的），直接跟对方分享一下。不超过20字。",
      "随便发一句简短的话试探一下对方在不在，或者发个颜文字。不超过15字。",
      "关心一下对方是不是在忙，表达一下想念。不超过20字。"
    ];
    const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];

    const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: randomPrompt }], persona: activeChat.data.persona_prompt || activeChat.data.ai_prompt || "", currentTime: new Date().toLocaleString() }) });
    const data = await res.json();
    
    const splitReplies = data.reply.split(/[|｜]|(?<=[。！？!?])/g).filter((s: string) => s.trim() && s !== '|');
    for (let i = 0; i < splitReplies.length; i++) {
      const waitTime = Math.min(splitReplies[i].length * 150, 4000) + 500;
      setTimeout(() => {
        setMessages(prev => [...prev, { role: "assistant", content: splitReplies[i], isMe: false }]);
        if (i === splitReplies.length - 1) setLoading(false);
      }, i * waitTime);
    }
    
    if (activeChat.type === 'ai') {
      await supabase.from('messages').insert([{ character_id: activeChat.data.id, user_id: session.user.id, role: "assistant", content: data.reply }]);
    } else {
      await supabase.from('direct_messages').insert([{ sender_id: activeChat.data.user_id, receiver_id: session.user.id, content: data.reply }]);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeChat || activeChat.type !== 'friend' || chatMode !== 'human') return;
    setLoading(true);
    const fileName = `${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from('chat_images').upload(fileName, file);
    if (!error) {
      const { data: { publicUrl } } = supabase.storage.from('chat_images').getPublicUrl(fileName);
      const imgMsg = `[图片]${publicUrl}`;
      setMessages(prev => [...prev, { role: 'user', content: imgMsg, isMe: true, isImage: true }]);
      
      await supabase.from('direct_messages').insert([{ sender_id: session.user.id, receiver_id: activeChat.data.user_id, content: imgMsg }]);
      if (channelRef.current) channelRef.current.send({ type: 'broadcast', event: 'new_message', payload: { content: imgMsg, sender_id: session.user.id } });
      
      // 发送推送通知
      fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          targetUserId: activeChat.data.user_id, 
          title: '收到新图片', 
          body: '对方给你发送了一张图片', 
          url: '/' 
        })
      }).catch(console.error);
    }
    setLoading(false);
  };

  const sendMessage = async () => {
    if (!input.trim() || loading || !session || !activeChat) return;

    if (activeChat.type === 'ai') {
      const newMsg = { role: "user", content: input };
      setMessages(prev => [...prev, { role: "user", content: input, isMe: true }]); 
      setInput(""); setLoading(true);
      await supabase.from('messages').insert([{ character_id: activeChat.data.id, user_id: session.user.id, role: "user", content: input }]);
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [...messages, newMsg], persona: activeChat.data.persona_prompt, currentTime: new Date().toLocaleString() }) });
      const data = await res.json();
      
      const splitReplies = data.reply.split(/[|｜]|(?<=[。！？!?])/g).filter((s: string) => s.trim() && s !== '|');
      for (let i = 0; i < splitReplies.length; i++) {
        const waitTime = Math.min(splitReplies[i].length * 150, 4000) + 500;
        setTimeout(() => {
          setMessages(prev => [...prev, { role: "assistant", content: splitReplies[i], isMe: false }]);
          if (i === splitReplies.length - 1) setLoading(false);
        }, i * waitTime);
      }
      await supabase.from('messages').insert([{ character_id: activeChat.data.id, user_id: session.user.id, role: "assistant", content: data.reply }]);
    } else if (activeChat.type === 'friend') {
      const msgContent = input;
      setInput(""); 
      if (chatMode === 'human') {
        setMessages(prev => [...prev, { role: 'user', content: msgContent, isMe: true }]);
        await supabase.from('direct_messages').insert([{ sender_id: session.user.id, receiver_id: activeChat.data.user_id, content: msgContent }]);
        if (channelRef.current) channelRef.current.send({ type: 'broadcast', event: 'new_message', payload: { content: msgContent, sender_id: session.user.id } });
        
        // 发送推送通知给对方
        fetch('/api/push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            targetUserId: activeChat.data.user_id, 
            title: `来自 ${myInfo?.display_name || '好友'} 的消息`, 
            body: msgContent, 
            url: '/' 
          })
        }).catch(console.error);
        
      } else {
        setMessages(prev => [...prev, { role: 'user', content: msgContent, isMe: true }]); 
        setLoading(true);
        const { data: historyData } = await supabase.from('direct_messages').select('*').or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${activeChat.data.user_id}),and(sender_id.eq.${activeChat.data.user_id},receiver_id.eq.${session.user.id})`).order('created_at').limit(20); 
        let contextMessages: { role: string; content: string }[] = [];
        if (historyData) contextMessages = historyData.map(m => ({ role: m.sender_id === session.user.id ? 'user' : 'assistant', content: m.content }));
        contextMessages.push({ role: 'user', content: msgContent });
        const aiPrompt = activeChat.data.ai_prompt || `你现在扮演我的好朋友【${activeChat.data.remark_name || activeChat.data.display_name}】。`;
        const myProfile = myInfo?.user_profile_prompt ? `\n【对方的自我档案】对方最近心情是${myInfo.user_mood}，MBTI是${myInfo.mbti}，方言习惯是${myInfo.user_dialect}。` : '';
        const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: contextMessages, persona: aiPrompt + myProfile, currentTime: new Date().toLocaleString() }) });
        const data = await res.json();
        
        const splitReplies = data.reply.split(/[|｜]|(?<=[。！？!?])/g).filter((s: string) => s.trim() && s !== '|');
        for (let i = 0; i < splitReplies.length; i++) {
          const waitTime = Math.min(splitReplies[i].length * 150, 4000) + 500;
          setTimeout(() => {
            setMessages(prev => [...prev, { role: "assistant", content: splitReplies[i], isMe: false }]);
            if (i === splitReplies.length - 1) setLoading(false);
          }, i * waitTime);
        }
      }
    }
  };

  // ... 省略操作函数部分（和之前完全一样）
const handleAuth = async () => {
  setAuthError(""); setAuthLoading(true);
  try {
    if (isLogin) { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw error; } 
    else {
      if (password !== confirmPassword) throw new Error("两次输入的密码不一致");
      const { error } = await supabase.auth.signUp({ email, password }); if (error) throw error; alert("注册成功！");
    }
  } catch (error: any) { setAuthError(error.message); }
  setAuthLoading(false);
};

const buildPrompt = (form: any) => {
  let prompt = `你现在扮演【${form.relation}】，名字叫【${form.name}】。`;
  prompt += `\n【性格特征】`;
  if (form.q1) prompt += `\n- 生病时：${form.q1}`;
  if (form.q2) prompt += `\n- 聊天习惯：${form.q2}`;
  if (form.q3) prompt += `\n- 没回消息时：${form.q3}`;
  if (form.q4) prompt += `\n- 口头禅：${form.q4}`;
  if (form.q5) prompt += `\n- 遇挫时：${form.q5}`;
  if (form.q6) prompt += `\n- 生气时：${form.q6}`;
  if (form.q7) prompt += `\n- 夸人：${form.q7}`;
  if (form.q8) prompt += `\n- 休闲：${form.q8}`;
  if (form.q9) prompt += `\n- 吵架求和：${form.q9}`;
  if (form.q10) prompt += `\n- 脾气：${form.q10}`;
  if (form.other) prompt += `\n【其他描述/强制模仿语料】${form.other}`;
  return prompt;
};

const saveCharacter = async () => {
  if (!aiForm.name.trim()) return alert("请填名字！");
  setSaving(true);
  const prompt = buildPrompt(aiForm);
  await supabase.from('characters').insert([{ user_id: session.user.id, name: aiForm.name, relation: aiForm.relation, persona_prompt: prompt }]);
  setSaving(false); setShowSettings(false); setAiForm({}); loadData();
};

const saveFriendAI = async () => {
  if (!friendAiForm.name.trim()) return alert("请填名字！");
  setSaving(true);
  const prompt = buildPrompt(friendAiForm);
  await supabase.from('friend_settings').upsert({ user_id: session.user.id, friend_id: activeChat.data.user_id, persona_prompt: prompt }, { onConflict: 'user_id,friend_id' });
  setActiveChat({ ...activeChat, data: { ...activeChat.data, ai_prompt: prompt } });
  setSaving(false); setShowFriendAI(false); alert("保存成功！");
};

const saveMyProfile = async () => {
  setSaving(true);
  let profile = `MBTI：${myForm.mbti}。方言：${myForm.dialect}。心情：${myForm.mood}。`;
  if (myForm.self_desc) profile += `\n【自我描述】${myForm.self_desc}`;
  await supabase.from('user_info').update({ mbti: myForm.mbti, user_mood: myForm.mood, user_dialect: myForm.dialect, user_profile_prompt: profile }).eq('user_id', session.user.id);
  setMyInfo({ ...myInfo, user_profile_prompt: profile });
  setSaving(false); setShowMyProfile(false); alert("我的档案已更新！");
};

const saveRemark = async () => {
  await supabase.from('friend_settings').upsert({ user_id: session.user.id, friend_id: activeChat.data.user_id, remark_name: remarkInput }, { onConflict: 'user_id,friend_id' });
  setActiveChat({ ...activeChat, data: { ...activeChat.data, remark_name: remarkInput } });
  setShowRemark(false); loadData();
};

const togglePin = async (friendId: string, currentPinState: boolean, e: React.MouseEvent) => {
  e.stopPropagation();
  await supabase.from('friend_settings').upsert({ user_id: session.user.id, friend_id: friendId, is_pinned: !currentPinState }, { onConflict: 'user_id,friend_id' });
  loadData();
};

const deleteFriend = async (friendId: string, e: React.MouseEvent) => {
  e.stopPropagation();
  if (!window.confirm("确定要解除好友关系并删除记录吗？")) return;
  await supabase.from('friendships').delete().or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${session.user.id})`);
  await supabase.from('friend_settings').delete().eq('user_id', session.user.id).eq('friend_id', friendId);
  await supabase.from('direct_messages').delete().or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${session.user.id})`);
  if (activeChat?.data?.user_id === friendId) { setActiveChat(null); setMessages([]); }
  loadData();
};

const handleExtract = async (isFriend: boolean) => {
  const log = isFriend ? friendChatLog : chatLog;
  if (!log.trim()) return alert("请先粘贴记录！");
  setExtracting(true);
  const res = await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatLog: log }) });
  const data = await res.json();
  if (data.persona) { 
    if (isFriend) setFriendAiForm((prev: any) => ({ ...prev, other: (prev.other || '') + '\n【最高优先级：必须严格模仿以下语气】\n' + data.persona }));
    else setAiForm((prev: any) => ({ ...prev, other: (prev.other || '') + '\n【最高优先级：必须严格模仿以下语气】\n' + data.persona }));
    alert("🎉 提取成功！已追加到描述中。"); 
  }
  setExtracting(false);
};

if (!session && !isLanding) {
  return (
    <main className="flex flex-col min-h-screen items-center justify-center relative overflow-hidden bg-[#f4f7fc] py-10 px-4">
      <div className="absolute top-[-10%] left-[-10%] w-[35rem] h-[35rem] bg-blue-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-50 pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[35rem] h-[35rem] bg-indigo-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-50 pointer-events-none"></div>

      <div className="relative z-10 bg-white/80 backdrop-blur-2xl p-8 md:p-10 rounded-[2rem] shadow-[0_8px_40px_rgb(0,0,0,0.06)] border border-white max-w-md w-full">
        <div className="text-center mb-8 flex flex-col items-center">
          <img src="/logo.png" alt="KinLink Logo" className="w-16 h-16 mb-4 object-contain drop-shadow-md" />
          <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight mb-2">亲连 KinLink</h1>
          <p className="text-gray-500 text-sm tracking-wide">连接时空，让陪伴没有距离</p>
        </div>
        
        {authError && <div className="bg-red-50 text-red-500 text-sm p-3 rounded-lg mb-6 text-center border border-red-100">{authError}</div>}
        
        <div className="space-y-4">
          <input type="email" placeholder="请输入邮箱地址" className="w-full bg-gray-50/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="password" placeholder="请输入密码" className="w-full bg-gray-50/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" value={password} onChange={(e) => setPassword(e.target.value)} />
          {!isLogin && (
            <input type="password" placeholder="请再次确认密码" className="w-full bg-gray-50/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          )}
          <button onClick={handleAuth} disabled={authLoading} className="w-full bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-xl font-bold transition-all shadow-lg shadow-blue-500/30 active:scale-[0.98]">
            {authLoading ? "处理中..." : (isLogin ? "进入星海" : "注册新账号")}
          </button>
        </div>
        
        <div className="mt-8 flex justify-between items-center text-sm text-gray-500 px-2">
          <p className="cursor-pointer hover:text-blue-600 transition-colors font-medium" onClick={() => setIsLogin(!isLogin)}>
            {isLogin ? "去注册" : "去登录"}
          </p>
          <p className="cursor-pointer hover:text-blue-600 transition-colors" onClick={() => setIsLanding(true)}>
            返回首页
          </p>
        </div>
      </div>
    </main>
  );
}

if (!session && isLanding) {
  return (
    <main className="flex flex-col min-h-screen items-center justify-center relative overflow-hidden bg-[#f4f7fc] font-sans px-4 py-10">
      <div className="absolute top-[-10%] left-[-10%] w-[40rem] h-[40rem] bg-blue-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-40 pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[40rem] h-[40rem] bg-indigo-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-40 pointer-events-none"></div>

      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-3xl">
        <div className="mb-6 md:mb-8 flex items-center gap-3 md:gap-4">
          <img src="/logo.png" alt="KinLink Logo" className="w-12 h-12 md:w-16 md:h-16 object-contain drop-shadow-lg" />
          <span className="text-3xl md:text-4xl font-extrabold text-gray-800 tracking-tighter">亲连 KinLink</span>
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold text-gray-900 mb-4 md:mb-6 leading-tight tracking-tight px-2">
          探索未至之境，<br className="hidden md:block"/>让思念有迹可循。
        </h1>
        <p className="text-base md:text-lg text-gray-500 mb-10 max-w-2xl leading-relaxed font-light px-4">
          融合大语言模型与实时通讯，为你和亲人打造专属的双模式数字羁绊。<br className="hidden md:block"/>
          无论何时何地，陪伴都在。
        </p>

        <button onClick={() => setIsLanding(false)} className="bg-blue-600 hover:bg-blue-700 text-white px-10 py-4 rounded-full text-lg font-bold transition-all shadow-[0_10px_40px_rgba(37,99,235,0.3)] hover:shadow-[0_10px_40px_rgba(37,99,235,0.5)] active:scale-95 flex items-center gap-3">
          开启羁绊 <span className="text-blue-200 text-xl">→</span>
        </button>

        <div className="mt-12 md:mt-16 flex flex-col md:flex-row gap-3 md:gap-5 text-sm text-gray-500 w-full md:w-auto px-6">
          <button onClick={() => setShowAboutProduct(true)} className="bg-white/60 backdrop-blur-sm border border-white px-6 py-3 rounded-full hover:bg-white transition-colors shadow-sm font-medium w-full md:w-auto">关于产品</button>
          <button onClick={() => setShowAboutUs(true)} className="bg-white/60 backdrop-blur-sm border border-white px-6 py-3 rounded-full hover:bg-white transition-colors shadow-sm font-medium w-full md:w-auto">关于我们</button>
        </div>
      </div>

      {showAboutProduct && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[2rem] p-6 md:p-8 max-w-lg w-full shadow-2xl relative animate-in zoom-in-95 max-h-[85vh] overflow-y-auto">
            <button onClick={() => setShowAboutProduct(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-800 bg-gray-100 rounded-full w-8 h-8 flex items-center justify-center">✕</button>
            <h2 className="text-2xl font-bold mb-4 text-gray-800">关于产品</h2>
            <div className="text-gray-600 space-y-4 text-sm leading-relaxed">
              <p><strong className="text-gray-800">亲连 KinLink</strong> 是一个致力于打破时空界限的数字陪伴平台。</p>
              <p>我们融合了先进的大语言模型与实时通讯技术，为你提供两种维度的连接：</p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong className="text-blue-600">灵魂克隆</strong>：通过一键解析聊天记录，精准提取你或亲人朋友的口吻、性格与专属回忆。</li>
                <li><strong className="text-blue-600">双模式无缝切换</strong>：Ta 在线时，你们可以极速直连；Ta 忙碌或离线时，随时唤醒基于 Ta 人格打造的“AI 替身”继续陪伴。</li>
              </ul>
              <p>让距离不再是亲情的阻碍，让每一份思念都能得到回音。</p>
            </div>
          </div>
        </div>
      )}

      {showAboutUs && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[2rem] p-6 md:p-8 max-w-lg w-full shadow-2xl relative animate-in zoom-in-95 max-h-[85vh] overflow-y-auto">
            <button onClick={() => setShowAboutUs(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-800 bg-gray-100 rounded-full w-8 h-8 flex items-center justify-center">✕</button>
            <h2 className="text-2xl font-bold mb-6 text-gray-800">关于我们</h2>
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2"><span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>项目背景</h3>
                <p className="text-gray-800 text-sm font-medium">本网页由北京邮电大学雏雁计划项目组“亲连KinLink”开发而成。</p>
                <p className="text-gray-500 text-xs mt-1">由项目主要成员提供思路，Deepseek 辅助完成。</p>
              </div>
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>核心团队</h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-2">
                  <div><span className="text-[11px] text-gray-400 block mb-1">项目负责人</span><p className="font-bold text-gray-800 text-sm">星火异人</p></div>
                  <div><span className="text-[11px] text-gray-400 block mb-1">思路提供者</span><p className="font-bold text-gray-800 text-sm">星火异人 / 枕流</p></div>
                  <div><span className="text-[11px] text-gray-400 block mb-1">开发者</span><p className="font-bold text-gray-800 text-sm">星火异人 / 成嶋亮</p></div>
                  <div><span className="text-[11px] text-gray-400 block mb-1">项目成员</span><p className="font-bold text-gray-800 text-sm leading-tight">成嶋亮 / Anakin / haha哈哈哈hhh</p></div>
                </div>
              </div>
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2"><span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>技术支持平台</h3>
                <div className="flex flex-wrap gap-2">
                  {["Deepseek", "Netlify", "Supabase", "Github"].map(tech => (
                    <span key={tech} className="px-2 py-1 bg-blue-50 text-blue-600 rounded-md text-[11px] font-bold border border-blue-100">{tech}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

return (
  <div className="flex h-screen bg-[#f4f7fc] font-sans overflow-hidden">
    <div className={`${activeChat ? 'hidden md:flex' : 'flex'} w-full md:w-80 bg-white border-r border-gray-200/60 flex-col shadow-[4px_0_24px_rgba(0,0,0,0.02)] z-10 h-full`}>
      <div className="p-4 md:p-5 border-b border-gray-100 bg-gradient-to-b from-blue-50/50 to-white">
        <div className="flex items-center gap-2 mb-3 md:mb-4">
          <img src="/logo.png" alt="Logo" className="w-8 h-8 object-contain" />
          <h1 className="text-xl font-extrabold text-gray-800 tracking-tight">亲连 KinLink</h1>
        </div>
        <div className="bg-gradient-to-r from-blue-500 to-indigo-500 p-2.5 md:p-3 rounded-2xl flex justify-between items-center shadow-lg shadow-blue-500/20 text-white">
          <span className="text-xs font-medium opacity-90">我的专属 ID</span>
          <span className="font-bold text-base md:text-lg tracking-widest">{myInfo?.invite_code}</span>
        </div>
      </div>

      <div className="flex px-3 md:px-4 pt-2 pb-1 gap-2">
        <button onClick={() => setViewTab("chats")} className={`flex-1 py-2 md:py-2.5 rounded-xl text-sm font-bold transition-all ${viewTab === "chats" ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-50"}`}>💬 羁绊</button>
        <button onClick={() => setViewTab("inbox")} className={`flex-1 py-2 md:py-2.5 rounded-xl text-sm font-bold transition-all relative ${viewTab === "inbox" ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-50"}`}>
          📬 信箱 {requests.length > 0 && <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 md:p-3 space-y-1.5 md:space-y-2">
        {viewTab === "chats" && (
          <>
            {characters.map(c => (
               <div key={`ai-${c.id}`} onClick={() => { setActiveChat({ type: 'ai', data: c }); setChatMode('ai'); }} className={`group p-3 md:p-3.5 rounded-2xl cursor-pointer flex justify-between items-center transition-all ${activeChat?.data?.id === c.id ? "bg-white border border-blue-100 shadow-md" : "hover:bg-gray-50 border border-transparent"}`}>
                 <div className="flex items-center gap-3">
                   <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-gradient-to-tr from-purple-100 to-purple-200 text-purple-600 flex items-center justify-center font-bold text-base md:text-lg">{c.name.charAt(0)}</div>
                   <div><div className="font-bold text-gray-800 text-sm flex items-center gap-2">{c.name} <span className="text-[10px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded-md font-medium">AI</span></div><div className="text-xs text-gray-400 mt-0.5">{c.relation}</div></div>
                 </div>
               </div>
            ))}
            {friends.map(f => (
               <div key={`friend-${f.user_id}`} onClick={() => { setActiveChat({ type: 'friend', data: f }); setChatMode('human'); }} className={`group p-3 md:p-3.5 rounded-2xl cursor-pointer flex justify-between items-center transition-all ${activeChat?.data?.user_id === f.user_id ? "bg-white border border-blue-100 shadow-md" : "hover:bg-gray-50 border border-transparent"}`}>
                 <div className="flex items-center gap-3">
                   <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-gradient-to-tr from-blue-100 to-blue-200 text-blue-600 flex items-center justify-center font-bold text-base md:text-lg">{(f.remark_name || f.display_name).charAt(0)}</div>
                   <div><div className="font-bold text-gray-800 text-sm flex items-center gap-2">{f.remark_name || f.display_name} <span className={`w-2 h-2 rounded-full ${f.is_online ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-gray-300'}`}></span></div><div className="text-xs text-gray-400 mt-0.5">ID: {f.invite_code}</div></div>
                 </div>
                 <div className="flex items-center gap-1">
                   <button onClick={(e) => togglePin(f.user_id, !!f.is_pinned, e)} className={`text-sm p-1 ${f.is_pinned ? 'text-yellow-500' : 'text-gray-300 hover:text-yellow-500'}`}>★</button>
                   <button onClick={(e) => deleteFriend(f.user_id, e)} className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 p-1">💣</button>
                 </div>
               </div>
            ))}
          </>
        )}
        {viewTab === "inbox" && requests.map(r => (
           <div key={r.id} className="p-3 md:p-4 border border-blue-50 rounded-2xl mb-2 bg-white shadow-sm">
             <div className="text-sm mb-2 md:mb-3 text-gray-700"><span className="font-bold text-gray-900">{r.sender_name}</span> 请求加好友</div>
             <div className="flex gap-2"><button onClick={async () => { await supabase.from('friendships').update({ status: 'accepted' }).eq('id', r.id); loadData(); }} className="flex-1 bg-blue-500 text-white py-1.5 rounded-lg text-xs font-bold">同意</button><button onClick={async () => { await supabase.from('friendships').delete().eq('id', r.id); loadData(); }} className="flex-1 bg-gray-100 text-gray-600 py-1.5 rounded-lg text-xs font-medium">拒绝</button></div>
           </div>
        ))}
      </div>

      <div className="p-3 md:p-4 border-t border-gray-100 bg-white space-y-2">
        <div className="flex gap-2">
          <button onClick={() => setShowSettings(true)} className="flex-1 py-2.5 bg-gray-900 text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-95">+ 唤醒 AI</button>
          <button onClick={() => setShowAddFriend(true)} className="flex-1 py-2.5 bg-blue-100 text-blue-700 rounded-xl text-xs font-bold transition-all active:scale-95">+ 加好友</button>
        </div>
        <button onClick={() => setShowMyProfile(true)} className="w-full py-2.5 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-bold border border-indigo-100">⚙️ 我的档案</button>
        <button onClick={() => { supabase.auth.signOut(); setIsLanding(true); }} className="w-full py-2.5 bg-red-50 text-red-500 rounded-xl text-xs font-bold border border-red-100">退出登录</button>
      </div>
    </div>

    <div className={`${activeChat ? 'flex' : 'hidden md:flex'} flex-1 flex-col relative bg-gradient-to-br from-[#f8fbff] to-[#f0f5fa] h-full`}>
      {activeChat ? (
        <>
          <header className="bg-white/80 backdrop-blur-xl px-4 md:px-6 py-3 md:py-4 border-b flex justify-between items-center sticky top-0 z-10">
             <div className="flex items-center gap-2 md:gap-3">
               <button onClick={() => setActiveChat(null)} className="md:hidden text-gray-500 text-xl font-bold px-1">←</button>
               <div>
                 <h2 className="font-extrabold text-gray-800 text-base md:text-lg flex items-center gap-2">
                   {activeChat.type === 'ai' ? activeChat.data.name : (activeChat.data.remark_name || activeChat.data.display_name)}
                 </h2>
                 {activeChat.type === 'friend' && <p className="text-[10px] md:text-xs text-gray-500 mt-0.5">{activeChat.data.is_online ? '当前在线' : '当前离线'}</p>}
               </div>
               {activeChat.type === 'friend' && (
                 <div className="flex bg-gray-100/80 rounded-lg md:rounded-xl p-0.5 md:p-1 ml-2 md:ml-6 border">
                   <button onClick={() => setChatMode('human')} className={`px-2 md:px-4 py-1 md:py-1.5 text-[11px] md:text-xs rounded md:rounded-lg transition-all ${chatMode === 'human' ? 'bg-white shadow-sm text-blue-600 font-bold' : 'text-gray-500'}`}>真人直连</button>
                   <button onClick={() => setChatMode('ai')} className={`px-2 md:px-4 py-1 md:py-1.5 text-[11px] md:text-xs rounded md:rounded-lg transition-all ${chatMode === 'ai' ? 'bg-white shadow-sm text-purple-600 font-bold' : 'text-gray-500'}`}>AI 代聊</button>
                 </div>
               )}
             </div>
             {activeChat.type === 'friend' && (
               <div className="flex gap-1.5 md:gap-2">
                 <button onClick={() => { setRemarkInput(activeChat.data.remark_name || ''); setShowRemark(true); }} className="text-[10px] md:text-xs bg-gray-100 text-gray-700 px-2 py-1 md:px-3 md:py-1.5 rounded-lg font-bold">✏️ 备注</button>
                 {chatMode === 'ai' && <button onClick={() => { setFriendAiForm({ name: activeChat.data.display_name, relation: "平辈/朋友", other: activeChat.data.ai_prompt || "" }); setShowFriendAI(true); }} className="text-[10px] md:text-xs bg-purple-100 text-purple-700 px-2 py-1 md:px-3 md:py-1.5 rounded-lg font-bold">⚙️ Ta的AI</button>}
               </div>
             )}
          </header>

          <div className="flex-1 overflow-y-auto p-3 md:p-6 space-y-4 md:space-y-6 scroll-smooth">
             {messages.length === 0 && <div className="text-center text-gray-400 mt-32"><div className="text-4xl mb-2 opacity-50">💌</div><p className="text-sm">这里还没有留下痕迹</p></div>}
             {messages.map((msg, i) => (
               <div key={i} className={`flex ${msg.isMe ? "justify-end" : "justify-start"} mb-2`}>
                 {!msg.isMe && (
                   <div className={`w-7 h-7 md:w-8 md:h-8 rounded-full flex-shrink-0 mr-2 md:mr-3 flex items-center justify-center text-white text-[10px] md:text-xs font-bold ${activeChat.type === 'ai' ? 'bg-gradient-to-tr from-purple-400 to-purple-500' : 'bg-gradient-to-tr from-blue-400 to-blue-500'}`}>
                     {(activeChat.data.name || activeChat.data.remark_name || activeChat.data.display_name).charAt(0)}
                   </div>
                 )}
                 <div className={`max-w-[85%] md:max-w-[65%] px-4 py-3 md:px-5 md:py-3.5 rounded-2xl shadow-sm text-[14px] md:text-[15px] leading-relaxed ${msg.isMe ? "bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-br-sm" : "bg-white text-gray-700 border border-gray-100 rounded-bl-sm"}`}>
                   {msg.isImage ? (
                     <img src={msg.content.replace('[图片]', '')} alt="img" className="max-w-full rounded-lg" />
                   ) : (
                     <div className="prose prose-sm prose-blue max-w-none text-inherit">
                       <ReactMarkdown>{msg.content}</ReactMarkdown>
                     </div>
                   )}
                 </div>
               </div>
             ))}
             {loading && (
               <div className="flex justify-start">
                 <div className="w-7 h-7 md:w-8 md:h-8 rounded-full flex-shrink-0 mr-2 md:mr-3 bg-gray-200 flex items-center justify-center text-gray-500 text-[10px] md:text-xs font-bold">...</div>
                 <div className="bg-white border rounded-2xl rounded-bl-sm px-4 py-3 md:px-5 md:py-4 shadow-sm flex items-center gap-1.5"><div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div><div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-100"></div><div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-200"></div></div>
               </div>
             )}
             <div ref={messagesEndRef} />
          </div>

          <div className="p-3 md:p-5 bg-white/60 backdrop-blur-md border-t border-gray-100 pb-safe">
            <div className="flex gap-2 md:gap-3 max-w-4xl mx-auto">
              {activeChat.type === 'friend' && chatMode === 'human' && (
                <label className="cursor-pointer bg-white border border-gray-200 p-3 md:p-4 rounded-xl flex items-center justify-center hover:bg-gray-50">
                  📷 <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              )}
              
              <input 
                className="flex-1 bg-white border border-gray-200 p-3 md:p-4 rounded-xl md:rounded-2xl outline-none focus:ring-2 focus:ring-blue-400 text-sm shadow-sm text-gray-900 placeholder-gray-500" 
                placeholder={chatMode === 'ai' && activeChat.type === 'friend' ? `AI 代聊中...` : `对 ${activeChat.data.name || activeChat.data.remark_name || activeChat.data.display_name} 说点什么...`} 
                value={input} 
                onChange={e => setInput(e.target.value)} 
                onKeyDown={e => e.key === "Enter" && sendMessage()} 
              />
              <button onClick={sendMessage} className="bg-blue-600 hover:bg-blue-700 text-white px-5 md:px-8 rounded-xl md:rounded-2xl font-bold shadow-lg">发送</button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-6 text-center">
          <img src="/logo.png" alt="Logo" className="w-16 h-16 md:w-20 md:h-20 object-contain opacity-20 mb-4 grayscale" />
          <p className="text-sm font-medium">从左侧选择一位羁绊，倾听彼此的声音。</p>
        </div>
      )}
    </div>
      {showRemark && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 md:p-8 rounded-3xl w-full max-w-sm shadow-2xl">
            <h2 className="text-xl font-bold mb-4 text-gray-800">修改备注</h2>
            <input className="w-full border p-3 rounded-xl mb-4 text-gray-900 focus:ring-2 focus:ring-blue-400 outline-none" value={remarkInput} onChange={e => setRemarkInput(e.target.value)} placeholder="输入专属备注..." />
            <div className="flex gap-2">
              <button onClick={() => setShowRemark(false)} className="flex-1 py-2.5 bg-gray-100 rounded-xl font-bold text-gray-600">取消</button>
              <button onClick={saveRemark} className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg">保存</button>
            </div>
          </div>
        </div>
      )}

      {showAddFriend && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 md:p-8 rounded-3xl w-full max-w-sm shadow-2xl">
            <h2 className="text-xl font-bold mb-4 text-center text-gray-800">添加新羁绊</h2>
            <input className="w-full border p-3 md:p-4 rounded-xl mb-4 text-center tracking-widest text-2xl font-bold text-gray-900 bg-gray-50 outline-none" placeholder="输入 6 位 ID" value={searchCode} onChange={e => setSearchCode(e.target.value)} maxLength={6} />
            <div className="flex gap-2 md:gap-3">
              <button onClick={() => setShowAddFriend(false)} className="flex-1 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-bold">取消</button>
              <button onClick={async () => {
                 if (searchCode.length !== 6) return alert("请输入 6 位 ID");
                 const { data: target } = await supabase.from('user_info').select('user_id').eq('invite_code', searchCode).single();
                 if (!target) return alert("找不到该用户");
                 await supabase.from('friendships').insert([{ sender_id: session.user.id, receiver_id: target.user_id }]);
                 alert("🎉 申请已发送！"); setShowAddFriend(false); setSearchCode("");
              }} className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg">发送</button>
            </div>
          </div>
        </div>
      )}

      {showMyProfile && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-2 md:p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 md:p-8 shadow-2xl">
            <h2 className="text-xl md:text-2xl font-extrabold mb-6 text-gray-800 flex items-center gap-2"><span className="text-indigo-500">⚙️</span> 我的专属档案</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">MBTI</label><input className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900" placeholder="如: INFP" value={myForm.mbti} onChange={e => setMyForm({...myForm, mbti: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">方言/口癖</label><input className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900" placeholder="如: 东北话" value={myForm.dialect} onChange={e => setMyForm({...myForm, dialect: e.target.value})} /></div>
            </div>
            <div className="mb-6"><label className="text-xs font-bold text-gray-500 mb-1 block">当前心情</label><input className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900" placeholder="如: 压力大，需要安慰" value={myForm.mood} onChange={e => setMyForm({...myForm, mood: e.target.value})} /></div>
            <div className="mb-8"><label className="text-xs font-bold text-gray-500 mb-1 block">自我描述</label><textarea className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900" rows={3} placeholder="告诉别人的 AI，你是个什么样的人..." value={myForm.self_desc} onChange={e => setMyForm({...myForm, self_desc: e.target.value})} /></div>
            <div className="flex justify-end gap-3"><button onClick={() => setShowMyProfile(false)} className="px-6 py-3 text-gray-500 font-bold">取消</button><button onClick={saveMyProfile} className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg">保存档案</button></div>
          </div>
        </div>
      )}

      {(showSettings || showFriendAI) && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-2 md:p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 md:p-8 shadow-2xl">
            <h2 className="text-xl md:text-2xl font-extrabold mb-6 text-gray-800">{showSettings ? "唤醒新的陪伴者" : `设定 ${activeChat?.data?.display_name} 的 AI`}</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">姓名/称呼*</label><input className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900" value={showSettings ? aiForm.name : friendAiForm.name} onChange={e => showSettings ? setAiForm({...aiForm, name: e.target.value}) : setFriendAiForm({...friendAiForm, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">关系</label><select className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900" value={showSettings ? aiForm.relation : friendAiForm.relation} onChange={e => showSettings ? setAiForm({...aiForm, relation: e.target.value}) : setFriendAiForm({...friendAiForm, relation: e.target.value})}><option>长辈</option><option>伴侣</option><option>子女</option><option>平辈/朋友</option></select></div>
            </div>

            <QuestionForm 
              data={showSettings ? aiForm : friendAiForm} 
              onChange={(newData) => {
                if (showSettings) setAiForm(newData);
                else setFriendAiForm(newData);
              }} 
            />

            <div className="bg-blue-50 p-4 rounded-xl mb-6">
              <label className="text-sm font-bold text-blue-700 block mb-2">📝 其他补充描述（可粘贴记录提取）</label>
              <textarea className="w-full border p-3 rounded-xl bg-white text-gray-900 mb-2" rows={2} value={showSettings ? aiForm.other : friendAiForm.other} onChange={e => showSettings ? setAiForm({...aiForm, other: e.target.value}) : setFriendAiForm({...friendAiForm, other: e.target.value})} />
              <button onClick={() => handleExtract(!showSettings)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold">🪄 一键提取</button>
            </div>

            <div className="flex justify-end gap-3"><button onClick={() => { setShowSettings(false); setShowFriendAI(false); }} className="px-6 py-3 text-gray-500 font-bold">取消</button><button onClick={showSettings ? saveCharacter : saveFriendAI} className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg">保存</button></div>
          </div>
        </div>
      )}
    </div>
  );
}