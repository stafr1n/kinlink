"use client";
import { useState } from "react";

// 题目配置
const QUESTIONS = [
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

export default function QuestionForm({ data, onChange }: { data: any, onChange: (newData: any) => void }) {
  const handleSelect = (qId: string, value: string) => {
    onChange({ ...data, [qId]: value });
  };

  return (
    <div className="space-y-4 mb-6 max-h-[50vh] overflow-y-auto pr-2">
      {QUESTIONS.map((q) => (
        <div key={q.id} className="bg-gray-50 p-4 rounded-xl border border-gray-100">
          <p className="font-bold text-gray-800 text-sm mb-3">{q.title}</p >
          <div className="flex flex-wrap gap-2">
            {q.options.map((opt) => (
              <button
                key={opt}
                onClick={() => handleSelect(q.id, opt === "其他" ? "自定义" : opt)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all ${
                  data[q.id] === (opt === "其他" ? "自定义" : opt)
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-gray-600 border-gray-200 hover:border-blue-300"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          {data[q.id] === "自定义" && (
            <input
              type="text"
              placeholder="请输入你的专属回答..."
              className="mt-3 w-full border p-2 rounded-lg text-sm text-gray-900 outline-none focus:border-blue-400 bg-white"
              onChange={(e) => onChange({ ...data, [q.id]: e.target.value })}
            />
          )}
        </div>
      ))}
    </div>
  );
}