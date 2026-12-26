export type Character = {
  id: number;
  user_id: string;
  name: string;
  persona_prompt: string;
  relation: string;
  is_public: boolean;
  persona_json?: any;
};

export type Friend = {
  user_id: string;
  display_name: string;
  invite_code: string;
  is_online?: boolean;
  ai_prompt?: string;
  remark_name?: string;
  is_pinned?: boolean;
  mbti?: string;
  user_mood?: string;
  user_dialect?: string;
  user_profile_prompt?: string;
  avatar_url?: string;
  show_profile?: boolean;
  profile_json?: any;
  persona_json?: any;
};

export type FriendRequest = {
  id: number;
  sender_id: string;
  sender_name: string;
};

export type ChatMessage = {
  role: string;
  content: string;
  isMe?: boolean;
  isImage?: boolean;
};

export type QuestionMode = "ta" | "me";