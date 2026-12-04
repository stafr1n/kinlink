"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

type Message = { role: "user" | "assistant"; content: string };
type Mode = "ai" | "family";
type PendingTurn = { messages: Message[]; persona: string };

const defaultPersona = "用温暖、自然的语气回应。说话简洁，关心对方，也给对方留出表达空间。";
const identity = "你是亲连的 AI 陪伴助手。可以参考用户设定的说话风格。请始终保持 AI 身份，不冒充真实亲人，不编造共同经历。";
const starters = [
  { icon: "♡", label: "有点想家", text: "今天有点想家，想找人说说话。" },
  { icon: "✦", label: "分享一件开心事", text: "今天遇到一件开心的事，想和你分享。" },
  { icon: "☾", label: "最近有点累", text: "最近有点累，可以陪我聊聊吗？" },
];

export default function Home() {
  const [mode, setMode] = useState<Mode>("ai");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [persona, setPersona] = useState(defaultPersona);
  const [showSettings, setShowSettings] = useState(false);
  const composer = useRef<HTMLFormElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const history = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [messages, loading, failed, mode]);

  async function requestReply(turn: PendingTurn) {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(turn),
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error("Chat request failed");
      const data = await response.json();
      if (typeof data?.reply !== "string" || !data.reply.trim()) {
        throw new Error("Empty chat response");
      }
      setMessages([...turn.messages, {role: "assistant", content: data.reply}]);
      setPending(null);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || pending || inFlight.current) return;
    const turn: PendingTurn = {
      messages: [...messages, {role: "user", content: text}],
      persona: identity + "\n\n回应风格：" + (persona.trim() || defaultPersona),
    };
    setMessages(turn.messages);
    setPending(turn);
    setInput("");
    void requestReply(turn);
  }

  function editLastMessage() {
    if (!pending || inFlight.current) return;
    setInput(pending.messages.at(-1)?.content ?? "");
    setMessages(pending.messages.slice(0, -1));
    setPending(null);
    setFailed(false);
    editor.current?.focus();
  }

  function newChat() {
    if (inFlight.current) return;
    setMessages([]);
    setPending(null);
    setFailed(false);
    setInput("");
    editor.current?.focus();
  }

  return (
    <div className="workspace" data-mode={mode}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">✦</span>
          <div><strong>亲连</strong><span>KINLINK</span></div>
        </div>
        <nav aria-label="互动模式" className="mode-nav">
          <button type="button" onClick={() => setMode("ai")} aria-current={mode === "ai" ? "page" : undefined}>
            <span className="mode-icon" aria-hidden="true">✧</span><span>AI 陪伴</span>
          </button>
          <button type="button" onClick={() => setMode("family")} aria-current={mode === "family" ? "page" : undefined}>
            <span className="mode-icon family-icon" aria-hidden="true">♡</span><span>真人直连</span>
          </button>
        </nav>
        <span className="project">北京邮电大学 · 雏雁计划</span>
      </aside>

      <main className="main">
        <header className="topbar">
          <strong>{mode === "ai" ? "AI 陪伴" : "真人直连"}</strong>
          {mode === "ai" && <button type="button" className="quiet-button" aria-expanded={showSettings} aria-controls="persona-settings" onClick={() => setShowSettings(!showSettings)}>{showSettings ? "收起设置" : "陪伴风格"}</button>}
        </header>

        <div className="content">
          <section className="hero" aria-labelledby="hero-title">
            <div className="hero-copy">
              <span className="hero-label">{mode === "ai" ? "AI 陪伴助手" : "家庭联系"}</span>
              <h1 id="hero-title">{mode === "ai" ? "今天，想聊点什么？" : "给远方的一句话。"}</h1>
              <p>{mode === "ai" ? "想家了，或者只是想说说今天，都可以从一句话开始。" : "和远方的家人相约，留一点时间说说近况。"}</p>
            </div>
            <div className="orbit" aria-hidden="true"><span className="orb">{mode === "ai" ? "✧" : "♡"}</span></div>
          </section>

          {mode === "ai" ? (
            <>
              <section className="settings" id="persona-settings" hidden={!showSettings}>
                <div className="section-title"><label htmlFor="persona">陪伴风格</label><button className="text-button" type="button" onClick={() => setPersona(defaultPersona)}>恢复默认</button></div>
                <p id="persona-hint">可以写喜欢的称呼、语气或说话习惯。修改会在下一条新消息生效。</p>
                <textarea id="persona" aria-describedby="persona-hint" rows={3} maxLength={600} value={persona} onChange={(event) => setPersona(event.target.value)} />
              </section>

              {messages.length === 0 && (
                <section className="starters" aria-labelledby="starters-title">
                  <h2 id="starters-title">从一句话开始</h2>
                  <div className="starter-list">
                    {starters.map(({icon, label, text}) => (
                      <button type="button" key={label} onClick={() => { setInput(text); editor.current?.focus(); }}>
                        <span className="starter-icon" aria-hidden="true">{icon}</span>{label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="chat" aria-labelledby="chat-title">
                <div className="chat-top">
                  <h2 id="chat-title">陪伴对话</h2>
                  {messages.length > 0 && <button type="button" className="text-button" onClick={newChat} disabled={loading}>新对话</button>}
                </div>
                <div className="history" ref={history} role="log" aria-label="聊天消息" aria-live="polite">
                  {messages.length === 0 && <p className="welcome">你好，我是亲连的 AI 陪伴助手。今天过得怎么样？</p>}
                  {messages.map((message, index) => (
                    <div key={index} className="message" data-role={message.role}>
                      <span>{message.role === "user" ? "你" : "AI 陪伴助手"}</span>
                      <p>{message.content}</p>
                    </div>
                  ))}
                  {loading && <p className="feedback" role="status">AI 正在回复…</p>}
                  {failed && pending && (
                    <div className="error">
                      <p role="alert">暂时没收到 AI 回复，可以重试或修改上一条消息。</p>
                      <div className="error-actions">
                        <button type="button" className="quiet-button" onClick={() => void requestReply(pending)}>重试</button>
                        <button type="button" className="quiet-button" onClick={editLastMessage}>修改消息</button>
                      </div>
                    </div>
                  )}
                </div>
                <form ref={composer} className="composer" onSubmit={sendMessage}>
                  <textarea
                    aria-label="输入消息" aria-describedby="input-hint" ref={editor} rows={2} maxLength={2000} value={input}
                    onChange={(event) => setInput(event.target.value)} placeholder="写下你想说的话…"
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                        event.preventDefault();
                        composer.current?.requestSubmit();
                      }
                    }}
                  />
                  <button className="primary" type="submit" disabled={loading || Boolean(pending) || !input.trim()}>发送</button>
                </form>
              </section>
              <p id="input-hint" className="hint">回复由 AI 生成。按 Enter 发送，Shift + Enter 换行。</p>
            </>
          ) : (
            <section className="family-card" aria-labelledby="family-title">
              <h2 id="family-title">家庭房间</h2>
              <p>真人通信正在开发中。上线后，你可以在这里邀请家人进入同一个房间，实时发送文字消息。</p>
              <button type="button" className="quiet-button" onClick={() => setMode("ai")}>返回 AI 陪伴</button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

