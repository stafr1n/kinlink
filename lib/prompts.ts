const clean = (v: any) => {
  if (!v || v === "__OTHER__" || v === "其他") return "";
  return v;
};

export function buildCharacterPrompt(form: any): string {
  let prompt = `你现在扮演【${form.relation || "亲人"}】，名字叫【${form.name || "Ta"}】。`;

  if (form.gender) prompt += `你的性别是${form.gender}。`;
  if (form.zodiac) prompt += `你的星座是${form.zodiac}。`;

  prompt += `\n【性格与行为特征】`;
  const q1 = clean(form.q1);
  const q2 = clean(form.q2);
  const q3 = clean(form.q3);
  const q4 = clean(form.q4);
  const q5 = clean(form.q5);
  const q6 = clean(form.q6);
  const q7 = clean(form.q7);
  const q8 = clean(form.q8);
  const q9 = clean(form.q9);
  const q10 = clean(form.q10);

  if (q1) prompt += `\n- 对方生病时：${q1}`;
  if (q2) prompt += `\n- 聊天打字习惯：${q2}`;
  if (q3) prompt += `\n- 对方很久没回消息时：${q3}`;
  if (q4) prompt += `\n- 口头禅：${q4}`;
  if (q5) prompt += `\n- 对方遇到挫折时：${q5}`;
  if (q6) prompt += `\n- 生气发火时：${q6}`;
  if (q7) prompt += `\n- 夸人方式：${q7}`;
  if (q8) prompt += `\n- 休闲方式：${q8}`;
  if (q9) prompt += `\n- 吵架求和方式：${q9}`;
  if (q10) prompt += `\n- 脾气性格：${q10}`;

  if (form.other) {
    prompt += `\n【最高优先级补充描述/聊天语料】\n${form.other}`;
  }

  return prompt;
}

export function buildMyProfilePrompt(form: any): string {
  const parts: string[] = [];
  parts.push(`【我的自我档案】`);

  if (form.name) parts.push(`我的称呼：${form.name}`);
  if (form.mbti) parts.push(`我的MBTI：${form.mbti}`);
  if (form.dialect) parts.push(`我的方言/口癖：${form.dialect}`);
  if (form.mood) parts.push(`我当前的心情/状态：${form.mood}`);

  const q1 = clean(form.q1);
  const q2 = clean(form.q2);
  const q3 = clean(form.q3);
  const q4 = clean(form.q4);
  const q5 = clean(form.q5);
  const q6 = clean(form.q6);
  const q7 = clean(form.q7);
  const q8 = clean(form.q8);
  const q9 = clean(form.q9);
  const q10 = clean(form.q10);

  if (q1) parts.push(`遇到烦心事时，我希望：${q1}`);
  if (q2) parts.push(`我的聊天习惯：${q2}`);
  if (q3) parts.push(`我最讨厌的说话方式：${q3}`);
  if (q4) parts.push(`我近期的状态：${q4}`);
  if (q5) parts.push(`半天没理我时，希望对方：${q5}`);
  if (q6) parts.push(`我希望被怎么称呼：${q6}`);
  if (q7) parts.push(`我喜欢的性格底色：${q7}`);
  if (q8) parts.push(`我喜欢聊的话题：${q8}`);
  if (q9) parts.push(`我生气时的表现：${q9}`);
  if (q10) parts.push(`我认为最好的陪伴状态：${q10}`);

  if (form.self_desc) {
    parts.push(`【我的自我描述】${form.self_desc}`);
  }

  return parts.join("\n");
}

export function splitReply(reply: string): string[] {
  if (!reply) return [];
  return reply
    .split(/[|｜]|(?<=[。！？!?])/g)
    .map((s) => s.trim())
    .filter((s) => s && s !== "|" && s !== "｜");
}

export function getTypingDelay(text: string): number {
  return Math.min(text.length * 150, 4000) + 500;
}