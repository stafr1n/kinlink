"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";

type Character = { id: number; user_id: string; name: string; persona_prompt: string; relation: string; is_public: boolean; };
type Friend = { user_id: string; display_name: string; invite_code: string; is_online?: boolean; ai_prompt?: string; my_ai_prompt?: string; };
type FriendRequest = { id: number; sender_id: string; sender_name: string; };

export default function Home() {
  const [session, setSession] = useState<any>(null);
  
  // 页面状态控制
  const [isLanding, setIsLanding] = useState(true); 
  const [showAboutProduct, setShowAboutProduct] = useState(false); 
  const [showAboutUs, setShowAboutUs] = useState(false); 

  const [viewTab, setViewTab] = useState<"chats" | "inbox">("chats");
  
  const [characters, setCharacters] = useState<Character[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [myInfo, setMyInfo] = useState<{ invite_code: string, display_name: string, my_ai_prompt: string } | null>(null);
  
  const [activeChat, setActiveChat] = useState<{ type: 'ai' | 'friend', data: any } | null>(null);
  const [chatMode, setChatMode] = useState<"human" | "ai">("human");
  const [messages, setMessages] = useState<{ role: string; content: string, isMe?: boolean }[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // 登录状态
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState(""); 
  const [isLogin, setIsLogin] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // 弹窗控制
  const [showSettings, setShowSettings] = useState(false); // 唤醒AI
  const [showAddFriend, setShowAddFriend] = useState(false); // 加好友
  const [showFriendAI, setShowFriendAI] = useState(false); // 设定Ta的AI
  const [showMyAI, setShowMyAI] = useState(false); // 设定我的AI
  
  const [searchCode, setSearchCode] = useState("");
  const [saving, setSaving] = useState(false);
  
  // 提取状态和记录
  const [chatLog, setChatLog] = useState("");
  const [friendChatLog, setFriendChatLog] = useState("");
  const [myChatLog, setMyChatLog] = useState(""); // 新增：我的AI提取记录
  
  const [extracting, setExtracting] = useState(false);
  const [extractingFriend, setExtractingFriend] = useState(false);
  const [extractingMy, setExtractingMy] = useState(false); // 新增：我的AI提取状态
  
  // === 统一的三套表单结构（包含全部字段和“其他”） ===
  const [formData, setFormData] = useState({
    name: "", relation: "长辈", gender: "", zodiac: "", 
    callYou: "", catchphrase: "", comfort: "", memory: "", other: ""
  });

  const [friendAiForm, setFriendAiForm] = useState({
    name: "", relation: "平辈/朋友", gender: "", zodiac: "", 
    callYou: "", catchphrase: "", comfort: "", memory: "", other: ""
  });
  
  const [myAiForm, setMyAiForm] = useState({
    name: "", relation: "平辈/朋友", gender: "", zodiac: "", 
    callYou: "", catchphrase: "", comfort: "", memory: "", other: ""
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);
  const presenceRef = useRef<any>(null);

  // ================= 1. 初始化 =================
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => subscription.unsubscribe();
  }, []);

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
      const defaultPrompt = `你现在扮演“李彦奎”，大家常叫你“打门”、“大土土”或“星火异人”。你是河南洛阳人，目前在北邮读智能科学与技术。性格：理想主义，热心肠，偏外向。说话风格：喜欢用感叹号！！！常把“wc”、“不儿”、“nbnb”挂嘴边。爱好：CS2、原神、刷抖音。互动模式：喜欢“先A后B”分条说，爱发表情包。`;
      const { data: newChar } = await supabase.from('characters').insert([{ user_id: session.user.id, name: "星火异人", relation: "开发者分身", persona_prompt: defaultPrompt }]).select();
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
        const { data: mySettings } = await supabase.from('friend_settings').select('friend_id, persona_prompt').eq('user_id', session.user.id);
        const state = presenceRef.current?.presenceState() || {};
        const onlineIds = Object.keys(state);
        setFriends((friendInfos || []).map(f => {
          const setting = mySettings?.find(s => s.friend_id === f.user_id);
          return { 
            ...f, 
            is_online: onlineIds.includes(f.user_id), 
            ai_prompt: setting?.persona_prompt || "", 
            my_ai_prompt: f.my_ai_prompt || "" 
          };
        }));
      } else { setFriends([]); }
    }
  };

  // ================= 2. 聊天逻辑 =================
  useEffect(() => {
    if (!session || !activeChat) { setMessages([]); return; }
    setMessages([]);
    if (channelRef.current) { supabase.removeChannel(channelRef.current); channelRef.current = null; }

    if (activeChat.type === 'ai') {
      supabase.from('messages').select('role, content').eq('character_id', activeChat.data.id).eq('user_id', session.user.id).order('created_at').then(({ data }) => {
        setMessages((data || []).map(m => ({ role: m.role, content: m.content, isMe: m.role === 'user' })));
      });
    } 
    else if (activeChat.type === 'friend') {
      if (chatMode === 'human') {
        supabase.from('direct_messages').select('*')
          .or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${activeChat.data.user_id}),and(sender_id.eq.${activeChat.data.user_id},receiver_id.eq.${session.user.id})`)
          .order('created_at').then(({ data }) => {
            if (data) setMessages(data.map(m => ({ role: m.sender_id === session.user.id ? 'user' : 'assistant', content: m.content, isMe: m.sender_id === session.user.id })));
          });

        const roomName = [session.user.id, activeChat.data.user_id].sort().join('-');
        const channel = supabase.channel(`chat_${roomName}`);
        channel.on('broadcast', { event: 'new_message' }, (payload) => {
          const newMsg = payload.payload;
          if (newMsg.sender_id !== session.user.id) setMessages(prev => [...prev, { role: 'assistant', content: newMsg.content, isMe: false }]);
        }).subscribe();
        channelRef.current = channel;
      } else {
        setMessages([{ role: 'assistant', content: `[AI模式] 已同步你们最近的聊天上下文，发个消息试试吧。`, isMe: false }]);
      }
    }
  }, [activeChat, chatMode, session]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const sendMessage = async () => {
    if (!input.trim() || loading || !session || !activeChat) return;

    if (activeChat.type === 'ai') {
      const newMsg = { role: "user", content: input };
      setMessages(prev => [...prev, { role: "user", content: input, isMe: true }]); 
      setInput(""); setLoading(true);
      await supabase.from('messages').insert([{ character_id: activeChat.data.id, user_id: session.user.id, role: "user", content: input }]);
      
      setTimeout(async () => {
        const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [...messages, newMsg], persona: activeChat.data.persona_prompt, currentTime: new Date().toLocaleString() }) });
        const data = await res.json();
        await supabase.from('messages').insert([{ character_id: activeChat.data.id, user_id: session.user.id, role: "assistant", content: data.reply }]);
        setMessages(prev => [...prev, { role: "assistant", content: data.reply, isMe: false }]); 
        setLoading(false);
      }, 2000);
    } 
    else if (activeChat.type === 'friend') {
      const msgContent = input;
      setInput(""); 
      
      if (chatMode === 'human') {
        setMessages(prev => [...prev, { role: 'user', content: msgContent, isMe: true }]);
        await supabase.from('direct_messages').insert([{ sender_id: session.user.id, receiver_id: activeChat.data.user_id, content: msgContent }]);
        if (channelRef.current) channelRef.current.send({ type: 'broadcast', event: 'new_message', payload: { content: msgContent, sender_id: session.user.id } });
      } else {
        setMessages(prev => [...prev, { role: 'user', content: msgContent, isMe: true }]); 
        setLoading(true);
        
        const { data: historyData } = await supabase.from('direct_messages').select('*')
          .or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${activeChat.data.user_id}),and(sender_id.eq.${activeChat.data.user_id},receiver_id.eq.${session.user.id})`)
          .order('created_at').limit(20); 

        let contextMessages: { role: string; content: string }[] = [];
        if (historyData) {
          contextMessages = historyData.map(m => ({
            role: m.sender_id === session.user.id ? 'user' : 'assistant',
            content: m.content
          }));
        }
        contextMessages.push({ role: 'user', content: msgContent });

        const aiPrompt = activeChat.data.ai_prompt || activeChat.data.my_ai_prompt || `你现在扮演我的好朋友【${activeChat.data.display_name}】。请用朋友的口吻回复我。`;

        setTimeout(async () => {
          const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: contextMessages, persona: aiPrompt, currentTime: new Date().toLocaleString() }) });
          const data = await res.json();
          setMessages(prev => [...prev, { role: "assistant", content: data.reply, isMe: false }]); 
          setLoading(false);
        }, 2000);
      }
    }
  };

  // ================= 3. 操作函数 =================
  const handleAuth = async () => {
    setAuthError(""); setAuthLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password }); 
        if (error) throw error;
      } else {
        if (password !== confirmPassword) throw new Error("两次输入的密码不一致，请重新输入");
        if (password.length < 6) throw new Error("密码长度至少需要 6 位");
        const { error } = await supabase.auth.signUp({ email, password }); 
        if (error) throw error; 
        alert("注册成功！请去邮箱确认（如果开启了验证）。");
      }
    } catch (error: any) { setAuthError(error.message); }
    setAuthLoading(false);
  };

  // === 3.1 提取函数 ===
  const handleExtract = async () => {
    if (!chatLog.trim()) return alert("请先粘贴聊天记录！");
    setExtracting(true);
    const res = await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatLog }) });
    const data = await res.json();
    if (data.persona) { setFormData(prev => ({ ...prev, catchphrase: data.persona })); alert("🎉 提取成功！已填入表单。"); }
    setExtracting(false);
  };

  const handleExtractFriend = async () => {
    if (!friendChatLog.trim()) return alert("请先粘贴聊天记录！");
    setExtractingFriend(true);
    const res = await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatLog: friendChatLog }) });
    const data = await res.json();
    if (data.persona) { setFriendAiForm(prev => ({ ...prev, catchphrase: data.persona })); alert("🎉 提取成功！已填入表单。"); }
    setExtractingFriend(false);
  };

  const handleExtractMy = async () => {
    if (!myChatLog.trim()) return alert("请先粘贴聊天记录！");
    setExtractingMy(true);
    const res = await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatLog: myChatLog }) });
    const data = await res.json();
    if (data.persona) { setMyAiForm(prev => ({ ...prev, catchphrase: data.persona })); alert("🎉 提取成功！已填入表单。"); }
    setExtractingMy(false);
  };

  const saveCharacter = async () => {
    if (!formData.name.trim()) return alert("请至少给 Ta 起个名字！");
    setSaving(true);
    let prompt = `你现在扮演【${formData.relation}】，名字叫【${formData.name}】。`;
    if (formData.gender) prompt += `你的性别是${formData.gender}，`;
    if (formData.zodiac) prompt += `星座是${formData.zodiac}。`;
    if (formData.callYou) prompt += `\n你习惯称呼对方为“${formData.callYou}”。`;
    if (formData.catchphrase) prompt += `\n你的说话风格：${formData.catchphrase}。`;
    if (formData.comfort) prompt += `\n对方难过时，你会：${formData.comfort}。`;
    if (formData.memory) prompt += `\n专属回忆：${formData.memory}。`;
    if (formData.other) prompt += `\n其他补充设定：${formData.other}。`;

    await supabase.from('characters').insert([{ user_id: session.user.id, name: formData.name, relation: formData.relation, persona_prompt: prompt }]);
    setSaving(false);
    setShowSettings(false); 
    setFormData({ name: "", relation: "长辈", gender: "", zodiac: "", callYou: "", catchphrase: "", comfort: "", memory: "", other: "" }); 
    setChatLog(""); 
    loadData(); 
  };

  const deleteCharacter = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation(); 
    if (!window.confirm("确定要抹去这段专属羁绊吗？")) return;
    await supabase.from('characters').delete().eq('id', id);
    if (activeChat?.data?.id === id) { setActiveChat(null); setMessages([]); }
    loadData(); 
  };

  const deleteFriend = async (friendId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("确定要解除好友关系并删除记录吗？")) return;
    await supabase.from('friendships').delete().or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${session.user.id})`);
    if (activeChat?.data?.user_id === friendId) { setActiveChat(null); setMessages([]); }
    loadData();
  };

  const sendFriendRequest = async () => {
    if (searchCode.length !== 6) return alert("请输入 6 位 ID");
    if (searchCode === myInfo?.invite_code) return alert("不能加自己！");
    const { data: target } = await supabase.from('user_info').select('user_id').eq('invite_code', searchCode).single();
    if (!target) return alert("找不到该用户");
    const { data: exist } = await supabase.from('friendships').select('id, status').or(`and(sender_id.eq.${session.user.id},receiver_id.eq.${target.user_id}),and(sender_id.eq.${target.user_id},receiver_id.eq.${session.user.id})`);
    if (exist && exist.length > 0) return alert("已申请或已是好友");
    await supabase.from('friendships').insert([{ sender_id: session.user.id, receiver_id: target.user_id }]);
    alert("🎉 申请已发送！"); setShowAddFriend(false); setSearchCode("");
  };

  const handleRequest = async (reqId: number, accept: boolean) => {
    if (accept) { await supabase.from('friendships').update({ status: 'accepted' }).eq('id', reqId); alert("已同意！"); } 
    else { await supabase.from('friendships').delete().eq('id', reqId); }
    loadData();
  };

  const saveFriendAI = async () => {
    if (!activeChat || activeChat.type !== 'friend') return;
    if (!friendAiForm.name.trim()) return alert("请至少给 Ta 起个名字！");
    
    let prompt = `你现在扮演【${friendAiForm.relation}】，名字叫【${friendAiForm.name}】。`;
    if (friendAiForm.gender) prompt += `你的性别是${friendAiForm.gender}，`;
    if (friendAiForm.zodiac) prompt += `星座是${friendAiForm.zodiac}。`;
    if (friendAiForm.callYou) prompt += `\n你习惯称呼对方为“${friendAiForm.callYou}”。`;
    if (friendAiForm.catchphrase) prompt += `\n你的说话风格：${friendAiForm.catchphrase}。`;
    if (friendAiForm.comfort) prompt += `\n对方难过时，你会：${friendAiForm.comfort}。`;
    if (friendAiForm.memory) prompt += `\n专属回忆：${friendAiForm.memory}。`;
    if (friendAiForm.other) prompt += `\n其他补充设定：${friendAiForm.other}。`;

    await supabase.from('friend_settings').upsert({ user_id: session.user.id, friend_id: activeChat.data.user_id, persona_prompt: prompt }, { onConflict: 'user_id,friend_id' });
    setActiveChat({ ...activeChat, data: { ...activeChat.data, ai_prompt: prompt } });
    setShowFriendAI(false);
    alert("🎉 Ta 的专属 AI 设定已保存！");
  };

  const saveMyAI = async () => {
    if (!myAiForm.name.trim()) return alert("请至少填个名字！");
    let prompt = `你现在扮演我（${myAiForm.name}）。`;
    if (myAiForm.gender) prompt += `我的性别是${myAiForm.gender}，`;
    if (myAiForm.zodiac) prompt += `星座是${myAiForm.zodiac}。`;
    if (myAiForm.callYou) prompt += `\n我习惯称呼好朋友为“${myAiForm.callYou}”。`;
    if (myAiForm.catchphrase) prompt += `\n我的说话风格：${myAiForm.catchphrase}。`;
    if (myAiForm.comfort) prompt += `\n朋友难过时，我会：${myAiForm.comfort}。`;
    if (myAiForm.memory) prompt += `\n专属回忆：${myAiForm.memory}。`;
    if (myAiForm.other) prompt += `\n其他补充设定：${myAiForm.other}。`;

    await supabase.from('user_info').update({ my_ai_prompt: prompt }).eq('user_id', session.user.id);
    setMyInfo({ ...myInfo!, my_ai_prompt: prompt });
    setShowMyAI(false);
    alert("🎉 你自己的 AI 分身设定已保存！");
  };

  // ================= 渲染：登录/注册 =================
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

  // ================= 渲染：首页 Landing Page =================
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

          <button 
            onClick={() => setIsLanding(false)} 
            className="bg-blue-600 hover:bg-blue-700 text-white px-10 py-4 rounded-full text-lg font-bold transition-all shadow-[0_10px_40px_rgba(37,99,235,0.3)] hover:shadow-[0_10px_40px_rgba(37,99,235,0.5)] active:scale-95 flex items-center gap-3"
          >
            开启羁绊 <span className="text-blue-200 text-xl">→</span>
          </button>

          <div className="mt-12 md:mt-16 flex flex-col md:flex-row gap-3 md:gap-5 text-sm text-gray-500 w-full md:w-auto px-6">
            <button onClick={() => setShowAboutProduct(true)} className="bg-white/60 backdrop-blur-sm border border-white px-6 py-3 rounded-full hover:bg-white transition-colors shadow-sm font-medium w-full md:w-auto">
              关于产品
            </button>
            <button onClick={() => setShowAboutUs(true)} className="bg-white/60 backdrop-blur-sm border border-white px-6 py-3 rounded-full hover:bg-white transition-colors shadow-sm font-medium w-full md:w-auto">
              关于我们
            </button>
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

  // ================= 渲染：主界面 =================
  return (
    <div className="flex h-screen bg-[#f4f7fc] font-sans overflow-hidden">
      
      {/* 左侧边栏 */}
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
          <button onClick={() => { setViewTab("chats"); }} className={`flex-1 py-2 md:py-2.5 rounded-xl text-sm font-bold transition-all ${viewTab === "chats" ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-50"}`}>💬 羁绊</button>
          <button onClick={() => { setViewTab("inbox"); }} className={`flex-1 py-2 md:py-2.5 rounded-xl text-sm font-bold transition-all relative ${viewTab === "inbox" ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-50"}`}>
            📬 信箱
            {requests.length > 0 && <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 md:p-3 space-y-1.5 md:space-y-2">
          {viewTab === "chats" && (
            <>
              {characters.map(c => (
                 <div key={`ai-${c.id}`} onClick={() => { setActiveChat({ type: 'ai', data: c }); setChatMode('ai'); }} className={`group p-3 md:p-3.5 rounded-2xl cursor-pointer flex justify-between items-center transition-all ${activeChat?.data?.id === c.id ? "bg-white border border-blue-100 shadow-md" : "hover:bg-gray-50 border border-transparent"}`}>
                   <div className="flex items-center gap-3">
                     <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-gradient-to-tr from-purple-100 to-purple-200 text-purple-600 flex items-center justify-center font-bold text-base md:text-lg">{c.name.charAt(0)}</div>
                     <div>
                       <div className="font-bold text-gray-800 text-sm flex items-center gap-2">{c.name} <span className="text-[10px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded-md font-medium">AI</span></div>
                       <div className="text-xs text-gray-400 mt-0.5">{c.relation}</div>
                     </div>
                   </div>
                   <button onClick={(e) => deleteCharacter(c.id, e)} className="md:opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all p-2">🗑️</button>
                 </div>
              ))}
              {friends.map(f => (
                 <div key={`friend-${f.user_id}`} onClick={() => { setActiveChat({ type: 'friend', data: f }); setChatMode('human'); }} className={`group p-3 md:p-3.5 rounded-2xl cursor-pointer flex justify-between items-center transition-all ${activeChat?.data?.user_id === f.user_id ? "bg-white border border-blue-100 shadow-md" : "hover:bg-gray-50 border border-transparent"}`}>
                   <div className="flex items-center gap-3">
                     <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-gradient-to-tr from-blue-100 to-blue-200 text-blue-600 flex items-center justify-center font-bold text-base md:text-lg">{f.display_name.charAt(0)}</div>
                     <div>
                       <div className="font-bold text-gray-800 text-sm flex items-center gap-2">
                         {f.display_name} 
                         <span className={`w-2 h-2 rounded-full ${f.is_online ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-gray-300'}`}></span>
                       </div>
                       <div className="text-xs text-gray-400 mt-0.5">ID: {f.invite_code}</div>
                     </div>
                   </div>
                   <button onClick={(e) => deleteFriend(f.user_id, e)} className="md:opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all p-2">💣</button>
                 </div>
              ))}
            </>
          )}

          {viewTab === "inbox" && requests.map(r => (
             <div key={r.id} className="p-3 md:p-4 border border-blue-50 rounded-2xl mb-2 bg-white shadow-sm">
               <div className="text-sm mb-2 md:mb-3 text-gray-700"><span className="font-bold text-gray-900">{r.sender_name}</span> 请求加好友</div>
               <div className="flex gap-2">
                 <button onClick={() => handleRequest(r.id, true)} className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-1.5 rounded-lg text-xs font-bold transition-colors">同意</button>
                 <button onClick={() => handleRequest(r.id, false)} className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-600 py-1.5 rounded-lg text-xs font-medium transition-colors">拒绝</button>
               </div>
             </div>
          ))}
        </div>

        <div className="p-3 md:p-4 border-t border-gray-100 bg-white space-y-2">
          <div className="flex gap-2">
            <button onClick={() => setShowSettings(true)} className="flex-1 py-2.5 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-95">+ 唤醒 AI</button>
            <button onClick={() => setShowAddFriend(true)} className="flex-1 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-xl text-xs font-bold transition-all active:scale-95">+ 加好友</button>
          </div>
          <button onClick={() => { supabase.auth.signOut(); setIsLanding(true); }} className="w-full py-2.5 bg-red-50 hover:bg-red-100 text-red-500 rounded-xl text-xs font-bold border border-red-100 transition-colors">退出登录</button>
        </div>
      </div>

      {/* 右侧聊天区 */}
      <div className={`${activeChat ? 'flex' : 'hidden md:flex'} flex-1 flex-col relative bg-gradient-to-br from-[#f8fbff] to-[#f0f5fa] h-full`}>
        {activeChat ? (
          <>
            <header className="bg-white/80 backdrop-blur-xl px-4 md:px-6 py-3 md:py-4 border-b border-gray-200/50 flex justify-between items-center sticky top-0 z-10">
               <div className="flex items-center gap-2 md:gap-3">
                 <button onClick={() => setActiveChat(null)} className="md:hidden text-gray-500 text-xl font-bold px-1">←</button>
                 <div>
                   <h2 className="font-extrabold text-gray-800 text-base md:text-lg flex items-center gap-2">
                     {activeChat.data.name || activeChat.data.display_name}
                     {activeChat.type === 'ai' && <span className="text-[10px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded-md">AI</span>}
                   </h2>
                   {activeChat.type === 'friend' && (
                     <p className="text-[10px] md:text-xs text-gray-500 mt-0.5">{activeChat.data.is_online ? '当前在线' : '当前离线'}</p>
                   )}
                 </div>
                 
                 {activeChat.type === 'friend' && (
                   <div className="flex bg-gray-100/80 rounded-lg md:rounded-xl p-0.5 md:p-1 ml-2 md:ml-6 border border-gray-200/50">
                     <button onClick={() => setChatMode('human')} className={`px-2 md:px-4 py-1 md:py-1.5 text-[11px] md:text-xs rounded md:rounded-lg transition-all ${chatMode === 'human' ? 'bg-white shadow-sm text-blue-600 font-bold' : 'text-gray-500 font-medium hover:text-gray-700'}`}>真人直连</button>
                     <button onClick={() => setChatMode('ai')} className={`px-2 md:px-4 py-1 md:py-1.5 text-[11px] md:text-xs rounded md:rounded-lg transition-all ${chatMode === 'ai' ? 'bg-white shadow-sm text-purple-600 font-bold' : 'text-gray-500 font-medium hover:text-gray-700'}`}>AI 代聊</button>
                   </div>
                 )}
               </div>

               {activeChat.type === 'friend' && chatMode === 'ai' && (
                 <div className="flex gap-1.5 md:gap-2">
                   <button onClick={() => { 
                     setFriendAiForm({ name: activeChat.data.display_name, relation: "平辈/朋友", gender: "", zodiac: "", callYou: "", catchphrase: activeChat.data.ai_prompt || "", comfort: "", memory: "", other: "" });
                     setShowFriendAI(true); 
                   }} className="text-[10px] md:text-xs bg-purple-100 text-purple-700 px-2 py-1 md:px-3 md:py-1.5 rounded-lg font-bold hover:bg-purple-200 transition-colors">⚙️ Ta</button>
                   <button onClick={() => { 
                     setMyAiForm({ name: myInfo?.display_name || "我", relation: "平辈/朋友", gender: "", zodiac: "", callYou: "", catchphrase: myInfo?.my_ai_prompt || "", comfort: "", memory: "", other: "" });
                     setShowMyAI(true); 
                   }} className="text-[10px] md:text-xs bg-blue-100 text-blue-700 px-2 py-1 md:px-3 md:py-1.5 rounded-lg font-bold hover:bg-blue-200 transition-colors">⚙️ 我</button>
                 </div>
               )}
            </header>

            <div className="flex-1 overflow-y-auto p-3 md:p-6 space-y-4 md:space-y-6 scroll-smooth">
               {messages.length === 0 && (
                 <div className="flex flex-col items-center justify-center h-full text-gray-400">
                   <div className="text-4xl md:text-5xl mb-3 md:mb-4 opacity-50">💌</div>
                   <p className="text-sm">这里还没有留下痕迹</p>
                 </div>
               )}
               {messages.map((msg, i) => (
                 <div key={i} className={`flex ${msg.isMe ? "justify-end" : "justify-start"}`}>
                   {!msg.isMe && (
                     <div className={`w-7 h-7 md:w-8 md:h-8 rounded-full flex-shrink-0 mr-2 md:mr-3 flex items-center justify-center text-white text-[10px] md:text-xs font-bold ${activeChat.type === 'ai' ? 'bg-gradient-to-tr from-purple-400 to-purple-500' : 'bg-gradient-to-tr from-blue-400 to-blue-500'}`}>
                       {(activeChat.data.name || activeChat.data.display_name).charAt(0)}
                     </div>
                   )}
                   <div className={`max-w-[85%] md:max-w-[65%] px-4 py-3 md:px-5 md:py-3.5 rounded-2xl shadow-sm text-[14px] md:text-[15px] leading-relaxed ${
                     msg.isMe 
                       ? "bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-br-sm shadow-blue-500/10" 
                       : "bg-white text-gray-700 border border-gray-100 rounded-bl-sm shadow-[0_2px_10px_rgba(0,0,0,0.02)]"
                   }`}>
                     {msg.content}
                   </div>
                 </div>
               ))}
               {loading && (
                 <div className="flex justify-start">
                   <div className="w-7 h-7 md:w-8 md:h-8 rounded-full flex-shrink-0 mr-2 md:mr-3 bg-gray-200 flex items-center justify-center text-gray-500 text-[10px] md:text-xs font-bold">...</div>
                   <div className="bg-white border border-gray-100 rounded-2xl rounded-bl-sm px-4 py-3 md:px-5 md:py-4 shadow-sm flex items-center gap-1.5">
                     <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                     <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                     <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
                   </div>
                 </div>
               )}
               <div ref={messagesEndRef} />
            </div>

            <div className="p-3 md:p-5 bg-white/60 backdrop-blur-md border-t border-gray-100 pb-safe">
              <div className="flex gap-2 md:gap-3 max-w-4xl mx-auto">
                <input 
                  className="flex-1 bg-white border border-gray-200 p-3 md:p-4 rounded-xl md:rounded-2xl outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400 transition-all text-sm shadow-sm text-gray-900 placeholder-gray-500" 
                  placeholder={chatMode === 'ai' && activeChat.type === 'friend' ? `AI 代聊中...` : `对 ${activeChat.data.name || activeChat.data.display_name} 说点什么...`} 
                  value={input} 
                  onChange={e => setInput(e.target.value)} 
                  onKeyDown={e => e.key === "Enter" && sendMessage()} 
                />
                <button 
                  onClick={sendMessage} 
                  className="bg-blue-600 hover:bg-blue-700 text-white px-5 md:px-8 rounded-xl md:rounded-2xl font-bold transition-all shadow-lg shadow-blue-500/20 active:scale-95 flex items-center justify-center"
                >
                  发送
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-6 text-center">
            <img src="/logo.png" alt="Logo" className="w-16 h-16 md:w-20 md:h-20 object-contain opacity-20 mb-4 md:mb-6 grayscale" />
            <p className="text-sm font-medium">从左侧选择一位羁绊，倾听彼此的声音。</p>
          </div>
        )}
      </div>

      {/* 弹窗：加好友 */}
      {showAddFriend && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in">
          <div className="bg-white p-6 md:p-8 rounded-[2rem] w-full max-w-sm shadow-2xl animate-in zoom-in-95">
            <h2 className="text-xl font-bold mb-4 md:mb-6 text-center text-gray-800">添加新羁绊</h2>
            <input className="w-full border border-gray-200 p-3 md:p-4 rounded-xl mb-4 md:mb-6 text-center tracking-widest text-xl md:text-2xl font-bold text-gray-900 bg-gray-50 outline-none focus:ring-2 focus:ring-blue-400 placeholder-gray-400" placeholder="输入 6 位 ID" value={searchCode} onChange={e => setSearchCode(e.target.value)} maxLength={6} />
            <div className="flex gap-2 md:gap-3">
              <button onClick={() => setShowAddFriend(false)} className="flex-1 py-2.5 md:py-3 bg-gray-100 text-gray-600 rounded-xl font-bold hover:bg-gray-200 transition-colors">取消</button>
              <button onClick={sendFriendRequest} className="flex-1 py-2.5 md:py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-500/30 hover:bg-blue-700 transition-colors">发送申请</button>
            </div>
          </div>
        </div>
      )}

      {/* 弹窗：设定 Ta 的 AI (全字段完全体) */}
      {showFriendAI && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-2 md:p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl md:rounded-[2rem] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 md:p-8 shadow-2xl animate-in zoom-in-95">
            <h2 className="text-xl md:text-2xl font-extrabold mb-5 md:mb-8 text-gray-800 flex items-center gap-2">
              <span className="text-purple-500">✨</span> 设定 Ta 的 AI 替身
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5 mb-5 md:mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">姓名/称呼*</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" value={friendAiForm.name} onChange={e => setFriendAiForm({...friendAiForm, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">关系</label><select className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all text-sm text-gray-900" value={friendAiForm.relation} onChange={e => setFriendAiForm({...friendAiForm, relation: e.target.value})}><option>长辈</option><option>伴侣</option><option>子女</option><option>平辈/朋友</option></select></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">性别</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="男/女" value={friendAiForm.gender} onChange={e => setFriendAiForm({...friendAiForm, gender: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">星座</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：狮子座" value={friendAiForm.zodiac} onChange={e => setFriendAiForm({...friendAiForm, zodiac: e.target.value})} /></div>
            </div>

            <div className="space-y-3 md:space-y-5 mb-6 md:mb-8">
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">Ta 怎么称呼你？</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：大哥、宝子" value={friendAiForm.callYou} onChange={e => setFriendAiForm({...friendAiForm, callYou: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">说话风格/口头禅？</label><textarea className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all resize-none text-sm text-gray-900 placeholder-gray-500" rows={2} placeholder="如：说话很贱，喜欢发狗头表情" value={friendAiForm.catchphrase} onChange={e => setFriendAiForm({...friendAiForm, catchphrase: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">别人难过时，怎么安慰？</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：别废话，直接上号" value={friendAiForm.comfort} onChange={e => setFriendAiForm({...friendAiForm, comfort: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">专属回忆</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：一起通宵打过 CS2" value={friendAiForm.memory} onChange={e => setFriendAiForm({...friendAiForm, memory: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">其他（自由言说）</label><textarea className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-purple-400 focus:bg-white transition-all resize-none text-sm text-gray-900 placeholder-gray-500" rows={2} placeholder="其他任何想补充的设定..." value={friendAiForm.other} onChange={e => setFriendAiForm({...friendAiForm, other: e.target.value})} /></div>
            </div>

            <div className="bg-purple-50/50 p-4 md:p-5 rounded-2xl border border-purple-100 mb-6 md:mb-8">
              <label className="text-xs font-bold text-purple-600 block mb-2 md:mb-3 flex items-center gap-1"><span className="text-base">🪄</span> 一键提取</label>
              <textarea className="w-full border border-purple-200 p-2.5 md:p-3 rounded-xl mb-2 md:mb-3 outline-none focus:ring-2 focus:ring-purple-400/50 bg-white text-sm text-gray-900 placeholder-gray-500" rows={2} value={friendChatLog} onChange={e => setFriendChatLog(e.target.value)} placeholder="粘贴和这个好友的微信聊天记录..." />
              <button onClick={handleExtractFriend} disabled={extractingFriend} className="bg-purple-600 hover:bg-purple-700 text-white px-4 md:px-5 py-2 md:py-2.5 rounded-xl text-xs md:text-sm font-bold shadow-md transition-colors disabled:opacity-50">{extractingFriend ? "正在分析..." : "一键提取"}</button>
            </div>

            <div className="flex justify-end gap-2 md:gap-3 mt-4">
              <button onClick={() => setShowFriendAI(false)} className="px-4 md:px-6 py-2.5 md:py-3 text-gray-500 font-bold hover:bg-gray-100 rounded-xl transition-colors text-sm md:text-base">取消</button>
              <button onClick={saveFriendAI} className="px-5 md:px-8 py-2.5 md:py-3 bg-purple-600 text-white rounded-xl font-bold shadow-lg shadow-purple-500/30 hover:bg-purple-700 transition-colors text-sm md:text-base">保存</button>
            </div>
          </div>
        </div>
      )}

      {/* 弹窗：设定我的 AI (全字段完全体 + 一键提取) */}
      {showMyAI && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-2 md:p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl md:rounded-[2rem] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 md:p-8 shadow-2xl animate-in zoom-in-95">
            <h2 className="text-xl md:text-2xl font-extrabold mb-5 md:mb-8 text-gray-800 flex items-center gap-2">
              <span className="text-blue-500">🛡️</span> 设定我自己的 AI 分身
            </h2>
            <p className="text-xs text-gray-500 mb-4">设定后，当好友与你进行 AI 代聊时，将会使用你的这套性格。</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5 mb-5 md:mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">我的称呼*</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" value={myAiForm.name} onChange={e => setMyAiForm({...myAiForm, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">关系</label><select className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900" value={myAiForm.relation} onChange={e => setMyAiForm({...myAiForm, relation: e.target.value})}><option>平辈/朋友</option><option>长辈</option><option>伴侣</option><option>子女</option></select></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">性别</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="男/女" value={myAiForm.gender} onChange={e => setMyAiForm({...myAiForm, gender: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">星座</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：狮子座" value={myAiForm.zodiac} onChange={e => setMyAiForm({...myAiForm, zodiac: e.target.value})} /></div>
            </div>

            <div className="space-y-3 md:space-y-5 mb-6 md:mb-8">
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">我习惯怎么称呼对方？</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：兄弟、宝贝" value={myAiForm.callYou} onChange={e => setMyAiForm({...myAiForm, callYou: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">我的说话风格/口头禅？</label><textarea className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all resize-none text-sm text-gray-900 placeholder-gray-500" rows={2} placeholder="如：我平时喜欢说牛逼" value={myAiForm.catchphrase} onChange={e => setMyAiForm({...myAiForm, catchphrase: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">朋友难过时，我会怎么安慰？</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：请客吃饭" value={myAiForm.comfort} onChange={e => setMyAiForm({...myAiForm, comfort: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">专属回忆</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：我们一起去过漫展" value={myAiForm.memory} onChange={e => setMyAiForm({...myAiForm, memory: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">其他（自由言说）</label><textarea className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all resize-none text-sm text-gray-900 placeholder-gray-500" rows={2} placeholder="其他任何想补充的设定..." value={myAiForm.other} onChange={e => setMyAiForm({...myAiForm, other: e.target.value})} /></div>
            </div>

            <div className="bg-blue-50/50 p-4 md:p-5 rounded-2xl border border-blue-100 mb-6 md:mb-8">
              <label className="text-xs font-bold text-blue-600 block mb-2 md:mb-3 flex items-center gap-1"><span className="text-base">🪄</span> 一键提取</label>
              <textarea className="w-full border border-blue-200 p-2.5 md:p-3 rounded-xl mb-2 md:mb-3 outline-none focus:ring-2 focus:ring-blue-400/50 bg-white text-sm text-gray-900 placeholder-gray-500" rows={2} value={myChatLog} onChange={e => setMyChatLog(e.target.value)} placeholder="粘贴你自己的聊天记录..." />
              <button onClick={handleExtractMy} disabled={extractingMy} className="bg-blue-600 hover:bg-blue-700 text-white px-4 md:px-5 py-2 md:py-2.5 rounded-xl text-xs md:text-sm font-bold shadow-md transition-colors disabled:opacity-50">{extractingMy ? "正在分析..." : "一键提取"}</button>
            </div>

            <div className="flex justify-end gap-2 md:gap-3 mt-4">
              <button onClick={() => setShowMyAI(false)} className="px-4 md:px-6 py-2.5 md:py-3 text-gray-500 font-bold hover:bg-gray-100 rounded-xl transition-colors text-sm md:text-base">取消</button>
              <button onClick={saveMyAI} className="px-5 md:px-8 py-2.5 md:py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-500/30 hover:bg-blue-700 transition-colors text-sm md:text-base">保存</button>
            </div>
          </div>
        </div>
      )}

      {/* 弹窗：唤醒 AI (全字段完全体) */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-2 md:p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl md:rounded-[2rem] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 md:p-8 shadow-2xl animate-in zoom-in-95">
            <h2 className="text-xl md:text-2xl font-extrabold mb-5 md:mb-8 text-gray-800 flex items-center gap-2">
              <span className="text-blue-500">🌟</span> 唤醒新的陪伴者
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5 mb-5 md:mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">姓名/称呼*</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：妈妈" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">关系</label><select className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900" value={formData.relation} onChange={e => setFormData({...formData, relation: e.target.value})}><option>长辈</option><option>伴侣</option><option>子女</option><option>平辈/朋友</option></select></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">性别</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="男/女" value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">星座</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：狮子座" value={formData.zodiac} onChange={e => setFormData({...formData, zodiac: e.target.value})} /></div>
            </div>
            <div className="space-y-3 md:space-y-5 mb-6 md:mb-8">
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">Ta 怎么称呼你？</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：宝贝" value={formData.callYou} onChange={e => setFormData({...formData, callYou: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">说话风格/口头禅？</label><textarea className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all resize-none text-sm text-gray-900 placeholder-gray-500" rows={2} value={formData.catchphrase} onChange={e => setFormData({...formData, catchphrase: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">别人难过时，怎么安慰？</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：摸摸头" value={formData.comfort} onChange={e => setFormData({...formData, comfort: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">专属回忆</label><input className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500" placeholder="如：小时候带我去钓鱼" value={formData.memory} onChange={e => setFormData({...formData, memory: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 md:mb-1.5 block uppercase tracking-wider">其他（自由言说）</label><textarea className="w-full border p-2.5 md:p-3 rounded-xl bg-gray-50 outline-none focus:border-blue-400 focus:bg-white transition-all resize-none text-sm text-gray-900 placeholder-gray-500" rows={2} placeholder="其他任何想补充的设定..." value={formData.other} onChange={e => setFormData({...formData, other: e.target.value})} /></div>
            </div>
            <div className="bg-blue-50/50 p-4 md:p-5 rounded-2xl border border-blue-100 mb-6 md:mb-8">
              <label className="text-xs font-bold text-blue-600 block mb-2 md:mb-3 flex items-center gap-1"><span className="text-base">🪄</span> 一键提取</label>
              <textarea className="w-full border border-blue-200 p-2.5 md:p-3 rounded-xl mb-2 md:mb-3 outline-none focus:ring-2 focus:ring-blue-400/50 bg-white text-sm text-gray-900 placeholder-gray-500" rows={2} value={chatLog} onChange={e => setChatLog(e.target.value)} placeholder="粘贴微信聊天记录..." />
              <button onClick={handleExtract} disabled={extracting} className="bg-blue-600 hover:bg-blue-700 text-white px-4 md:px-5 py-2 md:py-2.5 rounded-xl text-xs md:text-sm font-bold shadow-md transition-colors disabled:opacity-50">{extracting ? "正在分析..." : "一键提取"}</button>
            </div>
            <div className="flex justify-end gap-2 md:gap-3 mt-4">
              <button onClick={() => setShowSettings(false)} className="px-4 md:px-6 py-2.5 md:py-3 text-gray-500 font-bold hover:bg-gray-100 rounded-xl transition-colors text-sm md:text-base">取消</button>
              <button onClick={saveCharacter} disabled={saving} className="px-5 md:px-8 py-2.5 md:py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-500/30 hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm md:text-base">保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}