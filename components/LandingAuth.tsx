"use client";
import React from "react";

export default function LandingAuth(props: any) {
  const {
    session,
    isLanding,
    setIsLanding,
    showAboutProduct,
    setShowAboutProduct,
    showAboutUs,
    setShowAboutUs,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    isLogin,
    setIsLogin,
    authError,
    authLoading,
    handleAuth,
  } = props;

  if (session) return null;

  if (!isLanding) {
    return (
      <main className="flex flex-col min-h-screen items-center justify-center relative overflow-hidden bg-[#f4f7fc] py-10 px-4">
        <div className="absolute top-[-10%] left-[-10%] w-[35rem] h-[35rem] bg-blue-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-50 pointer-events-none"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[35rem] h-[35rem] bg-indigo-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-50 pointer-events-none"></div>

        <div className="relative z-10 bg-white/80 backdrop-blur-2xl p-8 md:p-10 rounded-[2rem] shadow-[0_8px_40px_rgb(0,0,0,0.06)] border border-white max-w-md w-full">
          <div className="text-center mb-8 flex flex-col items-center">
            <img
              src="/logo.png"
              alt="KinLink Logo"
              className="w-16 h-16 mb-4 object-contain drop-shadow-md"
            />
            <h1 className="text-3xl font-extrabold text-gray-800 tracking-tight mb-2">
              亲连 KinLink
            </h1>
            <p className="text-gray-500 text-sm tracking-wide">
              连接时空，让陪伴没有距离
            </p >
          </div>

          {authError && (
            <div className="bg-red-50 text-red-500 text-sm p-3 rounded-lg mb-6 text-center border border-red-100">
              {authError}
            </div>
          )}

          <div className="space-y-4">
            <input
              type="email"
              placeholder="请输入邮箱地址"
              className="w-full bg-gray-50/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="请输入密码"
              className="w-full bg-gray-50/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {!isLogin && (
              <input
                type="password"
                placeholder="请再次确认密码"
                className="w-full bg-gray-50/50 border border-gray-200 p-4 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 focus:bg-white transition-all text-sm text-gray-900 placeholder-gray-500"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            )}
            <button
              onClick={handleAuth}
              disabled={authLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-xl font-bold transition-all shadow-lg shadow-blue-500/30 active:scale-[0.98]"
            >
              {authLoading
                ? "处理中..."
                : isLogin
                ? "进入星海"
                : "注册新账号"}
            </button>
          </div>

          <div className="mt-8 flex justify-between items-center text-sm text-gray-500 px-2">
            <p
              className="cursor-pointer hover:text-blue-600 transition-colors font-medium"
              onClick={() => setIsLogin(!isLogin)}
            >
              {isLogin ? "去注册" : "去登录"}
            </p >
            <p
              className="cursor-pointer hover:text-blue-600 transition-colors"
              onClick={() => setIsLanding(true)}
            >
              返回首页
            </p >
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-col min-h-screen items-center justify-center relative overflow-hidden bg-[#f4f7fc] font-sans px-4 py-10">
      <div className="absolute top-[-10%] left-[-10%] w-[40rem] h-[40rem] bg-blue-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-40 pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[40rem] h-[40rem] bg-indigo-200 rounded-full mix-blend-multiply filter blur-[100px] opacity-40 pointer-events-none"></div>

      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-3xl">
        <div className="mb-6 md:mb-8 flex items-center gap-3 md:gap-4">
          <img
            src="/logo.png"
            alt="KinLink Logo"
            className="w-12 h-12 md:w-16 md:h-16 object-contain drop-shadow-lg"
          />
          <span className="text-3xl md:text-4xl font-extrabold text-gray-800 tracking-tighter">
            亲连 KinLink
          </span>
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold text-gray-900 mb-4 md:mb-6 leading-tight tracking-tight px-2">
          连接时空，
          <br className="hidden md:block" />
          让陪伴没有距离。
        </h1>
        <p className="text-base md:text-lg text-gray-500 mb-10 max-w-2xl leading-relaxed font-light px-4">
          真人在线，就极速直连；
          <br className="hidden md:block" />
          Ta 忙碌或离线，就唤醒专属 AI 代聊陪伴。让每一次想念，都有回应。
        </p >

        <button
          onClick={() => setIsLanding(false)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-10 py-4 rounded-full text-lg font-bold transition-all shadow-[0_10px_40px_rgba(37,99,235,0.3)] hover:shadow-[0_10px_40px_rgba(37,99,235,0.5)] active:scale-95 flex items-center gap-3"
        >
          开启羁绊 <span className="text-blue-200 text-xl">→</span>
        </button>

        <div className="mt-12 md:mt-16 flex flex-col md:flex-row gap-3 md:gap-5 text-sm text-gray-500 w-full md:w-auto px-6">
          <button
            onClick={() => setShowAboutProduct(true)}
            className="bg-white/60 backdrop-blur-sm border border-white px-6 py-3 rounded-full hover:bg-white transition-colors shadow-sm font-medium w-full md:w-auto"
          >
            关于产品
          </button>
          <button
            onClick={() => setShowAboutUs(true)}
            className="bg-white/60 backdrop-blur-sm border border-white px-6 py-3 rounded-full hover:bg-white transition-colors shadow-sm font-medium w-full md:w-auto"
          >
            关于我们
          </button>
        </div>
      </div>

      {showAboutProduct && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[2rem] p-6 md:p-8 max-w-lg w-full shadow-2xl relative max-h-[85vh] overflow-y-auto">
            <button
              onClick={() => setShowAboutProduct(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-800 bg-gray-100 rounded-full w-8 h-8 flex items-center justify-center"
            >
              ✕
            </button>
            <h2 className="text-2xl font-bold mb-4 text-gray-800">关于产品</h2>
            <div className="text-gray-600 space-y-4 text-sm leading-relaxed">
              <p>
                <strong className="text-gray-800">亲连 KinLink</strong>{" "}
                是一个致力于打破时空界限的数字陪伴平台。
              </p >
              <p>
                我们融合了先进的大语言模型与实时通讯技术，为你提供两种维度的连接：
              </p >
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="text-blue-600">灵魂克隆</strong>
                  ：通过一键解析聊天记录，精准提取你或亲人朋友的口吻、性格与专属回忆。
                </li>
                <li>
                  <strong className="text-blue-600">双模式无缝切换</strong>
                  ：Ta 在线时，你们可以极速直连；Ta 忙碌或离线时，随时唤醒基于
                  Ta 人格打造的“AI 替身”继续陪伴。
                </li>
              </ul>
              <p>让距离不再是亲情的阻碍，让每一份思念都能得到回音。</p >
            </div>
          </div>
        </div>
      )}

      {showAboutUs && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[2rem] p-6 md:p-8 max-w-lg w-full shadow-2xl relative max-h-[85vh] overflow-y-auto">
            <button
              onClick={() => setShowAboutUs(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-800 bg-gray-100 rounded-full w-8 h-8 flex items-center justify-center"
            >
              ✕
            </button>
            <h2 className="text-2xl font-bold mb-6 text-gray-800">关于我们</h2>
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                  项目背景
                </h3>
                <p className="text-gray-800 text-sm font-medium">
                  本网页由北京邮电大学雏雁计划项目组“亲连KinLink”开发而成。
                </p >
                <p className="text-gray-500 text-xs mt-1">
                  由项目主要成员提供思路，Deepseek 辅助完成。
                </p >
              </div>
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                  核心团队
                </h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-2">
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">
                      项目负责人
                    </span>
                    <p className="font-bold text-gray-800 text-sm">星火异人</p >
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">
                      思路提供者
                    </span>
                    <p className="font-bold text-gray-800 text-sm">
                      星火异人 / 枕流
                    </p >
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">
                      开发者
                    </span>
                    <p className="font-bold text-gray-800 text-sm">
                      星火异人 / 成嶋亮
                    </p >
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">
                      项目成员
                    </span>
                    <p className="font-bold text-gray-800 text-sm leading-tight">
                      成嶋亮 / Anakin / haha哈哈哈hhh
                    </p >
                  </div>
                </div>
              </div>
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                  技术支持平台
                </h3>
                <div className="flex flex-wrap gap-2">
                  {["Deepseek", "Netlify", "Supabase", "Github"].map(
                    (tech) => (
                      <span
                        key={tech}
                        className="px-2 py-1 bg-blue-50 text-blue-600 rounded-md text-[11px] font-bold border border-blue-100"
                      >
                        {tech}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
