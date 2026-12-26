"use client";
import React, { useState } from "react";
import QuestionForm from "./QuestionForm";
import { getUserAvatar } from "../lib/avatar";

const cleanAnswer = (v: any) => {
  if (!v || v === "__OTHER__" || v === "其他") return "";
  return v;
};

const ME_TITLES = [
  "当你遇到烦心事时，你更希望 AI 怎么做？",
  "你平时的聊天习惯是？",
  "你最讨厌别人（或 AI）用哪种方式跟你说话？",
  "你现在的状态（或最近在忙什么）？",
  "如果你半天没理 AI，你希望它怎么做？",
  "你希望 AI 用什么昵称称呼你？",
  "你希望 AI 的性格底色是？",
  "你平时最喜欢聊什么话题？",
  "你生气/吃醋时的表现是？",
  "你觉得最好的陪伴状态是？",
];

/* ================= 修改备注 ================= */
export function RemarkModal({
  open,
  remarkInput,
  setRemarkInput,
  onClose,
  onSave,
}: any) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 md:p-8 rounded-3xl w-full max-w-sm shadow-2xl">
        <h2 className="text-xl font-bold mb-4 text-gray-800">修改备注</h2>
        <input
          className="w-full border p-3 rounded-xl mb-4 text-gray-900 focus:ring-2 focus:ring-blue-400 outline-none"
          value={remarkInput}
          onChange={(e) => setRemarkInput(e.target.value)}
          placeholder="输入专属备注..."
        />
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 bg-gray-100 rounded-xl font-bold text-gray-600"
          >
            取消
          </button>
          <button
            onClick={onSave}
            className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= 添加好友（输入 ID 先预览资料卡） ================= */
export function AddFriendModal({
  open,
  searchCode,
  setSearchCode,
  onClose,
  onSearch,
  onSendRequest,
}: any) {
  const [searching, setSearching] = useState(false);
  const [profile, setProfile] = useState<any>(null);

  if (!open) return null;

  const handleSearch = async () => {
    if (searchCode.trim().length !== 6) {
      alert("请输入 6 位 ID");
      return;
    }
    setSearching(true);
    setProfile(null);
    try {
      const result = await onSearch(searchCode.trim());
      if (!result) {
        alert("找不到该用户，请检查 ID 是否正确。");
      } else {
        setProfile(result);
      }
    } catch (e: any) {
      alert(e?.message || "搜索失败");
    }
    setSearching(false);
  };

  const handleClose = () => {
    setProfile(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 md:p-8 rounded-3xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-bold mb-4 text-center text-gray-800">
          添加新羁绊
        </h2>

        <div className="flex gap-2 mb-4">
          <input
            className="flex-1 border p-3 md:p-4 rounded-xl text-center tracking-widest text-2xl font-bold text-gray-900 bg-gray-50 outline-none"
            placeholder="输入 6 位 ID"
            value={searchCode}
            onChange={(e) => {
              setSearchCode(e.target.value);
              setProfile(null);
            }}
            maxLength={6}
          />
          <button
            onClick={handleSearch}
            disabled={searching}
            className="px-5 bg-blue-600 text-white rounded-xl font-bold disabled:opacity-50"
          >
            {searching ? "搜索中" : "搜索"}
          </button>
        </div>

        {profile && (
          <div className="border border-blue-100 bg-blue-50/40 rounded-2xl p-4 mb-4">
            <div className="flex items-center gap-3 mb-3">
              <img
                src={getUserAvatar(profile.avatar_url)}
                alt="avatar"
                className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-sm"
              />
              <div>
                <div className="font-extrabold text-gray-800 text-lg">
                  {profile.display_name}
                </div>
                <div className="text-xs text-gray-500">
                  ID: {profile.invite_code}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs mb-3">
              <div className="bg-white rounded-lg p-2 border border-gray-100">
                <div className="text-gray-400">MBTI</div>
                <div className="font-bold text-gray-700">
                  {profile.mbti || "未填"}
                </div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-gray-100">
                <div className="text-gray-400">方言/口癖</div>
                <div className="font-bold text-gray-700 truncate">
                  {profile.dialect || "未填"}
                </div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-gray-100">
                <div className="text-gray-400">当前心情</div>
                <div className="font-bold text-gray-700 truncate">
                  {profile.mood || "未填"}
                </div>
              </div>
            </div>

            {profile.answers ? (
              <div className="bg-white rounded-xl p-3 border border-gray-100 text-xs space-y-2 max-h-48 overflow-y-auto">
                <div className="font-bold text-indigo-600 mb-1">
                  Ta 的样子（10 题）
                </div>
                {ME_TITLES.map((title, idx) => {
                  const val = cleanAnswer(profile.answers[`q${idx + 1}`]);
                  if (!val) return null;
                  return (
                    <div key={idx}>
                      <div className="text-gray-400">{title}</div>
                      <div className="text-gray-700 font-medium">{val}</div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[11px] text-gray-400">
                对方未开启档案展示，只显示基础信息。
              </div>
            )}

            <button
              onClick={async () => {
                await onSendRequest(profile.user_id);
                setProfile(null);
                onClose();
              }}
              className="w-full mt-4 py-2.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg"
            >
              添加好友
            </button>
          </div>
        )}

        <div className="flex gap-2 md:gap-3">
          <button
            onClick={handleClose}
            className="flex-1 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-bold"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= 我的档案 ================= */
export function MyProfileModal({
  open,
  myForm,
  setMyForm,
  myAvatarUrl,
  onAvatarChange,
  onClose,
  onSave,
}: any) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-2 md:p-4">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 md:p-8 shadow-2xl">
        <h2 className="text-xl md:text-2xl font-extrabold mb-6 text-gray-800 flex items-center gap-2">
          <span className="text-indigo-500">⚙️</span> 我的专属档案
        </h2>

        {/* 头像区 */}
        <div className="flex items-center gap-4 mb-6">
          <img
            src={getUserAvatar(myAvatarUrl)}
            alt="my avatar"
            className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-md"
          />
          <div>
            <label className="cursor-pointer inline-block px-4 py-2 bg-blue-50 text-blue-700 rounded-xl text-sm font-bold border border-blue-100">
              更换头像
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onAvatarChange(f);
                  e.target.value = "";
                }}
              />
            </label>
            <p className="text-[11px] text-gray-400 mt-2">
              自动居中裁剪为圆形头像
            </p>
          </div>
        </div>

        {/* 基础 4 项 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="text-xs font-bold text-gray-500 mb-1 block">
              昵称（展示给好友）*
            </label>
            <input
              className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900"
              placeholder="如：大土土"
              value={myForm.name || ""}
              onChange={(e) => setMyForm({ ...myForm, name: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-500 mb-1 block">
              MBTI
            </label>
            <input
              className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900"
              placeholder="如: ENFJ"
              value={myForm.mbti || ""}
              onChange={(e) => setMyForm({ ...myForm, mbti: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-500 mb-1 block">
              方言/口癖
            </label>
            <input
              className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900"
              placeholder="如: 河南话"
              value={myForm.dialect || ""}
              onChange={(e) =>
                setMyForm({ ...myForm, dialect: e.target.value })
              }
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-500 mb-1 block">
              当前心情
            </label>
            <input
              className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900"
              placeholder="如: 很开心"
              value={myForm.mood || ""}
              onChange={(e) => setMyForm({ ...myForm, mood: e.target.value })}
            />
          </div>
        </div>

        {/* 展示开关 */}
        <div className="mb-6 bg-blue-50/60 border border-blue-100 rounded-2xl p-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-1 w-4 h-4 accent-blue-600"
              checked={!!myForm.show_profile}
              onChange={(e) =>
                setMyForm({ ...myForm, show_profile: e.target.checked })
              }
            />
            <div>
              <div className="text-sm font-bold text-blue-800">
                我的档案可以展示给其他人
              </div>
              <div className="text-[11px] text-blue-600/80 mt-1">
                基础 4 项（昵称、MBTI、方言/口癖、当前心情）始终展示；
                勾选后，别人输入你的 ID 还会看到下方 10 题答案。
              </div>
            </div>
          </label>
        </div>

        {/* 10 题 */}
        <div className="mb-6 bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100">
          <label className="text-sm font-bold text-indigo-700 block mb-2">
            🧠 我的样子（10题情景选择，选填但填了会生效）
          </label>
          <QuestionForm
            mode="me"
            data={myForm}
            onChange={(newData) => setMyForm({ ...myForm, ...newData })}
          />
        </div>

        {/* 自我描述 */}
        <div className="mb-8">
          <label className="text-xs font-bold text-gray-500 mb-1 block">
            自我描述
          </label>
          <textarea
            className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900"
            rows={3}
            placeholder="告诉别人的 AI，你是个什么样的人..."
            value={myForm.self_desc || ""}
            onChange={(e) =>
              setMyForm({ ...myForm, self_desc: e.target.value })
            }
          />
        </div>

        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-6 py-3 text-gray-500 font-bold"
          >
            取消
          </button>
          <button
            onClick={onSave}
            className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg"
          >
            保存档案
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= 唤醒 AI / 设定好友 AI ================= */
export function AiConfigModal({
  open,
  isNewAi,
  targetName,
  form,
  setForm,
  chatLog,
  setChatLog,
  extracting,
  saving,
  onClose,
  onSave,
  onExtract,
}: any) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-2 md:p-4">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 md:p-8 shadow-2xl">
        <h2 className="text-xl md:text-2xl font-extrabold mb-6 text-gray-800">
          {isNewAi ? "唤醒新的陪伴者" : `设定 ${targetName} 的 AI 替身`}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="text-xs font-bold text-gray-500 mb-1 block">
              姓名/称呼*
            </label>
            <input
              className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900"
              placeholder="如：妈妈"
              value={form.name || ""}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-500 mb-1 block">
              关系
            </label>
            <select
              className="w-full border p-3 rounded-xl bg-gray-50 text-gray-900"
              value={form.relation || "平辈/朋友"}
              onChange={(e) => setForm({ ...form, relation: e.target.value })}
            >
              <option>长辈</option>
              <option>伴侣</option>
              <option>子女</option>
              <option>平辈/朋友</option>
            </select>
          </div>
        </div>

        <div className="bg-blue-50/40 p-4 rounded-2xl border border-blue-100 mb-6">
          <label className="text-sm font-bold text-blue-700 block mb-2">
            🎭 Ta 的样子（10题情景选择）
          </label>
          <QuestionForm
            mode="ta"
            data={form}
            onChange={(newData) => setForm({ ...form, ...newData })}
          />
        </div>

        <div className="bg-blue-50 p-4 rounded-xl mb-6">
          <label className="text-sm font-bold text-blue-700 block mb-2">
            📝 最高优先级：微信聊天记录提取 / 其他补充描述
          </label>
          <textarea
            className="w-full border p-3 rounded-xl bg-white text-gray-900 mb-2"
            rows={3}
            placeholder="粘贴一段你们的微信聊天记录，或直接写其他描述..."
            value={chatLog}
            onChange={(e) => setChatLog(e.target.value)}
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExtract}
              disabled={extracting}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-50"
            >
              {extracting ? "正在分析..." : "🪄 一键提取并追加"}
            </button>
            <span className="text-[11px] text-blue-600">
              提取结果会追加到下方描述框
            </span>
          </div>

          <textarea
            className="w-full border p-3 rounded-xl bg-white text-gray-900 mt-3"
            rows={3}
            placeholder="这里的描述会以最高优先级强制影响 AI 说话语气..."
            value={form.other || ""}
            onChange={(e) => setForm({ ...form, other: e.target.value })}
          />
        </div>

        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-6 py-3 text-gray-500 font-bold"
          >
            取消
          </button>
          <button
            onClick={onSave}
            disabled={saving}
            className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg disabled:opacity-50"
          >
            {saving ? "保存中..." : "保存"}
          </button>
        </div>
      </div>
    </div>
  );
}