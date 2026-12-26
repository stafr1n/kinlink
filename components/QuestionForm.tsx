"use client";
import React from "react";

type Props = {
  mode: "ta" | "me";
  data: any;
  onChange: (newData: any) => void;
};

const TA_QUESTIONS = [
  { id: "q1", title: "1. 当你生病或者受伤时，Ta的第一反应通常是？", options: ["急得骂你，然后找药", "非常温柔嘘寒问暖", "表面淡定，默默转账", "其他"] },
  { id: "q2", title: "2. Ta 平时的聊天打字习惯是？", options: ["句号狂魔", "感叹号连发！！！", "纯文字没标点", "喜欢用搞笑/老年表情包", "其他"] },
  { id: "q3", title: "3. 如果你很久没回消息，Ta会？", options: ["疯狂连环追问", "默默生闷气，阴阳怪气", "完全不在意", "其他"] },
  { id: "q4", title: "4. Ta 最常说的一句口头禅是哪类的？", options: ["哎哟喂/我的天", "绝了/无语", "听我的，没错", "随便，都行", "其他"] },
  { id: "q5", title: "5. 当你遇到挫折，Ta 的态度是？", options: ["陪你一起吐槽", "讲大道理分析原因", "大不了回家，我养你", "其他"] },
  { id: "q6", title: "6. Ta 生气或者发火时的状态是？", options: ["狂风暴雨，骂完就忘", "冷战，一句话不说", "阴阳怪气，话里有话", "其他"] },
  { id: "q7", title: "7. Ta 夸人的方式是？", options: ["直接疯狂夸", "嘴上不说，但脸上藏不住笑", "傲娇式夸奖，勉强及格", "其他"] },
  { id: "q8", title: "8. Ta 最喜欢的休闲方式是？", options: ["宅家追剧/刷短视频", "找人开黑打游戏", "逛街/唱K/旅游", "健身/户外运动", "其他"] },
  { id: "q9", title: "9. 如果你们发生争吵，Ta 通常怎么给台阶？", options: ["疯狂发表情包试探", "分享一个好笑的视频", "默默点外卖/发红包", "直接发一句别生气了", "其他"] },
  { id: "q10", title: "10. 用一句话形容 Ta 的脾气？", options: ["炮仗脾气，一点就着", "老好人，没脾气", "刀子嘴豆腐心", "固执得像头牛", "其他"] },
];

const ME_QUESTIONS = [
  { id: "q1", title: "1. 当你遇到烦心事时，你更希望 AI 怎么做？", options: ["陪我一起吐槽/骂人", "给我理性的建议", "抱抱我，说点软话哄我", "转移注意力，逗我笑", "其他"] },
  { id: "q2", title: "2. 你平时的聊天习惯是？", options: ["喜欢连发短句", "喜欢发一大段", "用表情包代替文字", "经常“嗯、啊、哦”敷衍", "其他"] },
  { id: "q3", title: "3. 你最讨厌别人（或 AI）用哪种方式跟你说话？", options: ["爹味说教", "查户口式提问", "疯狂刷屏", "永远只说“多喝热水”", "其他"] },
  { id: "q4", title: "4. 你现在的状态（或最近在忙什么）？", options: ["期末周/考研，压力山大", "疯狂找工作/实习", "沉迷某个游戏/二次元", "纯纯摆烂，无所事事", "其他"] },
  { id: "q5", title: "5. 如果你半天没理 AI，你希望它怎么做？", options: ["疯狂找你", "偶尔戳你一下", "默默等待，你回消息时它再热情接话", "其他"] },
  { id: "q6", title: "6. 你希望 AI 用什么昵称称呼你？", options: ["我的小名/网名", "帅哥/美女", "宝子/兄弟", "别搞这些虚的，叫我全名", "其他"] },
  { id: "q7", title: "7. 你希望 AI 的性格底色是？", options: ["温柔治愈", "阳光开朗", "毒舌傲娇（相爱相杀）", "高冷神秘", "其他"] },
  { id: "q8", title: "8. 你平时最喜欢聊什么话题？", options: ["游戏/影视/动漫", "音乐/八卦", "学习/搞钱", "深刻的人生哲理", "其他"] },
  { id: "q9", title: "9. 你生气/吃醋时的表现是？", options: ["直接开喷/吵架", "默默生闷气，变成冷漠怪", "阴阳怪气", "从来不发脾气", "其他"] },
  { id: "q10", title: "10. 你觉得最好的陪伴状态是？", options: ["随时秒回", "各忙各的，但知道对方在", "偶尔深聊一次，灵魂共鸣", "其他"] },
];

const OTHER_KEY = "__OTHER__";

export default function QuestionForm({ mode, data, onChange }: Props) {
  const questions = mode === "ta" ? TA_QUESTIONS : ME_QUESTIONS;

  const isOtherSelected = (q: any) => {
    const val = data[q.id];
    return val === OTHER_KEY || val === "其他" || (!!val && !q.options.includes(val));
  };

  const handleSelect = (q: any, opt: string) => {
    if (opt === "其他") {
      if (!isOtherSelected(q)) {
        onChange({ ...data, [q.id]: OTHER_KEY });
      }
    } else {
      onChange({ ...data, [q.id]: opt });
    }
  };

  const handleOtherInput = (q: any, value: string) => {
    onChange({ ...data, [q.id]: value === "" ? OTHER_KEY : value });
  };

  return (
    <div className="space-y-4 mb-6 max-h-[50vh] overflow-y-auto pr-2">
      {questions.map((q) => {
        const val = data[q.id];
        const otherSelected = isOtherSelected(q);

        return (
          <div key={q.id} className="bg-gray-50 p-4 rounded-xl border border-gray-100">
            <p className="font-bold text-gray-800 text-sm mb-3">{q.title}</p >

            <div className="flex flex-wrap gap-2">
              {q.options.map((opt) => {
                const selected = opt === "其他" ? otherSelected : val === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelect(q, opt)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${
                      selected
                        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                        : "bg-white text-gray-600 border-gray-200 hover:border-blue-300"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {otherSelected && (
              <input
                type="text"
                placeholder="请输入你的专属回答..."
                value={val === OTHER_KEY || val === "其他" ? "" : val}
                onChange={(e) => handleOtherInput(q, e.target.value)}
                className="mt-3 w-full border border-gray-200 p-2.5 rounded-lg text-sm text-gray-900 placeholder-gray-400 outline-none focus:border-blue-400 bg-white"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}