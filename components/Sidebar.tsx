"use client";
import React from "react";
import { Character, Friend, FriendRequest } from "../lib/types";
import { getDefaultAiAvatar, getUserAvatar } from "../lib/avatar";

type Props = {
  email?: string;
  myInfo: any;
  viewTab: "chats" | "inbox";
  setViewTab: (tab: "chats" | "inbox") => void;
  characters: Character[];
  friends: Friend[];
  requests: FriendRequest[];
  activeChat: any;
  onSelectAi: (c: Character) => void;
  onSelectFriend: (f: Friend) => void;
  onDeleteCharacter: (id: number, e: React.MouseEvent) => void;
  onDeleteFriend: (id: string, e: React.MouseEvent) => void;
  onTogglePin: (id: string, current: boolean, e: React.MouseEvent) => void;
  onAcceptRequest: (id: number) => void;
  onRejectRequest: (id: number) => void;
  onOpenWakeAi: () => void;
  onOpenAddFriend: () => void;
  onOpenMyProfile: () => void;
  onSignOut: () => void;
};

export default function Sidebar({
  email,
  myInfo,
  viewTab,
  setViewTab,
  characters,
  friends,
  requests,
  activeChat,
  onSelectAi,
  onSelectFriend,
  onDeleteCharacter,
  onDeleteFriend,
  onTogglePin,
  onAcceptRequest,
  onRejectRequest,
  onOpenWakeAi,
  onOpenAddFriend,
  onOpenMyProfile,
  onSignOut,
}: Props) {
  return (
    <div
      className={`${
        activeChat ? "hidden md:flex" : "flex"
      } w-full md:w-80 bg-white border-r border-gray-200/60 flex-col shadow-[4px_0_24px_rgba(0,0,0,0.02)] z-10 h-full`}
    >
      <div className="p-4 md:p-5 border-b border-gray-100 bg-gradient-to-b from-blue-50/50 to-white">
        <div className="flex items-center gap-2 mb-3 md:mb-4">
          <img src="/logo.png" alt="Logo" className="w-8 h-8 object-contain" />
          <h1 className="text-xl font-extrabold text-gray-800 tracking-tight">
            亲连 KinLink
          </h1>
        </div>
        <div className="bg-gradient-to-r from-blue-500 to-indigo-500 p-2.5 md:p-3 rounded-2xl flex justify-between items-center shadow-lg shadow-blue-500/20 text-white">
          <span className="text-xs font-medium opacity-90">我的专属 ID</span>
          <span className="font-bold text-base md:text-lg tracking-widest">
            {myInfo?.invite_code || "------"}
          </span>
        </div>
      </div>

      <div className="flex px-3 md:px-4 pt-2 pb-1 gap-2">
        <button
          onClick={() => setViewTab("chats")}
          className={`flex-1 py-2 md:py-2.5 rounded-xl text-sm font-bold transition-all ${
            viewTab === "chats"
              ? "bg-blue-50 text-blue-600"
              : "text-gray-500 hover:bg-gray-50"
          }`}
        >
          💬 羁绊
        </button>
        <button
          onClick={() => setViewTab("inbox")}
          className={`flex-1 py-2 md:py-2.5 rounded-xl text-sm font-bold transition-all relative ${
            viewTab === "inbox"
              ? "bg-blue-50 text-blue-600"
              : "text-gray-500 hover:bg-gray-50"
          }`}
        >
          📬 信箱
          {requests.length > 0 && (
            <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 md:p-3 space-y-1.5 md:space-y-2">
        {viewTab === "chats" && (
          <>
            {characters.map((c) => (
              <div
                key={`ai-${c.id}`}
                onClick={() => onSelectAi(c)}
                className={`group p-3 md:p-3.5 rounded-2xl cursor-pointer flex justify-between items-center transition-all ${
                  activeChat?.type === "ai" && activeChat?.data?.id === c.id
                    ? "bg-white border border-blue-100 shadow-md"
                    : "hover:bg-gray-50 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={getDefaultAiAvatar()}
                    alt={c.name}
                    className="w-9 h-9 md:w-10 md:h-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-gray-800 text-sm flex items-center gap-2">
                      <span className="truncate">{c.name}</span>
                      <span className="text-[10px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded-md font-medium shrink-0">
                        AI
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5 truncate">
                      {c.relation}
                    </div>
                  </div>
                </div>
                <button
                  onClick={(e) => onDeleteCharacter(c.id, e)}
                  className="md:opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all p-1 shrink-0"
                  title="删除角色"
                >
                  🗑️
                </button>
              </div>
            ))}

            {friends.map((f) => {
              const displayName = f.remark_name || f.display_name;
              return (
                <div
                  key={`friend-${f.user_id}`}
                  onClick={() => onSelectFriend(f)}
                  className={`group p-3 md:p-3.5 rounded-2xl cursor-pointer flex justify-between items-center transition-all ${
                    activeChat?.type === "friend" &&
                    activeChat?.data?.user_id === f.user_id
                      ? "bg-white border border-blue-100 shadow-md"
                      : "hover:bg-gray-50 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={getUserAvatar(f.avatar_url)}
                      alt={displayName}
                      className="w-9 h-9 md:w-10 md:h-10 rounded-full object-cover shrink-0 border border-white shadow-sm"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-gray-800 text-sm flex items-center gap-2">
                        <span className="truncate">{displayName}</span>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            f.is_online
                              ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"
                              : "bg-gray-300"
                          }`}
                        ></span>
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5 truncate">
                        ID: {f.invite_code}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={(e) => onTogglePin(f.user_id, !!f.is_pinned, e)}
                      className={`text-sm p-1 ${
                        f.is_pinned
                          ? "text-yellow-500"
                          : "text-gray-300 hover:text-yellow-500"
                      }`}
                      title="置顶"
                    >
                      ★
                    </button>
                    <button
                      onClick={(e) => onDeleteFriend(f.user_id, e)}
                      className="md:opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 p-1"
                      title="删除好友"
                    >
                      💣
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {viewTab === "inbox" &&
          requests.map((r) => (
            <div
              key={r.id}
              className="p-3 md:p-4 border border-blue-50 rounded-2xl mb-2 bg-white shadow-sm"
            >
              <div className="text-sm mb-2 md:mb-3 text-gray-700">
                <span className="font-bold text-gray-900">{r.sender_name}</span>{" "}
                请求加好友
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => onAcceptRequest(r.id)}
                  className="flex-1 bg-blue-500 text-white py-1.5 rounded-lg text-xs font-bold"
                >
                  同意
                </button>
                <button
                  onClick={() => onRejectRequest(r.id)}
                  className="flex-1 bg-gray-100 text-gray-600 py-1.5 rounded-lg text-xs font-medium"
                >
                  拒绝
                </button>
              </div>
            </div>
          ))}

        {viewTab === "inbox" && requests.length === 0 && (
          <div className="text-center text-gray-400 text-sm mt-10">
            信箱空空如也
          </div>
        )}
      </div>

      <div className="p-3 md:p-4 border-t border-gray-100 bg-white space-y-2">
        <div className="flex gap-2">
          <button
            onClick={onOpenWakeAi}
            className="flex-1 py-2.5 bg-gray-900 text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-95"
          >
            + 唤醒 AI
          </button>
          <button
            onClick={onOpenAddFriend}
            className="flex-1 py-2.5 bg-blue-100 text-blue-700 rounded-xl text-xs font-bold transition-all active:scale-95"
          >
            + 加好友
          </button>
        </div>
        <button
          onClick={onOpenMyProfile}
          className="w-full py-2.5 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-bold border border-indigo-100"
        >
          ⚙️ 我的档案
        </button>

        <button
          onClick={onSignOut}
          className="w-full py-2.5 bg-red-50 text-red-500 rounded-xl text-xs font-bold border border-red-100"
        >
          退出登录
        </button>
      </div>
    </div>
  );
}
