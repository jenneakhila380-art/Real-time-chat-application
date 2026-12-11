const features = [
  {
    icon: "⚡",
    title: "Real-Time Messaging",
    description: "Send and receive messages instantly with no delays.",
    color: "bg-purple-100 text-purple-600",
  },
  {
    icon: "👥",
    title: "Group Chats",
    description: "Create groups and connect with your community.",
    color: "bg-blue-100 text-blue-600",
  },
  {
    icon: "📄",
    title: "File Sharing",
    description: "Share images, documents and more easily.",
    color: "bg-green-100 text-green-600",
  },
  {
    icon: "🛡️",
    title: "Top-Notch Security",
    description: "Your data and conversations are always protected.",
    color: "bg-orange-100 text-orange-600",
  },
  {
    icon: "🔔",
    title: "Instant Notifications",
    description: "Never miss an important message.",
    color: "bg-pink-100 text-pink-600",
  },
  {
    icon: "☁️",
    title: "Cross-Platform",
    description: "Chat seamlessly on any device, anywhere.",
    color: "bg-sky-100 text-sky-600",
  },
];

const chats = [
  { name: "Alex Morgan", message: "Hey! How are you?", time: "10:24 AM", avatar: "👨🏻", color: "bg-orange-100" },
  { name: "Team Dev", message: "Project update today?", time: "9:45 AM", avatar: "👥", color: "bg-blue-100" },
  { name: "Sarah Wilson", message: "Great! 🎉", time: "Yesterday", avatar: "👩🏻", color: "bg-pink-100" },
  { name: "Design Team", message: "New design look", time: "Yesterday", avatar: "👨‍🎨", color: "bg-orange-100" },
  { name: "Mike Chen", message: "See you soon!", time: "Mon", avatar: "👨🏻", color: "bg-slate-200" },
];

function App() {
  return (
    <div className="min-h-screen overflow-hidden bg-white text-[#111344]">

      {/* NAVBAR */}
      <nav className="relative z-10 mx-auto flex max-w-[1400px] items-center justify-between px-6 py-5 lg:px-12">
        <a href="#home" className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-900 to-purple-600 text-2xl text-white shadow-lg">
            ☁
          </span>
          <span className="text-2xl font-extrabold tracking-tight">
            Chat<span className="text-purple-600">Sphere</span>
          </span>
        </a>

        <div className="hidden items-center gap-8 font-semibold text-slate-700 md:flex">
          <a href="#home" className="rounded-full bg-purple-600 px-6 py-3 text-white">Home</a>
          <a href="#features" className="transition hover:text-purple-600">Features</a>
          <a href="#about" className="transition hover:text-purple-600">About</a>
          <a href="#features" className="transition hover:text-purple-600">Explore</a>
        </div>

        <div className="flex items-center gap-3">
          <a href="/login" className="rounded-full border border-purple-500 px-5 py-2.5 font-semibold text-purple-700 transition hover:bg-purple-50">
            Login
          </a>
          <a href="/register" className="rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2.5 font-semibold text-white shadow-lg transition hover:scale-105">
            Sign Up
          </a>
        </div>
      </nav>

      {/* HERO */}
      <section id="home" className="relative bg-gradient-to-br from-[#faf5ff] via-[#f4f3ff] to-[#eaf5ff]">
        <div className="mx-auto grid max-w-[1400px] items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:px-12 lg:py-20">

          {/* Hero text */}
          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-sm font-bold text-indigo-950 shadow-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-green-500"></span>
              Real-Time Messaging Platform
            </span>

            <h1 className="mt-7 text-5xl font-black leading-[1.12] tracking-tight md:text-6xl lg:text-[72px]">
              Chat Smarter,
              <span className="block bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                Connect Better
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
              A modern real-time chat application to stay connected
              with friends, teams and communities – anywhere, anytime.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <a href="/register" className="rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 px-8 py-4 font-bold text-white shadow-xl shadow-purple-200 transition hover:-translate-y-1">
                🚀 Get Started Free →
              </a>

              <a href="#features" className="rounded-full border border-indigo-300 bg-white px-8 py-4 font-bold text-indigo-950 transition hover:bg-purple-50">
                ▶ Explore Features
              </a>
            </div>

            <div className="mt-10 flex items-center gap-4">
              <div className="flex -space-x-3">
                {["👩🏻", "👨🏻", "👩🏽", "👨🏽", "👩🏼"].map((person, i) => (
                  <div key={i} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-purple-100 text-xl shadow-sm">
                    {person}
                  </div>
                ))}
              </div>
              <p className="font-semibold text-slate-700">
                Join our community <span className="text-purple-600">💜</span>
              </p>
            </div>
          </div>

          {/* Chat application preview */}
          <div className="relative">
            <div className="absolute -right-8 top-10 h-64 w-64 rounded-full bg-blue-300/40 blur-3xl"></div>
            <div className="absolute -bottom-8 -left-8 h-64 w-64 rounded-full bg-purple-300/50 blur-3xl"></div>

            <div className="relative overflow-hidden rounded-3xl border border-white bg-white shadow-2xl shadow-indigo-200/70">

              <div className="grid min-h-[430px] grid-cols-[75px_1fr] sm:grid-cols-[90px_1fr]">

                {/* Sidebar */}
                <div className="flex flex-col items-center gap-7 bg-[#171b58] py-7 text-white">
                  <div className="text-3xl">💬</div>
                  <div className="rounded-xl bg-purple-600 px-3 py-3 text-xl">▣</div>
                  <span className="text-xl">👥</span>
                  <span className="text-xl">♙</span>
                  <span className="text-xl">⚙</span>
                  <div className="mt-auto flex h-10 w-10 items-center justify-center rounded-full bg-purple-400">R</div>
                </div>

                {/* Chat body */}
                <div className="min-w-0">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-5">
                    <h3 className="font-extrabold text-indigo-950">Messages</h3>
                    <span className="text-purple-600">•••</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[145px_1fr]">
                    {/* Conversations */}
                    <div className="border-r border-slate-100 p-3">
                      <div className="mb-4 rounded-lg bg-slate-100 px-2 py-2 text-xs text-slate-400">
                        🔍 Search chats...
                      </div>

                      {chats.map((chat) => (
                        <div key={chat.name} className="mb-4 flex items-center gap-2">
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg ${chat.color}`}>
                            {chat.avatar}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold">{chat.name}</p>
                            <p className="truncate text-[10px] text-slate-400">{chat.message}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Selected conversation */}
                    <div className="flex min-w-0 flex-col p-3 sm:p-4">
                      <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100">👨🏻</div>
                        <div>
                          <p className="text-sm font-bold">Alex Morgan</p>
                          <p className="text-[10px] text-green-500">● Online</p>
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col gap-5 py-7 text-xs">
                        <div className="max-w-[90%] self-start rounded-2xl bg-slate-100 p-3">
                          Hey! How are you?
                          <p className="mt-1 text-right text-[9px] text-slate-400">10:24 AM</p>
                        </div>

                        <div className="max-w-[90%] self-end rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 p-3 text-white">
                          I'm great! Working on something exciting. 😊
                          <p className="mt-1 text-right text-[9px] text-purple-100">10:25 AM ✓✓</p>
                        </div>

                        <div className="max-w-[90%] self-start rounded-2xl bg-slate-100 p-3">
                          That's awesome!
                          <p className="mt-1 text-right text-[9px] text-slate-400">10:26 AM</p>
                        </div>

                        <div className="self-center py-1 text-5xl">🐱</div>
                      </div>

                      <div className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-3">
                        <span>😊</span>
                        <span className="flex-1 text-xs text-slate-400">Type a message...</span>
                        <span className="rounded-full bg-purple-600 px-3 py-2 text-white">➤</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="mx-auto max-w-[1400px] px-6 py-20 lg:px-12">
        <div className="text-center">
          <p className="font-extrabold tracking-[3px] text-purple-600">— POWERFUL FEATURES —</p>
          <h2 className="mt-4 text-3xl font-black md:text-4xl">
            Everything You Need for <span className="text-purple-600">Seamless</span> Communication
          </h2>
          <p className="mt-4 text-slate-500">
            Packed with features to make your chatting experience better, faster and more secure.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {features.map((feature) => (
            <div key={feature.title} className="rounded-3xl border border-purple-100 bg-white p-5 text-center shadow-lg shadow-purple-100/40 transition hover:-translate-y-2 hover:shadow-xl">
              <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl ${feature.color}`}>
                {feature.icon}
              </div>
              <h3 className="mt-5 text-base font-extrabold">{feature.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-500">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* PRIVACY BANNER */}
      <section id="about" className="mx-auto max-w-[1400px] px-6 pb-16 lg:px-12">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-500 px-8 py-8 text-white shadow-xl md:flex-row md:px-14">
          <div className="flex items-center gap-6">
            <span className="text-5xl">🛡️</span>
            <div className="hidden h-14 w-px bg-white/40 md:block"></div>
            <div>
              <h2 className="text-2xl font-extrabold">Your Privacy, Our Priority</h2>
              <p className="mt-2 text-sm text-white/85">
                Secure authentication and privacy-focused conversations.
              </p>
            </div>
          </div>

          <a href="/register" className="whitespace-nowrap rounded-full bg-white px-8 py-4 font-bold text-indigo-700 transition hover:scale-105">
            Join Now →
          </a>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-100 px-6 py-8 text-center text-sm text-slate-500">
        © 2026 ChatSphere. All rights reserved.
        <p className="mt-2">Connect. Communicate. Collaborate.</p>
      </footer>

    </div>
  );
}

export default App;