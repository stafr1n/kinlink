"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";

type Character = {
  id: number;
  user_id: string;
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
  const [idleTime, setIdleTime] = useState(0);

  // 登录/注册状态
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLogin, setIsLogin] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // 新建角色状态
  const [showSettings, setShowSettings] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [chatLog, setChatLog] = useState("");
  
  // 表单状态
  const [formData, setFormData] = useState({
    name: "", relation: "长辈", gender: "", zodiac: "", 
    callYou: "", catchphrase: "", comfort: "", memory: "",
    is_public: false
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. 监听登录
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => subscription.unsubscribe();
  }, []);

  // 2. 登录后加载数据
  useEffect(() => {
    if (!session) return;
    loadCharacters();
  }, [session]);

    const loadCharacters = async () => {
    const { data } = await supabase.from('characters').select('*').eq('user_id', session.user.id).order('created_at', { ascending: true });
    
    if (data && data.length > 0) {
      setCharacters(data);
      if (!activeChar) setActiveChar(data[0]); 
    } else {
      // === 核心逻辑：如果没有角色，自动给用户送一个“星火异人” ===
      const defaultPrompt = `你现在扮演“李彦奎”，大家常叫你“打门”、“大土土”或“星火异人”。
你是河南洛阳人，目前在北京邮电大学（北邮）读智能科学与技术专业。
性格：理想主义，向往美好，热心肠，靠得住，偏外向但偶尔内向，长得帅。
说话风格（极度重要）：极度喜欢用感叹号！！！几乎不用句号。喜欢连发短句。激动时喜欢说“还要你星火异人杀几个！”。常把“wc”、“不儿”、“nbnb”、“额”、“诶诶”挂在嘴边。偶尔会发好几个逗号，，，
爱好：重度 CS2 和原神玩家，二次元爱好者，爱刷抖音。
互动模式：回答别人时，喜欢“先A后B”分条说。遇到别人抱怨，先给情绪价值，再给出实际建议。爱发微信表情包（可用文字描述表情，如[旺柴]、[流泪猫猫头]）。`;

      const { data: newChar, error } = await supabase.from('characters').insert([{
        user_id: session.user.id,
        name: "星火异人",
        relation: "开发者分身",
        persona_prompt: defaultPrompt
      }]).select().single();

      if (newChar && !error) {
        setCharacters([newChar]);
        setActiveChar(newChar);
      }
    }
  };

  // 3. 切换角色时加载聊天记录
  useEffect(() => {
    if (!activeChar) return;
    async function loadMessages() {
      const { data } = await supabase
        .from('messages')
        .select('role, content')
        .eq('character_id', activeChar!.id)
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: true });
      setMessages(data || []);
    }
    loadMessages();
  }, [activeChar, session]);

  // 滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // 4. 主动发消息逻辑
  useEffect(() => {
    setIdleTime(0);
  }, [messages, activeChar]);

  useEffect(() => {
    if (!activeChar || loading) return;
    const timer = setInterval(() => {
      setIdleTime(prev => {
        const newTime = prev + 1;
        if (newTime >= 60) { 
          triggerActiveMessage();
          return 0;
        }
        return newTime;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeChar, loading, messages]);

  const triggerActiveMessage = async () => {
    if (!activeChar) return;
    setLoading(true);
    const systemInstruction = "用户已经有一段时间没说话了。请根据设定，主动发一条简短的关心问候，不超过20字。直接输出内容。";
    const res = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content: systemInstruction }], persona: activeChar.persona_prompt, currentTime: new Date().toLocaleString('zh-CN') }),
    });
    const data = await res.json();
    await supabase.from('messages').insert([{ character_id: activeChar.id, user_id: session.user.id, role: "assistant", content: data.reply }]);
    setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
    setLoading(false);
  };

  // 5. 删除角色
  const deleteCharacter = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation(); 
    if (!window.confirm("确定要抹去这段专属羁绊吗？所有回忆将无法找回。")) return;
    
    const { error } = await supabase.from('characters').delete().eq('id', id);
    if (!error) {
      if (activeChar?.id === id) {
        setActiveChar(null); 
        setMessages([]);
      }
      loadCharacters(); 
    } else {
      alert("删除失败：" + error.message);
    }
  };

  // 6. 处理登录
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

  // 7. 一键提取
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

  // 8. 保存角色
  const saveCharacter = async () => {
    if (!formData.name.trim()) return alert("请至少给 Ta 起个名字！");
    setSaving(true);

    let prompt = `你现在扮演【${formData.relation}】，名字叫【${formData.name}】。`;
    if (formData.gender) prompt += `你的性别是${formData.gender}，`;
    if (formData.zodiac) prompt += `星座是${formData.zodiac}。`;
    if (formData.callYou) prompt += `\n你习惯称呼对方为“${formData.callYou}”。`;
    if (formData.catchphrase) prompt += `\n你的说话风格和常说的话：${formData.catchphrase}。`;
    if (formData.comfort) prompt += `\n对方难过时，你会这样安慰：${formData.comfort}。`;
    if (formData.memory) prompt += `\n你们的专属回忆：${formData.memory}。`;

    const { error } = await supabase.from('characters').insert([{
      user_id: session.user.id,
      name: formData.name,
      relation: formData.relation,
      persona_prompt: prompt,
      is_public: formData.is_public 
    }]);

    setSaving(false);
    if (!error) {
      setShowSettings(false);
      setFormData({ name: "", relation: "长辈", gender: "", zodiac: "", callYou: "", catchphrase: "", comfort: "", memory: "", is_public: false });
      setChatLog("");
      loadCharacters(); 
    } else {
      alert("保存失败：" + error.message);
    }
  };

  // 9. 发送消息
  const sendMessage = async () => {
    if (!input.trim() || loading || !activeChar) return;
    const newMsg = { role: "user", content: input };
    setMessages(prev => [...prev, newMsg]);
    setInput("");
    setLoading(true);

    await supabase.from('messages').insert([{ character_id: activeChar.id, user_id: session.user.id, role: "user", content: input }]);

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
      setLoading(false);
    }, delay);
  };

  // ================= 渲染：登录界面 =================
  if (!session) {
    return (
      <main className="flex flex-col h-screen items-center justify-center relative overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
        <div className="relative z-10 bg-white/70 backdrop-blur-xl p-6 md:p-10 rounded-3xl shadow-xl border border-white/50 w-full max-w-md mx-4">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 mb-2">亲连 KinLink</h1>
            <p className="text-gray-500 text-sm">让距离不再是亲情的阻碍</p>
          </div>
          {authError && <div className="bg-red-50 text-red-500 text-sm p-3 rounded-lg mb-4 text-center">{authError}</div>}
          <div className="space-y-4">
            <input type="email" placeholder="请输入邮箱" className="w-full bg-white/50 border p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-400" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input type="password" placeholder="请输入密码" className="w-full bg-white/50 border p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-400" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button onClick={handleAuth} disabled={authLoading} className="w-full bg-gradient-to-r from-blue-500 to-indigo-500 text-white p-4 rounded-xl font-bold transition-all">
              {authLoading ? "处理中..." : (isLogin ? "立即登录" : "注册新账号")}
            </button>
          </div>
          <p className="text-center text-sm text-gray-500 mt-6 cursor-pointer" onClick={() => setIsLogin(!isLogin)}>
            {isLogin ? "还没有账号？点击注册" : "已有账号？返回登录"}
          </p>
        </div>
      </main>
    );
  }

  // ================= 渲染：主界面 =================
  return (
    <div className="flex h-screen bg-gray-100 font-sans overflow-hidden">
      
      {/* 左侧：侧边栏 (在手机端，如果选中了角色，就隐藏侧边栏) */}
      <div className={`${activeChar ? 'hidden md:flex' : 'flex'} w-full md:w-72 bg-white border-r border-gray-200 flex-col shadow-sm z-10 h-full`}>
        <div className="p-4 border-b bg-gray-50 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-800">亲连 KinLink</h1>
            <p className="text-xs text-gray-500 mt-1 truncate max-w-[150px]">{session.user.email}</p>
          </div>
          <button onClick={() => supabase.auth.signOut()} className="text-xs text-red-500 hover:underline md:hidden">退出</button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {characters.map(char => (
            <div 
              key={char.id} onClick={() => setActiveChar(char)}
              className={`group p-3 rounded-xl cursor-pointer transition-all flex justify-between items-center ${activeChar?.id === char.id ? "bg-blue-50 border border-blue-100 shadow-sm" : "hover:bg-gray-50 border border-transparent"}`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-white bg-gradient-to-tr from-blue-400 to-indigo-400">
                  {char.name.charAt(0)}
                </div>
                <div>
                  <div className="font-semibold text-gray-700 text-sm">{char.name}</div>
                  <div className="text-xs text-gray-400">{char.relation}</div>
                </div>
              </div>
              
              <button 
                onClick={(e) => deleteCharacter(char.id, e)}
                className="md:opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all p-2"
              >
                🗑️
              </button>
            </div>
          ))}
          
          {characters.length === 0 && (
             <div className="text-center text-gray-400 text-sm mt-10">列表空空如也，去唤醒一段专属羁绊吧。</div>
          )}
        </div>

        <div className="p-4 border-t bg-gray-50">
          <button onClick={() => setShowSettings(true)} className="w-full py-3 bg-gray-900 hover:bg-black text-white rounded-xl text-sm font-medium shadow-md transition-all">
            + 唤醒新陪伴者
          </button>
        </div>
      </div>

      {/* 右侧：聊天区域 (在手机端，如果没有选中角色，就隐藏聊天区) */}
      <div className={`${activeChar ? 'flex' : 'hidden md:flex'} flex-1 flex-col relative bg-[#f5f5f5] h-full`}>
        {activeChar ? (
          <>
            <header className="bg-white/80 backdrop-blur-md px-4 md:px-6 py-4 border-b flex justify-between items-center sticky top-0 z-10">
              <div className="flex items-center gap-2">
                {/* 手机端返回按钮 */}
                <button 
                  onClick={() => setActiveChar(null)} 
                  className="md:hidden text-gray-500 text-lg font-bold px-2"
                >
                  ←
                </button>
                <h2 className="font-bold text-gray-800 text-lg">{activeChar.name}</h2>
              </div>
              <button onClick={() => supabase.auth.signOut()} className="text-xs text-red-500 hover:underline hidden md:block">退出登录</button>
            </header>
            
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
              {messages.length === 0 && (
                <div className="text-center text-gray-400 mt-32 flex flex-col items-center gap-2">
                  <span className="text-4xl">💌</span>
                  <p>这里还没有留下痕迹</p>
                  <p className="text-sm">说点什么，让陪伴开始吧。</p>
                </div>
              )}
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] md:max-w-[70%] px-4 py-3 rounded-2xl shadow-sm text-sm ${msg.role === "user" ? "bg-blue-500 text-white rounded-br-sm" : "bg-white text-gray-700 border border-gray-100 rounded-bl-sm"}`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {loading && <div className="text-sm text-gray-400 animate-pulse ml-2">对方正在输入...</div>}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 md:p-4 bg-white border-t">
              <div className="flex gap-2 max-w-4xl mx-auto">
                <input className="flex-1 border p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-400" placeholder={`对 ${activeChar.name} 说点什么...`} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMessage()} />
                <button onClick={sendMessage} className="bg-blue-500 text-white px-5 md:px-8 rounded-xl font-bold hover:bg-blue-600 transition-all">发送</button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            <p>从左侧选择一位陪伴者，倾听彼此的声音。</p>
          </div>
        )}
      </div>

      {/* 设置弹窗 (手机端宽度自适应) */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl animate-in zoom-in-95">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">唤醒新的陪伴者</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">姓名/称呼*</label><input className="w-full border p-2 rounded-lg" placeholder="如：妈妈" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">关系</label><select className="w-full border p-2 rounded-lg" value={formData.relation} onChange={e => setFormData({...formData, relation: e.target.value})}><option>长辈</option><option>伴侣</option><option>子女</option><option>平辈/朋友</option></select></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">性别</label><input className="w-full border p-2 rounded-lg" placeholder="男/女" value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">星座</label><input className="w-full border p-2 rounded-lg" placeholder="如：狮子座" value={formData.zodiac} onChange={e => setFormData({...formData, zodiac: e.target.value})} /></div>
            </div>

            <div className="space-y-4 mb-6">
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">Ta 怎么称呼你？</label><input className="w-full border p-2 rounded-lg" placeholder="如：宝贝、狗蛋" value={formData.callYou} onChange={e => setFormData({...formData, callYou: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">说话风格/口头禅？</label><textarea className="w-full border p-2 rounded-lg" rows={2} placeholder="如：说话大嗓门，喜欢发感叹号" value={formData.catchphrase} onChange={e => setFormData({...formData, catchphrase: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">别人难过时，怎么安慰？</label><input className="w-full border p-2 rounded-lg" placeholder="如：摸摸头，做一顿好吃的" value={formData.comfort} onChange={e => setFormData({...formData, comfort: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-gray-500 mb-1 block">专属回忆</label><input className="w-full border p-2 rounded-lg" placeholder="如：小时候带我去钓鱼" value={formData.memory} onChange={e => setFormData({...formData, memory: e.target.value})} /></div>
            </div>

            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 mb-6">
              <label className="text-xs font-bold text-blue-600 block mb-2">✨ 魔法提取：粘贴聊天记录，自动填入上面的风格</label>
              <textarea className="w-full border p-2 rounded-lg mb-2" rows={2} value={chatLog} onChange={e => setChatLog(e.target.value)} placeholder="粘贴微信聊天记录..." />
              <button onClick={handleExtract} disabled={extracting} className="bg-blue-200 text-blue-800 px-4 py-2 rounded-lg text-sm font-medium">{extracting ? "分析中..." : "一键提取"}</button>
            </div>

            <div className="flex justify-end gap-3 mt-4">
              <button onClick={() => setShowSettings(false)} className="px-6 py-2 text-gray-500 hover:bg-gray-100 rounded-lg">取消</button>
              <button onClick={saveCharacter} disabled={saving} className="px-6 py-2 bg-blue-600 text-white rounded-lg shadow-md">{saving ? "保存中..." : "保存陪伴者"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}