"use client";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLogin, setIsLogin] = useState(true); // 切换登录/注册
  const [authError, setAuthError] = useState("");

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [persona, setPersona] = useState("你现在扮演我的亲人。");
  const [showSettings, setShowSettings] = useState(false);
  const [saving, setSaving] = useState(false);

  // 1. 监听登录状态
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  // 2. 登录后加载该用户的专属设定
  useEffect(() => {
    if (!session) return;
    async function loadPersona() {
      const { data } = await supabase
        .from('profiles')
        .select('persona_prompt')
        .eq('user_id', session.user.id) // 关键：只查自己的
        .single();
      
      if (data && data.persona_prompt) {
        setPersona(data.persona_prompt);
      }
    }
    loadPersona();
  }, [session]);

  // 3. 处理登录/注册
  const handleAuth = async () => {
    setAuthError("");
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        alert("注册成功！已自动登录。");
      }
    } catch (error: any) {
      setAuthError(error.message);
    }
  };

  // 4. 保存设定到数据库
  const savePersonaToDB = async () => {
    setSaving(true);
    // 检查之前有没有存过，有就更新，没有就插入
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

  const sendMessage = async () => {
    if (!input.trim()) return;
    const newMessages = [...messages, { role: "user", content: input }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages, persona }),
      });
      const data = await res.json();
      setMessages([...newMessages, { role: "assistant", content: data.reply }]);
    } catch (error) {
      console.error(error);
    }
    setLoading(false);
  };

  // === 页面渲染 ===

  // 如果没登录，显示登录/注册框
  if (!session) {
    return (
      <main className="flex flex-col h-screen items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-xl shadow-lg w-96">
          <h1 className="text-2xl font-bold text-center mb-6">亲连 KinLink</h1>
          {authError && <div className="text-red-500 text-sm mb-4">{authError}</div>}
          <input 
            type="email" placeholder="邮箱" 
            className="w-full border p-3 rounded mb-3" 
            value={email} onChange={(e) => setEmail(e.target.value)} 
          />
          <input 
            type="password" placeholder="密码" 
            className="w-full border p-3 rounded mb-4" 
            value={password} onChange={(e) => setPassword(e.target.value)} 
          />
          <button 
            onClick={handleAuth} 
            className="w-full bg-blue-500 text-white p-3 rounded font-bold mb-3"
          >
            {isLogin ? "登录" : "注册新账号"}
          </button>
          <p 
            className="text-center text-sm text-blue-500 cursor-pointer" 
            onClick={() => setIsLogin(!isLogin)}
          >
            {isLogin ? "没有账号？去注册" : "已有账号？去登录"}
          </p >
        </div>
      </main>
    );
  }

  // 如果登录了，显示聊天界面
  return (
    <main className="flex flex-col h-screen bg-gray-50 font-sans">
      <header className="bg-white shadow-sm py-4 px-6 flex justify-between items-center border-b">
        <h1 className="text-xl font-bold text-gray-800 tracking-wide">
          亲连 KinLink <span className="text-blue-500 font-normal text-sm ml-2">{session.user.email}</span>
        </h1>
        <div className="flex gap-3">
          <button 
            onClick={() => setShowSettings(!showSettings)}
            className="text-sm text-gray-500 hover:text-blue-500 border px-3 py-1 rounded-md transition"
          >
            ⚙️ 设定亲人性格
          </button>
          <button 
            onClick={() => supabase.auth.signOut()}
            className="text-sm text-red-400 hover:text-red-600 border border-red-200 px-3 py-1 rounded-md transition"
          >
            退出登录
          </button>
        </div>
      </header>

      {showSettings && (
        <div className="bg-blue-50 p-4 border-b">
          <div className="max-w-3xl mx-auto">
            <textarea
              className="w-full p-3 border border-blue-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-400 text-sm"
              rows={3}
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
            />
            <button 
              onClick={savePersonaToDB}
              disabled={saving}
              className="mt-3 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm transition disabled:opacity-50"
            >
              {saving ? "保存中..." : "💾 保存设定到云端"}
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 w-full max-w-3xl mx-auto flex flex-col gap-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-lg">你好呀，今天想聊点什么？</p >
          </div>
        )}
        
        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-5 py-3 shadow-sm ${
              msg.role === "user" ? "bg-blue-500 text-white rounded-br-none" : "bg-white text-gray-700 border border-gray-100 rounded-bl-none"
            }`}>
              {msg.content}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white border-t p-4 w-full">
        <div className="max-w-3xl mx-auto flex gap-3">
          <input
            className="flex-1 bg-gray-100 rounded-full px-6 py-3 outline-none focus:ring-2 focus:ring-blue-400 transition"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="输入你想说的话..."
          />
          <button
            className="bg-blue-500 hover:bg-blue-600 text-white px-8 py-3 rounded-full font-medium transition disabled:opacity-50"
            onClick={sendMessage}
            disabled={loading}
          >
            发送
          </button>
        </div>
      </div>
    </main>
  );
}