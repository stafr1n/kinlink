"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";

type Character = {
  id: number;
  name: string;
  persona_prompt: string;
  relation: string;
  is_public: boolean;
};

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [activeChar, setActiveChar] = useState<Character | null>(null);
  
  // 聊天状态
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [loading, setLoading] = useState(false);

  // 登录/注册状态
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLogin, setIsLogin] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // 新建/编辑角色状态
  const [showSettings, setShowSettings] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [chatLog, setChatLog] = useState("");

  // 表单状态
  const [formData, setFormData] = useState({
    name: "", relation: "长辈", gender: "", zodiac: "", 
    callYou: "", catchphrase: "", comfort: "", memory: ""
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. 监听登录
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => subscription.unsubscribe();
  }, []);

  // 2. 登录后加载角色列表
  useEffect(() => {
    if (!session) return;
    loadCharacters();
  }, [session]);

  const loadCharacters = async () => {
    const { data } = await supabase.from('characters').select('*').order('created_at', { ascending: true });
    if (data && data.length > 0) {
      setCharacters(data);
      if (!activeChar) setActiveChar(data[0]); // 默认选中第一个
    }
  };

  // 3. 切换角色时加载聊天记录
  useEffect(() => {
    if (!activeChar) return;
    async function loadMessages() {
      const { data } = await supabase.from('messages').select('role, content').eq('character_id', activeChar!.id).order('created_at', { ascending: true });
      setMessages(data || []);
    }
    loadMessages();
  }, [activeChar]);

  // 滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // 4. 处理登录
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

  // 5. 处理一键提取
  const handleExtract = async () => {
    if (!chatLog.trim()) return alert("请先粘贴聊天记录！");
    setExtracting(true);
    const res = await fetch("/api/extract", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatLog }),
    });
    const data = await res.json();
    if (data.persona) {
      setFormData(prev => ({ ...prev, catchphrase: data.persona }));
      alert("🎉 提取成功！内容已填入下方表单，请查漏补缺。");
    }
    setExtracting(false);
  };

  // 6. 保存角色
  const saveCharacter = async () => {
    if (!formData.name.trim()) return alert("请至少给 Ta 起个名字！");
    setSaving(true);

    let prompt = `你现在扮演用户的【${formData.relation}】，名字叫【${formData.name}】。`;
    if (formData.gender) prompt += `你的性别是${formData.gender}，`;
    if (formData.zodiac) prompt += `星座是${formData.zodiac}。`;
    if (formData.callYou) prompt += `\n你平时习惯称呼用户为“${formData.callYou}”。`;
    if (formData.catchphrase) prompt += `\n你说话的风格和常说的话：${formData.catchphrase}。`;
    if (formData.comfort) prompt += `\n当用户心情不好时，你会这样安慰 Ta：${formData.comfort}。`;
    if (formData.memory) prompt += `\n你们之间的专属回忆：${formData.memory}。`;

    const { error } = await supabase.from('characters').insert([{
      user_id: session.user.id,
      name: formData.name,
      relation: formData.relation,
      persona_prompt: prompt,
      is_public: false 
    }]);

    setSaving(false);
    if (!error) {
      setShowSettings(false);
      setFormData({ name: "", relation: "长辈", gender: "", zodiac: "", callYou: "", catchphrase: "", comfort: "", memory: "" });
      setChatLog("");
      loadCharacters(); 
    } else {
      alert("保存失败：" + error.message);
    }
  };
  // === 新增：AI 主动关怀逻辑 ===
const [idleTime, setIdleTime] = useState(0);

// 每次有新消息或者切换角色，就重置空闲计时器
useEffect(() => {
  setIdleTime(0);
}, [messages, activeChar]);

useEffect(() => {
  if (!activeChar || loading) return; // 如果没选角色或正在思考，就不计时

  const timer = setInterval(() => {
    setIdleTime(prev => {
      const newTime = prev + 1;
      // 如果超过 60 秒用户没说话，触发 AI 主动消息
      if (newTime >= 60) {
        triggerActiveMessage();
        return 0; // 触发后重置
      }
      return newTime;
    });
  }, 1000);

  return () => clearInterval(timer);
}, [activeChar, loading, messages]);

const triggerActiveMessage = async () => {
  if (!activeChar) return;
  setLoading(true);

  // 偷偷给 AI 下达指令，让它主动开口
  const systemInstruction = "用户已经有一段时间没有说话了。请你根据你的人物设定，主动发一条简短的消息关心或问候用户，不要超过20个字。直接输出你要说的话。";
  const tempMessages = [...messages, { role: "user", content: systemInstruction }];

  const res = await fetch("/api/chat", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ 
      messages: tempMessages, 
      persona: activeChar.persona_prompt,
      currentTime: new Date().toLocaleString('zh-CN')
    }),
  });
  const data = await res.json();
  
  // 把主动发的消息存入数据库
  await supabase.from('messages').insert([{ character_id: activeChar.id, user_id: session.user.id, role: "assistant", content: data.reply }]);
  
  // 更新 UI
  setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
  setLoading(false);
};

  // 7. 发送消息（加入拟人化延迟）
const sendMessage = async () => {
  if (!input.trim() || loading || !activeChar) return;
  const newMsg = { role: "user", content: input };
  setMessages(prev => [...prev, newMsg]);
  setInput("");
  setLoading(true); // 立刻显示“正在输入...”

  await supabase.from('messages').insert([{ character_id: activeChar.id, user_id: session.user.id, role: "user", content: input }]);

  // 模拟真人阅读和打字的时间（随机 2 - 5 秒）
  const delay = Math.floor(Math.random() * 3000) + 2000;

  setTimeout(async () => {
    const res = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        messages: [...messages, newMsg], 
        persona: activeChar.persona_prompt,
        currentTime: new Date().toLocaleString('zh-CN')
      }),
    });
    const data = await res.json();
    
    await supabase.from('messages').insert([{ character_id: activeChar.id, user_id: session.user.id, role: "assistant", content: data.reply }]);
    
    setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
    setLoading(false); // 隐藏“正在输入”
  }, delay);
};

  // ================= 渲染：登录界面 =================
  if (!session) {
    return (
      <main className="flex flex-col h-screen items-center justify-center relative overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
        <div className="absolute top-[20%] right-[-10%] w-96 h-96 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>

        <div className="relative z-10 bg-white/70 backdrop-blur-xl p-10 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50 w-full max-w-md mx-4">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 mb-2">亲连 KinLink</h1>
            <p className="text-gray-500 text-sm">让距离不再是亲情的阻碍</p>
          </div>
          
          {authError && <div className="bg-red-50 text-red-500 text-sm p-3 rounded-lg mb-4 text-center">{authError}</div>}
          
          <div className="space-y-4">
            <input type="email" placeholder="请输入邮箱" className="w-full bg-white/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition-all" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input type="password" placeholder="请输入密码" className="w-full bg-white/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white transition-all" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button onClick={handleAuth} disabled={authLoading} className="w-full bg-gradient-to-r from-blue-500 to-indigo-500 text-white p-4 rounded-xl font-bold shadow-lg shadow-blue-500/30 transition-all active:scale-[0.98]">
              {authLoading ? "处理中..." : (isLogin ? "立即登录" : "注册新账号")}
            </button>
          </div>
          
          <p className="text-center text-sm text-gray-500 mt-6 cursor-pointer hover:text-blue-500" onClick={() => setIsLogin(!isLogin)}>
            {isLogin ? "还没有账号？点击注册" : "已有账号？返回登录"}
          </p>
        </div>
      </main>
    );
  }

  // ================= 渲染：主界面（侧边栏 + 聊天） =================
  return (
    <div className="flex h-screen bg-gray-100 font-sans">
      
      {/* 左侧：角色列表 */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col shadow-sm z-10">
        <div className="p-4 border-b">
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600">亲连 KinLink</h1>
          <p className="text-xs text-gray-400 mt-1 truncate">{session.user.email}</p>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {characters.map(char => (
            <div 
              key={char.id} onClick={() => setActiveChar(char)}
              className={`p-3 rounded-xl cursor-pointer transition-all flex items-center gap-3 ${activeChar?.id === char.id ? "bg-blue-50 border border-blue-100 shadow-sm" : "hover:bg-gray-50 border border-transparent"}`}
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-400 to-indigo-400 text-white flex items-center justify-center font-bold">
                {char.name.charAt(0)}
              </div>
              <div>
                <div className="font-semibold text-gray-700 text-sm">{char.name}</div>
                <div className="text-xs text-gray-400">{char.relation}</div>
              </div>
            </div>
          ))}
          {characters.length === 0 && (
             <div className="text-center text-gray-400 text-sm mt-10">还没有亲人，快创建一个吧</div>
          )}
        </div>
        <div className="p-4 border-t">
          <button onClick={() => setShowSettings(true)} className="w-full py-3 bg-gray-900 hover:bg-black text-white rounded-xl text-sm font-medium transition-all shadow-md">
            + 创建新亲人
          </button>
        </div>
      </div>

      {/* 右侧：聊天区域 */}
      <div className="flex-1 flex flex-col relative bg-[#f5f5f5]">
        {activeChar ? (
          <>
            <header className="bg-white/80 backdrop-blur-md px-6 py-4 border-b flex justify-between items-center sticky top-0 z-10">
              <h2 className="font-bold text-gray-800 text-lg">{activeChar.name}</h2>
              <button onClick={() => supabase.auth.signOut()} className="text-xs text-red-500 hover:underline">退出登录</button>
            </header>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.length === 0 && <div className="text-center text-gray-400 mt-20">发个消息打个招呼吧~</div>}
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[70%] px-4 py-3 rounded-2xl shadow-sm text-sm ${msg.role === "user" ? "bg-blue-500 text-white rounded-br-sm" : "bg-white text-gray-700 border border-gray-100 rounded-bl-sm"}`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {loading && <div className="text-sm text-gray-400">正在输入...</div>}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 bg-white border-t">
              <div className="flex gap-2 max-w-4xl mx-auto">
                <input className="flex-1 border p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-400" placeholder={`给 ${activeChar.name} 发消息...`} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMessage()} />
                <button onClick={sendMessage} className="bg-blue-500 hover:bg-blue-600 text-white px-8 rounded-xl font-bold transition-all">发送</button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            <p>请在左侧创建一个亲人开始体验</p>
          </div>
        )}
      </div>

      {/* 设置弹窗 (包含问答表单) */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-8 shadow-2xl animate-in zoom-in-95">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">创建新的亲人档案</h2>
            
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">姓名/称呼*</label><input className="w-full border p-2 rounded-lg outline-none focus:border-blue-400" placeholder="如：妈妈" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">关系</label><select className="w-full border p-2 rounded-lg outline-none focus:border-blue-400" value={formData.relation} onChange={e => setFormData({...formData, relation: e.target.value})}><option>长辈</option><option>伴侣</option><option>子女</option><option>平辈/朋友</option></select></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">性别</label><input className="w-full border p-2 rounded-lg outline-none focus:border-blue-400" placeholder="男/女" value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">星座</label><input className="w-full border p-2 rounded-lg outline-none focus:border-blue-400" placeholder="如：狮子座" value={formData.zodiac} onChange={e => setFormData({...formData, zodiac: e.target.value})} /></div>
            </div>

            <div className="space-y-4 mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">Ta 怎么称呼你？</label><input className="w-full border p-2 rounded-lg outline-none focus:border-blue-400" placeholder="如：宝贝、狗蛋" value={formData.callYou} onChange={e => setFormData({...formData, callYou: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">Ta 的说话风格/口头禅？（可用下方提取）</label><textarea className="w-full border p-2 rounded-lg outline-none focus:border-blue-400" rows={2} placeholder="如：说话大嗓门，喜欢发感叹号，经常说'哎哟喂'" value={formData.catchphrase} onChange={e => setFormData({...formData, catchphrase: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">你难过时，Ta 怎么安慰你？</label><input className="w-full border p-2 rounded-lg outline-none focus:border-blue-400" placeholder="如：摸摸头，做一顿好吃的" value={formData.comfort} onChange={e => setFormData({...formData, comfort: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">专属回忆</label><input className="w-full border p-2 rounded-lg outline-none focus:border-blue-400" placeholder="如：小时候带我去钓鱼" value={formData.memory} onChange={e => setFormData({...formData, memory: e.target.value})} /></div>
            </div>

            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 mb-6">
              <label className="text-xs font-bold text-blue-600 block mb-2">✨ 魔法提取：粘贴聊天记录，自动填入上面的风格</label>
              <textarea className="w-full border p-2 rounded-lg mb-2 outline-none focus:border-blue-400" rows={2} value={chatLog} onChange={e => setChatLog(e.target.value)} placeholder="粘贴微信聊天记录..." />
              <button onClick={handleExtract} disabled={extracting} className="bg-blue-200 text-blue-800 px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-300 transition-all">{extracting ? "分析中..." : "一键提取"}</button>
            </div>

            <div className="flex justify-end gap-3 mt-4">
              <button onClick={() => setShowSettings(false)} className="px-6 py-2 text-gray-500 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={saveCharacter} disabled={saving} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-md font-medium">{saving ? "保存中..." : "保存角色"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}