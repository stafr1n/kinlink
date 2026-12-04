"use client";
import { useState } from "react";

export default function Home() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [loading, setLoading] = useState(false);
  
  // 新增：用来保存用户设定的亲人性格
  const [persona, setPersona] = useState("你现在扮演我的外婆。你说话很慈祥，总是叫我小名‘狗蛋’。你最喜欢问我有没有按时吃饭。");
  const [showSettings, setShowSettings] = useState(false); // 控制设置面板的显示隐藏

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
        // 把 persona 也一起发过去
        body: JSON.stringify({ messages: newMessages, persona: persona }),
      });
      const data = await res.json();
      setMessages([...newMessages, { role: "assistant", content: data.reply }]);
    } catch (error) {
      console.error(error);
      alert("请求失败了，看看终端有没有报错！");
    }
    setLoading(false);
  };

  return (
    <main className="flex flex-col h-screen bg-gray-50 font-sans">
      {/* 顶部导航 */}
      <header className="bg-white shadow-sm py-4 px-6 flex justify-between items-center border-b">
        <h1 className="text-xl font-bold text-gray-800 tracking-wide">
          亲连 KinLink <span className="text-blue-500 font-normal text-sm ml-2">AI 陪伴模式</span>
        </h1>
        {/* 新增：设置按钮 */}
        <button 
          onClick={() => setShowSettings(!showSettings)}
          className="text-sm text-gray-500 hover:text-blue-500 border px-3 py-1 rounded-md transition"
        >
          {showSettings ? "关闭设定" : "⚙️ 设定亲人性格"}
        </button>
      </header>

      {/* 新增：自定义人设面板 */}
      {showSettings && (
        <div className="bg-blue-50 p-4 border-b">
          <div className="max-w-3xl mx-auto">
            <label className="block text-sm font-medium text-blue-800 mb-2">
              在这里输入亲人的称呼、口头禅、性格（每次发消息都会生效）：
            </label>
            <textarea
              className="w-full p-3 border border-blue-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-400 text-sm"
              rows={3}
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
              placeholder="例如：你扮演我的爷爷，说话很慢，喜欢聊国家大事..."
            />
          </div>
        </div>
      )}

      {/* 聊天记录区 */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 w-full max-w-3xl mx-auto flex flex-col gap-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-lg">你好呀，今天想聊点什么？</p >
            <p className="text-sm mt-2">点击右上角可以随时改变我的性格设定哦</p >
          </div>
        )}
        
        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-5 py-3 shadow-sm ${
              msg.role === "user" 
                ? "bg-blue-500 text-white rounded-br-none" 
                : "bg-white text-gray-700 border border-gray-100 rounded-bl-none"
            }`}>
              {msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white border text-gray-400 rounded-2xl rounded-bl-none px-5 py-3 shadow-sm animate-pulse">
              正在输入...
            </div>
          </div>
        )}
      </div>

      {/* 底部输入框 */}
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
            className="bg-blue-500 hover:bg-blue-600 text-white px-8 py-3 rounded-full font-medium transition disabled:opacity-50 shadow-md shadow-blue-200"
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