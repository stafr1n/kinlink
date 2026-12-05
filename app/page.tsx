"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLogin, setIsLogin] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [persona, setPersona] = useState("你现在扮演我的亲人。");
  const [showSettings, setShowSettings] = useState(false);
  const [saving, setSaving] = useState(false);

  // 自动滚动到底部
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // 监听登录状态
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  // 加载用户专属设定
  useEffect(() => {
    if (!session) return;
    async function loadPersona() {
      const { data } = await supabase
        .from('profiles')
        .select('persona_prompt')
        .eq('user_id', session.user.id)
        .single();
      
      if (data && data.persona_prompt) {
        setPersona(data.persona_prompt);
      }
    }
    loadPersona();
  }, [session]);

  // 处理登录/注册
  const handleAuth = async () => {
    setAuthError("");
    setAuthLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        alert("注册成功！如开启了邮箱验证，请去邮箱确认。");
      }
    } catch (error: any) {
      setAuthError(error.message);
    }
    setAuthLoading(false);
  };

  // 保存设定
  const savePersonaToDB = async () => {
    setSaving(true);
    const { data } = await supabase.from('profiles').select('id').eq('user_id', session.user.id).single();
    
    let error;
    if (data) {
      const res = await supabase.from('profiles').update({ persona_prompt: persona, updated_at: new Date() }).eq('user_id', session.user.id);
      error = res.error;
    } else {
      const res = await supabase.from('profiles').insert([{ user_id: session.user.id, persona_prompt: persona }]);
      error = res.error;
    }

    setSaving(false);
    if (error) alert("保存失败：" + error.message);
    else alert("🎉 设定已永久保存到云端！");
  };

  // 发送消息（包含时间获取）
  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const newMessages = [...messages, { role: "user", content: input }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    // 获取当前的本地时间和星期
    const now = new Date();
    const timeString = now.toLocaleString('zh-CN', { 
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // 发送时把 timeString 一起传给后端
        body: JSON.stringify({ messages: newMessages, persona, currentTime: timeString }),
      });
      const data = await res.json();
      setMessages([...newMessages, { role: "assistant", content: data.reply }]);
    } catch (error) {
      console.error(error);
    }
    setLoading(false);
  };

  // ================= 渲染：登录界面 =================
  if (!session) {
    return (
      <main className="flex flex-col h-screen items-center justify-center relative overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
        <div className="absolute top-[20%] right-[-10%] w-96 h-96 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>

        <div className="relative z-10 bg-white/70 backdrop-blur-xl p-10 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50 w-full max-w-md mx-4">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 mb-2">
              亲连 KinLink
            </h1>
            <p className="text-gray-500 text-sm">让距离不再是亲情的阻碍</p >
          </div>
          
          {authError && <div className="bg-red-50 text-red-500 text-sm p-3 rounded-lg mb-4 text-center">{authError}</div>}
          
          <div className="space-y-4">
            <input 
              type="email" placeholder="请输入邮箱" 
              className="w-full bg-white/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition-all" 
              value={email} onChange={(e) => setEmail(e.target.value)} 
            />
            <input 
              type="password" placeholder="请输入密码" 
              className="w-full bg-white/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition-all" 
              value={password} onChange={(e) => setPassword(e.target.value)} 
            />
            <button 
              onClick={handleAuth} 
              disabled={authLoading}
              className="w-full bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white p-4 rounded-xl font-bold shadow-lg shadow-blue-500/30 transition-all active:scale-[0.98] disabled:opacity-70"
            >
              {authLoading ? "处理中..." : (isLogin ? "立即登录" : "注册新账号")}
            </button>
          </div>
          
          <p 
            className="text-center text-sm text-gray-500 mt-6 cursor-pointer hover:text-blue-500 transition-colors" 
            onClick={() => setIsLogin(!isLogin)}
          >
            {isLogin ? "还没有账号？点击注册" : "已有账号？返回登录"}
          </p >
        </div>
      </main>
    );
  }

  // ================= 渲染：聊天界面 =================
  return (
    <main className="flex flex-col h-screen bg-gradient-to-b from-blue-50/50 to-indigo-50/50 font-sans">
      <header className="sticky top-0 z-20 bg-white/70 backdrop-blur-md border-b border-white/40 shadow-sm px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-500 flex items-center justify-center text-white font-bold shadow-md">
            AI
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-800">亲连 KinLink</h1>
            <p className="text-xs text-gray-500">{session.user.email}</p >
          </div>
        </div>
        
        <div className="flex gap-2">
          <button 
            onClick={() => setShowSettings(!showSettings)}
            className={`text-sm px-4 py-2 rounded-full transition-all flex items-center gap-2 ${
              showSettings ? "bg-blue-100 text-blue-600" : "bg-white text-gray-600 hover:bg-gray-50 shadow-sm border border-gray-100"
            }`}
          >
            ⚙️ <span className="hidden sm:inline">亲人设定</span>
          </button>
          <button 
            onClick={() => supabase.auth.signOut()}
            className="text-sm px-4 py-2 rounded-full bg-white text-red-500 shadow-sm border border-gray-100 hover:bg-red-50 transition-all"
          >
            退出
          </button>
        </div>
      </header>

      {showSettings && (
        <div className="bg-white/80 backdrop-blur-md border-b border-gray-100 p-4 shadow-inner animate-in slide-in-from-top-2">
          <div className="max-w-3xl mx-auto">
            <label className="block text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
              修改亲人的性格与口吻 (保存后永久生效)
            </label>
            <textarea
              className="w-full p-4 bg-gray-50/50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-400 text-sm resize-none transition-all"
              rows={3}
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
              placeholder="例如：你是我的外婆，说话很慈祥..."
            />
            <div className="flex justify-end mt-3">
              <button 
                onClick={savePersonaToDB}
                disabled={saving}
                className="bg-gray-900 hover:bg-black text-white px-6 py-2 rounded-lg text-sm font-medium transition-all active:scale-95 disabled:opacity-50"
              >
                {saving ? "保存中..." : "💾 保存设定"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 w-full max-w-3xl mx-auto flex flex-col gap-6 scroll-smooth">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 opacity-70">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
              <span className="text-3xl">👋</span>
            </div>
            <p className="text-lg font-medium">你好呀，今天想聊点什么？</p >
            <p className="text-sm mt-1">去右上角设定一下我，我会更像你的家人</p >
          </div>
        )}
        
        {messages.map((msg, index) => (
          <div key={index} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "assistant" && (
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-500 flex-shrink-0 flex items-center justify-center text-white text-xs shadow-sm">AI</div>
            )}
            <div className={`max-w-[75%] rounded-2xl px-5 py-3.5 shadow-sm text-[15px] leading-relaxed ${
              msg.role === "user" 
                ? "bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-br-sm" 
                : "bg-white/80 backdrop-blur-sm border border-white/50 text-gray-700 rounded-bl-sm"
            }`}>
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 justify-start">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-500 flex-shrink-0 flex items-center justify-center text-white text-xs shadow-sm">AI</div>
            <div className="bg-white/80 backdrop-blur-sm border border-white/50 rounded-2xl rounded-bl-sm px-5 py-4 shadow-sm flex items-center gap-1">
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce"></div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="w-full bg-gradient-to-t from-white via-white to-transparent pb-6 pt-2 px-4">
        <div className="max-w-3xl mx-auto relative flex items-center">
          <input
            className="w-full bg-white/90 backdrop-blur-xl border border-gray-200 shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-full pl-6 pr-16 py-4 outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all text-gray-700 placeholder-gray-400"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="输入你想说的话..."
            disabled={loading}
          />
          <button
            className="absolute right-2 top-2 bottom-2 bg-gray-900 hover:bg-black text-white w-12 h-12 rounded-full flex items-center justify-center transition-all disabled:opacity-50 disabled:hover:bg-gray-900 active:scale-90"
            onClick={sendMessage}
            disabled={loading || !input.trim()}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 ml-1">
              <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z" />
            </svg>
          </button>
        </div>
        <p className="text-center text-[11px] text-gray-400 mt-3 font-medium">KinLink AI 可能会犯错，请把它当成辅助陪伴工具。</p >
      </div>
    </main>
  );
}