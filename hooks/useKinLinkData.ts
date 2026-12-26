"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { Character, Friend, FriendRequest } from "../lib/types";
import { buildCharacterPrompt, buildMyProfilePrompt } from "../lib/prompts";
import { fileToCircleAvatar } from "../lib/avatar";

export function useKinLinkData() {
  const [session, setSession] = useState<any>(null);
  const [myInfo, setMyInfo] = useState<any>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [activeChat, setActiveChat] = useState<any>(null);
  const presenceRef = useRef<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) =>
      setSession(session)
    );
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    const channel = supabase.channel("global_presence", {
      config: { presence: { key: session.user.id } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const onlineIds = Object.keys(channel.presenceState());
        setFriends((prev) =>
          prev.map((f) => ({
            ...f,
            is_online: onlineIds.includes(f.user_id),
          }))
        );
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    presenceRef.current = channel;
    initUserAndLoadData();

    return () => {
      supabase.removeChannel(channel);
      presenceRef.current = null;
    };
  }, [session]);

  const initUserAndLoadData = async () => {
    if (!session) return;
    let { data: info } = await supabase
      .from("user_info")
      .select("*")
      .eq("user_id", session.user.id)
      .single();

    if (!info) {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const { data: newInfo } = await supabase
        .from("user_info")
        .insert([
          {
            user_id: session.user.id,
            display_name: session.user.email?.split("@")[0] || "用户",
            invite_code: code,
          },
        ])
        .select()
        .single();
      info = newInfo;
    }

    setMyInfo(info);
    await loadData();
  };

  const loadData = async () => {
    if (!session) return;

    let { data: chars } = await supabase
      .from("characters")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at");

    if (!chars || chars.length === 0) {
      const defaultPrompt = `你现在扮演“星火异人”。你是用户的专属向导。说话风格：热情、简短、爱用感叹号！`;
      const { data: newChar } = await supabase
        .from("characters")
        .insert([
          {
            user_id: session.user.id,
            name: "星火异人",
            relation: "指引向导",
            persona_prompt: defaultPrompt,
          },
        ])
        .select();
      chars = newChar;
    }

    setCharacters(chars || []);
    if (chars?.length && !activeChat) {
      setActiveChat({ type: "ai", data: chars[0] });
    }

    const { data: reqs } = await supabase
      .from("friendships")
      .select("id, sender_id")
      .eq("receiver_id", session.user.id)
      .eq("status", "pending");

    if (reqs?.length) {
      const list: FriendRequest[] = [];
      for (const r of reqs) {
        const { data: basicRows, error: basicError } = await supabase.rpc(
          "get_user_basic_info",
          { p_user_id: r.sender_id }
        );
        if (basicError) console.error("读取申请者信息失败:", basicError);
        const sInfo = Array.isArray(basicRows) ? basicRows[0] : basicRows;
        list.push({
          id: r.id,
          sender_id: r.sender_id,
          sender_name:
            sInfo?.display_name || sInfo?.invite_code || "未知用户",
        });
      }
      setRequests(list);
    } else {
      setRequests([]);
    }

    const { data: fds } = await supabase
      .from("friendships")
      .select("sender_id, receiver_id")
      .or(
        `sender_id.eq.${session.user.id},receiver_id.eq.${session.user.id}`
      )
      .eq("status", "accepted");

    if (fds?.length) {
      const ids = fds.map((f) =>
        f.sender_id === session.user.id ? f.receiver_id : f.sender_id
      );

      const { data: fInfos } = await supabase
        .from("user_info")
        .select("*")
        .in("user_id", ids);

      const { data: settings } = await supabase
        .from("friend_settings")
        .select("*")
        .eq("user_id", session.user.id);

      const onlineIds = Object.keys(
        presenceRef.current?.presenceState() || {}
      );

      const mapped = (fInfos || [])
        .map((f) => {
          const st = settings?.find((s) => s.friend_id === f.user_id);
          return {
            ...f,
            is_online: onlineIds.includes(f.user_id),
            ai_prompt: st?.persona_prompt || "",
            remark_name: st?.remark_name || "",
            is_pinned: !!st?.is_pinned,
            persona_json: st?.persona_json || null,
          };
        })
        .sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0));

      setFriends(mapped);
    } else {
      setFriends([]);
    }
  };

  const upsertFriendSetting = async (friendId: string, patch: any) => {
    if (!session) return;
    const { data: existing } = await supabase
      .from("friend_settings")
      .select("id")
      .eq("user_id", session.user.id)
      .eq("friend_id", friendId)
      .single();

    if (existing) {
      await supabase
        .from("friend_settings")
        .update(patch)
        .eq("id", existing.id);
    } else {
      await supabase.from("friend_settings").insert([
        {
          user_id: session.user.id,
          friend_id: friendId,
          ...patch,
        },
      ]);
    }
  };

  const saveCharacter = async (form: any) => {
    if (!form.name?.trim()) return alert("请至少给 Ta 起个名字！");
    const prompt = buildCharacterPrompt(form);
    await supabase.from("characters").insert([
      {
        user_id: session.user.id,
        name: form.name,
        relation: form.relation,
        persona_prompt: prompt,
        persona_json: form,
      },
    ]);
    await loadData();
  };

  const saveFriendAI = async (friendId: string, form: any) => {
    if (!form.name?.trim()) return alert("请至少给 Ta 起个名字！");
    const prompt = buildCharacterPrompt(form);
    await upsertFriendSetting(friendId, {
      persona_prompt: prompt,
      persona_json: form,
    });
    await loadData();
    return prompt;
  };

  const saveMyProfile = async (form: any) => {
    const profilePrompt = buildMyProfilePrompt(form);
    const displayName = form.name || myInfo?.display_name || "用户";
    const showProfile = !!form.show_profile;

    await supabase
      .from("user_info")
      .update({
        display_name: displayName,
        mbti: form.mbti || "",
        user_mood: form.mood || "",
        user_dialect: form.dialect || "",
        user_profile_prompt: profilePrompt,
        profile_json: form,
        show_profile: showProfile,
      })
      .eq("user_id", session.user.id);

    setMyInfo({
      ...myInfo,
      display_name: displayName,
      mbti: form.mbti || "",
      user_mood: form.mood || "",
      user_dialect: form.dialect || "",
      user_profile_prompt: profilePrompt,
      profile_json: form,
      show_profile: showProfile,
    });
  };

  const saveAvatar = async (file: File) => {
    if (!session) return;
    try {
      const cropped = await fileToCircleAvatar(file, 256);
      const fileName = `avatar-${session.user.id}-${Date.now()}.png`;

      const { error } = await supabase.storage
        .from("avatars")
        .upload(fileName, cropped, { upsert: true });

      if (error) {
        alert("头像上传失败：" + error.message);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(fileName);

      await supabase
        .from("user_info")
        .update({ avatar_url: publicUrl })
        .eq("user_id", session.user.id);

      setMyInfo({ ...myInfo, avatar_url: publicUrl });
    } catch (e: any) {
      alert(e?.message || "头像处理失败");
    }
  };

  const saveRemark = async (friendId: string, remark: string) => {
    await upsertFriendSetting(friendId, { remark_name: remark });
    await loadData();
  };

  const togglePin = async (friendId: string, current: boolean) => {
    await upsertFriendSetting(friendId, { is_pinned: !current });
    await loadData();
  };

  const deleteCharacter = async (id: number) => {
    await supabase.from("characters").delete().eq("id", id);
    if (activeChat?.type === "ai" && activeChat?.data?.id === id) {
      setActiveChat(null);
    }
    await loadData();
  };

  const deleteFriend = async (friendId: string) => {
    await supabase
      .from("friendships")
      .delete()
      .or(
        `and(sender_id.eq.${session.user.id},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${session.user.id})`
      );
    await supabase
      .from("friend_settings")
      .delete()
      .eq("user_id", session.user.id)
      .eq("friend_id", friendId);
    await supabase
      .from("direct_messages")
      .delete()
      .or(
        `and(sender_id.eq.${session.user.id},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${session.user.id})`
      );
    if (activeChat?.data?.user_id === friendId) setActiveChat(null);
    await loadData();
  };

  const acceptRequest = async (id: number) => {
    await supabase
      .from("friendships")
      .update({ status: "accepted" })
      .eq("id", id);
    await loadData();
  };

  const rejectRequest = async (id: number) => {
    await supabase.from("friendships").delete().eq("id", id);
    await loadData();
  };

  const searchUserByCode = async (code: string) => {
    if (code.trim().length !== 6) return null;

    // 通过数据库函数只取资料卡需要的字段；未开启展示时不会返回 10 题答案。
    const { data: cardRows, error: cardError } = await supabase.rpc(
      "get_user_card_by_code",
      { p_code: code.trim() }
    );
    if (cardError) console.error("查询用户资料卡失败:", cardError);
    const target = Array.isArray(cardRows) ? cardRows[0] : cardRows;

    if (!target) return null;

    const base = {
      user_id: target.user_id,
      display_name: target.display_name || target.invite_code,
      invite_code: target.invite_code,
      avatar_url: target.avatar_url || "",
      mbti: target.mbti || "",
      dialect: target.user_dialect || "",
      mood: target.user_mood || "",
      show_profile: !!target.show_profile,
      answers: null as any,
    };

    if (target.show_profile && target.profile_json) {
      const pj = target.profile_json;
      base.answers = {
        q1: pj.q1,
        q2: pj.q2,
        q3: pj.q3,
        q4: pj.q4,
        q5: pj.q5,
        q6: pj.q6,
        q7: pj.q7,
        q8: pj.q8,
        q9: pj.q9,
        q10: pj.q10,
        self_desc: pj.self_desc,
      };
    }

    return base;
  };

  const sendFriendRequest = async (targetUserId: string) => {
    if (!session || !targetUserId) return;
    if (targetUserId === session.user.id) {
      return alert("不能加自己为好友！");
    }

    const { data: exist } = await supabase
      .from("friendships")
      .select("id, status")
      .or(
        `and(sender_id.eq.${session.user.id},receiver_id.eq.${targetUserId}),and(sender_id.eq.${targetUserId},receiver_id.eq.${session.user.id})`
      );

    if (exist?.length) {
      return alert(
        exist[0].status === "accepted"
          ? "你们已经是好友了！"
          : "已经申请过了，等对方同意吧！"
      );
    }

    const { error } = await supabase.from("friendships").insert([
      {
        sender_id: session.user.id,
        receiver_id: targetUserId,
      },
    ]);

    if (error) {
      return alert("发送申请失败：" + error.message);
    }

    alert("🎉 申请已发送！等待对方在信箱确认。");
  };

  return {
    session,
    setSession,
    myInfo,
    setMyInfo,
    characters,
    friends,
    requests,
    activeChat,
    setActiveChat,
    loadData,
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
  };
}
