"use client";
import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useKinLinkData } from "../hooks/useKinLinkData";
import { useChatEngine } from "../hooks/useChatEngine";
import Sidebar from "../components/Sidebar";
import ChatWindow from "../components/ChatWindow";
import LandingAuth from "../components/LandingAuth";
import {
  RemarkModal,
  AddFriendModal,
  MyProfileModal,
  AiConfigModal,
} from "../components/Modals";

const EMPTY_TA_FORM = {
  name: "",
  relation: "长辈",
  gender: "",
  zodiac: "",
  q1: "",
  q2: "",
  q3: "",
  q4: "",
  q5: "",
  q6: "",
  q7: "",
  q8: "",
  q9: "",
  q10: "",
  other: "",
};

const EMPTY_MY_FORM = {
  name: "",
  mbti: "",
  dialect: "",
  mood: "",
  show_profile: false,
  q1: "",
  q2: "",
  q3: "",
  q4: "",
  q5: "",
  q6: "",
  q7: "",
  q8: "",
  q9: "",
  q10: "",
  self_desc: "",
};

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function Home() {
  const data = useKinLinkData();
  const {
    session,
    myInfo,
    characters,
    friends,
    requests,
    activeChat,
    setActiveChat,
    saveCharacter,
    saveFriendAI,
    saveMyProfile,
    saveAvatar,
    saveRemark,
    togglePin,
    deleteCharacter,
    deleteFriend,
    acceptRequest,
    rejectRequest,
    searchUserByCode,
    sendFriendRequest,
  } = data;

  const chat = useChatEngine({
    session,
    myInfo,
    activeChat,
    setActiveChat,
  });

  const {
    chatMode,
    setChatMode,
    messages,
    input,
    setInput,
    loading,
    sendMessage,
    handleImageUpload,
  } = chat;

  const [isLanding, setIsLanding] = useState(true);
  const [showAboutProduct, setShowAboutProduct] = useState(false);
  const [showAboutUs, setShowAboutUs] = useState(false);
  const [viewTab, setViewTab] = useState<"chats" | "inbox">("chats");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLogin, setIsLogin] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [showFriendAI, setShowFriendAI] = useState(false);
  const [showMyProfile, setShowMyProfile] = useState(false);
  const [showRemark, setShowRemark] = useState(false);

  const [aiForm, setAiForm] = useState<any>({ ...EMPTY_TA_FORM });
  const [friendAiForm, setFriendAiForm] = useState<any>({
    ...EMPTY_TA_FORM,
    relation: "平辈/朋友",
  });
  const [myForm, setMyForm] = useState<any>({ ...EMPTY_MY_FORM });

  const [chatLog, setChatLog] = useState("");
  const [friendChatLog, setFriendChatLog] = useState("");
  const [searchCode, setSearchCode] = useState("");
  const [remarkInput, setRemarkInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // 同步我的档案
  useEffect(() => {
    if (!myInfo) return;
    const pj = myInfo.profile_json || {};
    setMyForm({
      name: pj.name || myInfo.display_name || "",
      mbti: pj.mbti || myInfo.mbti || "",
      dialect: pj.dialect || myInfo.user_dialect || "",
      mood: pj.mood || myInfo.user_mood || "",
      show_profile: !!myInfo.show_profile,
      self_desc: pj.self_desc || "",
      q1: pj.q1 || "",
      q2: pj.q2 || "",
      q3: pj.q3 || "",
      q4: pj.q4 || "",
      q5: pj.q5 || "",
      q6: pj.q6 || "",
      q7: pj.q7 || "",
      q8: pj.q8 || "",
      q9: pj.q9 || "",
      q10: pj.q10 || "",
    });
  }, [myInfo]);

  // PWA 推送注册
  useEffect(() => {
    if (!session) return;
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      return;
    }
    const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapid) return;

    const registerPush = async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const perm = await Notification.requestPermission();
        if (perm !== "granted") return;

        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapid),
        });

        await supabase.from("push_subscriptions").upsert(
          {
            user_id: session.user.id,
            subscription: sub.toJSON(),
          },
          { onConflict: "user_id" }
        );
      } catch (e) {
        console.warn("推送注册失败:", e);
      }
    };

    registerPush();
  }, [session]);

  const handleAuth = async () => {
    setAuthError("");
    setAuthLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      } else {
        if (password !== confirmPassword) {
          throw new Error("两次输入的密码不一致");
        }
        if (password.length < 6) {
          throw new Error("密码长度至少需要 6 位");
        }
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        alert("注册成功！请去邮箱确认（如果开启了验证）。");
      }
    } catch (error: any) {
      setAuthError(error.message);
    }

    setAuthLoading(false);
  };

  const handleSaveCharacter = async () => {
    setSaving(true);
    await saveCharacter(aiForm);
    setSaving(false);
    setShowSettings(false);
    setAiForm({ ...EMPTY_TA_FORM });
    setChatLog("");
  };

  const handleSaveFriendAI = async () => {
    if (!activeChat || activeChat.type !== "friend") return;
    setSaving(true);
    const prompt = await saveFriendAI(activeChat.data.user_id, friendAiForm);
    setSaving(false);
    if (!prompt) return;
    setActiveChat({
      ...activeChat,
      data: {
        ...activeChat.data,
        ai_prompt: prompt,
        persona_json: friendAiForm,
      },
    });
    setShowFriendAI(false);
  };

  const handleSaveMyProfile = async () => {
    setSaving(true);
    await saveMyProfile(myForm);
    setSaving(false);
    setShowMyProfile(false);
  };

  const handleSaveRemark = async () => {
    if (!activeChat || activeChat.type !== "friend") return;
    await saveRemark(activeChat.data.user_id, remarkInput);
    setActiveChat({
      ...activeChat,
      data: { ...activeChat.data, remark_name: remarkInput },
    });
    setShowRemark(false);
  };

  const handleExtract = async (isFriend: boolean) => {
    const log = isFriend ? friendChatLog : chatLog;
    if (!log.trim()) return alert("请先粘贴聊天记录！");

    setExtracting(true);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatLog: log }),
      });
      const result = await res.json();

      if (res.ok && result.persona) {
        const appendText = `\n【最高优先级：必须严格模仿以下语气】\n${result.persona}`;
        if (isFriend) {
          setFriendAiForm((prev: any) => ({
            ...prev,
            other: (prev.other || "") + appendText,
          }));
        } else {
          setAiForm((prev: any) => ({
            ...prev,
            other: (prev.other || "") + appendText,
          }));
        }
        alert("🎉 提取成功！已追加到描述中。");
      } else {
        alert(result.error || "提取失败，请重试");
      }
    } catch (e) {
      console.error(e);
      alert("提取失败，请重试");
    }
    setExtracting(false);
  };

  const openWakeAi = () => {
    setAiForm({ ...EMPTY_TA_FORM });
    setChatLog("");
    setShowSettings(true);
  };

  const openFriendAI = () => {
    if (!activeChat || activeChat.type !== "friend") return;
    const base =
      activeChat.data.persona_json || {
        ...EMPTY_TA_FORM,
        name: activeChat.data.remark_name || activeChat.data.display_name,
        relation: "平辈/朋友",
        other: activeChat.data.ai_prompt || "",
      };
    setFriendAiForm({ ...EMPTY_TA_FORM, ...base });
    setFriendChatLog("");
    setShowFriendAI(true);
  };

  if (!session) {
    return (
      <LandingAuth
        session={session}
        isLanding={isLanding}
        setIsLanding={setIsLanding}
        showAboutProduct={showAboutProduct}
        setShowAboutProduct={setShowAboutProduct}
        showAboutUs={showAboutUs}
        setShowAboutUs={setShowAboutUs}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        confirmPassword={confirmPassword}
        setConfirmPassword={setConfirmPassword}
        isLogin={isLogin}
        setIsLogin={setIsLogin}
        authError={authError}
        authLoading={authLoading}
        handleAuth={handleAuth}
      />
    );
  }

  return (
    <div className="flex h-screen bg-[#f4f7fc] font-sans overflow-hidden">
      <Sidebar
        email={session.user.email}
        myInfo={myInfo}
        viewTab={viewTab}
        setViewTab={setViewTab}
        characters={characters}
        friends={friends}
        requests={requests}
        activeChat={activeChat}
        onSelectAi={(c: any) => {
          setActiveChat({ type: "ai", data: c });
          setChatMode("ai");
        }}
        onSelectFriend={(f: any) => {
          setActiveChat({ type: "friend", data: f });
          const savedMode = localStorage.getItem(`kinlink_mode_${f.user_id}`);
          setChatMode(savedMode === "ai" ? "ai" : "human");
        }}
        onDeleteCharacter={async (id: number, e: React.MouseEvent) => {
          e.stopPropagation();
          if (!window.confirm("确定要抹去这段专属羁绊吗？")) return;
          await deleteCharacter(id);
        }}
        onDeleteFriend={async (id: string, e: React.MouseEvent) => {
          e.stopPropagation();
          if (!window.confirm("确定要解除好友关系并删除记录吗？")) return;
          await deleteFriend(id);
        }}
        onTogglePin={async (
          id: string,
          current: boolean,
          e: React.MouseEvent
        ) => {
          e.stopPropagation();
          await togglePin(id, current);
        }}
        onAcceptRequest={async (id: number) => {
          await acceptRequest(id);
          alert("已同意！");
        }}
        onRejectRequest={async (id: number) => {
          await rejectRequest(id);
        }}
        onOpenWakeAi={openWakeAi}
        onOpenAddFriend={() => setShowAddFriend(true)}
        onOpenMyProfile={() => setShowMyProfile(true)}
        onSignOut={async () => {
          await supabase.auth.signOut();
          setIsLanding(true);
        }}
      />

      <ChatWindow
        activeChat={activeChat}
        chatMode={chatMode}
        setChatMode={setChatMode}
        messages={messages}
        loading={loading}
        input={input}
        setInput={setInput}
        sendMessage={sendMessage}
        myInfo={myInfo}
        onBack={() => setActiveChat(null)}
        onOpenRemark={() => {
          setRemarkInput(activeChat?.data?.remark_name || "");
          setShowRemark(true);
        }}
        onOpenFriendAI={openFriendAI}
        onImageChange={handleImageUpload}
        messagesEndRef={messagesEndRef}
      />

      <RemarkModal
        open={showRemark}
        remarkInput={remarkInput}
        setRemarkInput={setRemarkInput}
        onClose={() => setShowRemark(false)}
        onSave={handleSaveRemark}
      />

      <AddFriendModal
        open={showAddFriend}
        searchCode={searchCode}
        setSearchCode={setSearchCode}
        onClose={() => setShowAddFriend(false)}
        onSearch={searchUserByCode}
        onSendRequest={sendFriendRequest}
      />

      <MyProfileModal
        open={showMyProfile}
        myForm={myForm}
        setMyForm={setMyForm}
        myAvatarUrl={myInfo?.avatar_url || ""}
        onAvatarChange={saveAvatar}
        onClose={() => setShowMyProfile(false)}
        onSave={handleSaveMyProfile}
      />

      <AiConfigModal
        open={showSettings || showFriendAI}
        isNewAi={showSettings}
        targetName={
          activeChat?.data?.remark_name ||
          activeChat?.data?.display_name ||
          activeChat?.data?.name
        }
        form={showSettings ? aiForm : friendAiForm}
        setForm={showSettings ? setAiForm : setFriendAiForm}
        chatLog={showSettings ? chatLog : friendChatLog}
        setChatLog={showSettings ? setChatLog : setFriendChatLog}
        extracting={extracting}
        saving={saving}
        onClose={() => {
          setShowSettings(false);
          setShowFriendAI(false);
        }}
        onSave={showSettings ? handleSaveCharacter : handleSaveFriendAI}
        onExtract={() => handleExtract(!showSettings)}
      />
    </div>
  );
}
