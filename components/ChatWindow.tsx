"use client";
import React from "react";
import ReactMarkdown from "react-markdown";
import { getDefaultAiAvatar, getUserAvatar } from "../lib/avatar";

export default function ChatWindow(props: any) {
  const {
    activeChat,
    chatMode,
    setChatMode,
    messages,
    loading,
    input,
    setInput,
    sendMessage,
    onBack,
    onOpenRemark,
    onOpenFriendAI,
    onImageChange,
    messagesEndRef,
    myInfo,
  } = props;

  if (!activeChat) {
    return (
      <div className="hidden md:flex flex-1 flex-col items-center justify-center text-gray-400 p-6 text-center bg-gradient-to-br from-[#f8fbff] to-[#f0f5fa] h-full">
        <img
          src="/logo.png"
          alt="Logo"
          className="w-20 h-20 object-contain opacity-20 mb-6 grayscale"
        />
        <p className="text-sm font-medium">
          从左侧选择一位羁绊，倾听彼此的声音。
        </p>
      </div>
    );
  }

  const isFriend = activeChat.type === "friend";
  const isAi = activeChat.type === "ai";
  const isFriendAi = isFriend && chatMode === "ai";

  const displayName =
    isAi
      ? activeChat.data?.name
      : activeChat.data?.remark_name || activeChat.data?.display_name;

  const otherAvatar =
    isAi || isFriendAi
      ? getDefaultAiAvatar()
      : getUserAvatar(activeChat.data?.avatar_url);

  const myAvatar = getUserAvatar(myInfo?.avatar_url);

  return (
    <div className="flex flex-1 flex-col relative bg-gradient-to-br from-[#f8fbff] to-[#f0f5fa] h-full">
      <header className="bg-white/80 backdrop-blur-xl px-4 md:px-6 py-3 md:py-4 border-b flex justify-between items-center sticky top-0 z-10">
        <div className="flex items-center gap-2 md:gap-3 min-w-0">
          <button
            onClick={onBack}
            className="md:hidden text-gray-500 text-xl font-bold px-1"
          >
            ←
          </button>

          <img
            src={otherAvatar}
            alt={displayName}
            className="w-9 h-9 md:w-10 md:h-10 rounded-full object-cover border border-white shadow-sm shrink-0"
          />

          <div className="min-w-0">
            <h2 className="font-extrabold text-gray-800 text-base md:text-lg flex items-center gap-2">
              <span className="truncate">{displayName}</span>
              {(isAi || isFriendAi) && (
                <span className="text-[10px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded-md font-bold shrink-0">
                  {isFriendAi ? "AI 代聊" : "AI"}
                </span>
              )}
            </h2>
            {isFriend && (
              <p className="text-[10px] md:text-xs text-gray-500 mt-0.5">
                {isFriendAi
                  ? "AI 代聊中 · 非真人回复"
                  : activeChat.data.is_online
                  ? "当前在线"
                  : "当前离线"}
              </p>
            )}
          </div>

          {isFriend && (
            <div className="flex bg-gray-100/80 rounded-lg md:rounded-xl p-0.5 md:p-1 ml-2 md:ml-6 border shrink-0">
              <button
                onClick={() => setChatMode("human")}
                className={`px-2 md:px-4 py-1 md:py-1.5 text-[11px] md:text-xs rounded md:rounded-lg transition-all ${
                  chatMode === "human"
                    ? "bg-white shadow-sm text-blue-600 font-bold"
                    : "text-gray-500"
                }`}
              >
                真人直连
              </button>
              <button
                onClick={() => setChatMode("ai")}
                className={`px-2 md:px-4 py-1 md:py-1.5 text-[11px] md:text-xs rounded md:rounded-lg transition-all ${
                  chatMode === "ai"
                    ? "bg-white shadow-sm text-purple-600 font-bold"
                    : "text-gray-500"
                }`}
              >
                AI 代聊
              </button>
            </div>
          )}
        </div>

        {isFriend && (
          <div className="flex gap-1.5 md:gap-2 shrink-0">
            <button
              onClick={onOpenRemark}
              className="text-[10px] md:text-xs bg-gray-100 text-gray-700 px-2 py-1 md:px-3 md:py-1.5 rounded-lg font-bold"
            >
              ✏️ 备注
            </button>
            {chatMode === "ai" && (
              <button
                onClick={onOpenFriendAI}
                className="text-[10px] md:text-xs bg-purple-100 text-purple-700 px-2 py-1 md:px-3 md:py-1.5 rounded-lg font-bold"
              >
                ⚙️ Ta的AI
              </button>
            )}
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-3 md:p-6 space-y-4 md:space-y-6 scroll-smooth">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-32">
            <div className="text-4xl mb-2 opacity-50">💌</div>
            <p className="text-sm">这里还没有留下痕迹</p>
          </div>
        )}

        {messages.map((msg: any, i: number) => {
          const msgAvatar = msg.isMe ? myAvatar : otherAvatar;
          return (
            <div
              key={i}
              className={`flex items-end gap-2 mb-2 ${
                msg.isMe ? "justify-end" : "justify-start"
              }`}
            >
              {!msg.isMe && (
                <img
                  src={otherAvatar}
                  alt={displayName}
                  className="w-7 h-7 md:w-8 md:h-8 rounded-full object-cover flex-shrink-0 border border-white shadow-sm"
                />
              )}

              <div
                className={`max-w-[80%] md:max-w-[65%] px-4 py-3 md:px-5 md:py-3.5 rounded-2xl shadow-sm text-[14px] md:text-[15px] leading-relaxed ${
                  msg.isMe
                    ? "bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-br-sm"
                    : "bg-white text-gray-700 border border-gray-100 rounded-bl-sm"
                }`}
              >
                {msg.isImage ? (
                  <img
                    src={msg.content.replace("[图片]", "")}
                    alt="img"
                    className="max-w-full rounded-lg"
                  />
                ) : (
                  <div className="prose prose-sm max-w-none text-inherit">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                )}
              </div>

              {msg.isMe && (
                <img
                  src={myAvatar}
                  alt="me"
                  className="w-7 h-7 md:w-8 md:h-8 rounded-full object-cover flex-shrink-0 border border-white shadow-sm"
                />
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex justify-start items-end gap-2">
            <img
              src={otherAvatar}
              alt={displayName}
              className="w-7 h-7 md:w-8 md:h-8 rounded-full object-cover flex-shrink-0 border border-white shadow-sm"
            />
            <div className="bg-white border rounded-2xl rounded-bl-sm px-4 py-3 md:px-5 md:py-4 shadow-sm flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
              <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-100"></div>
              <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-200"></div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 md:p-5 bg-white/60 backdrop-blur-md border-t border-gray-100 pb-safe">
        <div className="flex gap-2 md:gap-3 max-w-4xl mx-auto">
          {isFriend && chatMode === "human" && (
            <label className="cursor-pointer bg-white border border-gray-200 p-3 md:p-4 rounded-xl flex items-center justify-center hover:bg-gray-50">
              📷
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onImageChange}
              />
            </label>
          )}

          <input
            className="flex-1 bg-white border border-gray-200 p-3 md:p-4 rounded-xl md:rounded-2xl outline-none focus:ring-2 focus:ring-blue-400 text-sm shadow-sm text-gray-900 placeholder-gray-500"
            placeholder={
              chatMode === "ai" && isFriend
                ? "AI 代聊中..."
                : `对 ${displayName} 说点什么...`
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          />

          <button
            onClick={sendMessage}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 md:px-8 rounded-xl md:rounded-2xl font-bold shadow-lg"
          >
            发送
          </button>
        </div>
      </div>
    </div>
  );
}
