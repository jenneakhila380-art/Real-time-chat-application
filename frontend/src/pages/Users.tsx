
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { getUsers,
  createGroup,
  getMyGroups,
   type ChatUser,
  type ChatGroup,
} from "../services/api";

interface Message {
  id: string;
  text: string;
  sender: string;
  receiver: string;
  createdAt?: string;
  read?: boolean;
  deletedForEveryone?: boolean;
  edited?: boolean;
  replyTo?: {
    id: string;
    text: string;
    sender: string;
  };
}

interface IncomingMessage {
  _id: string;
  text: string;
  sender: string;
  receiver: string;
  createdAt?: string;
  read?: boolean;
  deletedForEveryone?: boolean;
  edited?: boolean;
  replyTo?: {
    _id?: string;
    id?: string;
    text: string;
    sender: string;
  };
}

type MenuAction = "reply" | "copy" | "edit" | "forMe" | "everyone";
type Theme = "light" | "dark";

const formatMessageTime = (createdAt?: string) => {
  if (!createdAt) return "";
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
};

function Users() {
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedUser, setSelectedUser] = useState<ChatUser | null>(null);
  const [groups, setGroups] = useState<ChatGroup[]>([]);
const [showCreateGroup, setShowCreateGroup] = useState(false);
const [groupName, setGroupName] = useState("");
const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
const [groupLoading, setGroupLoading] = useState(false);
const [groupError, setGroupError] = useState("");

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const navigate = useNavigate();

const [profileMenuOpen, setProfileMenuOpen] = useState(false);

const [currentUser] = useState(() => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
});

  const [theme, setTheme] = useState<Theme>(() => {
    return localStorage.getItem("chatsphere-theme") === "dark"
      ? "dark"
      : "light";
  });

  const isDark = theme === "dark";

  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const selectedUserRef = useRef<ChatUser | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const pageBg = isDark ? "bg-[#191522]" : "bg-[#FAF5FF]";
  const panelBg = isDark ? "bg-[#211B2C]" : "bg-white";
  const surfaceBg = isDark ? "bg-[#30243F]" : "bg-[#F0E4FA]";
  const primaryText = isDark ? "text-[#F0E8FF]" : "text-[#49345D]";
  const secondaryText = isDark ? "text-[#BDB0CE]" : "text-[#806D91]";
  const borderColor = isDark ? "border-[#3B304B]" : "border-[#E9DDF3]";
  const accentBg = isDark ? "bg-[#8D68C9]" : "bg-[#A477D5]";
  const accentText = isDark ? "text-[#B895F5]" : "text-[#8D5DBB]";
  const hoverBg = isDark ? "hover:bg-[#30243F]" : "hover:bg-[#F7F0FC]";
  const inputBg = isDark ? "bg-[#30243F]" : "bg-[#F8F3FC]";
  const sentBubble = isDark ? "bg-[#8D68C9] text-white" : "bg-[#EADCF8] text-[#49345D]";
  const receivedBubble = isDark
    ? "bg-[#30243F] text-[#F0E8FF]"
    : "bg-white text-[#49345D]";

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    localStorage.setItem("chatsphere-theme", theme);
  }, [theme]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, selectedUser?._id]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setSelectedMessageId(null);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const data = await getUsers();
        setUsers(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load users");
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);
  useEffect(() => {
  const fetchGroups = async () => {
    try {
      const data = await getMyGroups();
      setGroups(data);
    } catch (err) {
      console.error("Fetch groups error:", err);
    }
  };

  fetchGroups();
}, []);
const toggleGroupMember = (userId: string) => {
  setSelectedMembers((previous) =>
    previous.includes(userId)
      ? previous.filter((id) => id !== userId)
      : [...previous, userId]
  );
};

const handleCreateGroup = async () => {
  if (!groupName.trim()) {
    setGroupError("Please enter a group name.");
    return;
  }

  if (selectedMembers.length === 0) {
    setGroupError("Please select at least one member.");
    return;
  }

  try {
    setGroupLoading(true);
    setGroupError("");

    const newGroup = await createGroup(
      groupName.trim(),
      selectedMembers
    );

    setGroups((previous) => [newGroup, ...previous]);

    setGroupName("");
    setSelectedMembers([]);
    setShowCreateGroup(false);
  } catch (err) {
    setGroupError(
      err instanceof Error ? err.message : "Unable to create group"
    );
  } finally {
    setGroupLoading(false);
  }
};

  const markMessagesRead = (
    senderId: string,
    callback?: (success: boolean) => void
  ) => {
    const socket = socketRef.current;

    if (!socket?.connected) {
      callback?.(false);
      return;
    }

    socket.emit(
      "markMessagesRead",
      { senderId },
      (response: { success: boolean }) => callback?.(response.success)
    );
  };

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      setChatError("Please log in to use messaging.");
      return;
    }

    const socket = io("http://localhost:5000", {
      auth: { token },
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Connected to ChatSphere:", socket.id);
      setChatError("");
    });

    socket.on("connect_error", (err) => {
      console.error("Socket connection error:", err.message);
      setChatError("Unable to connect to chat server.");
    });

    socket.on("newMessage", (data: IncomingMessage) => {
      const currentUser = selectedUserRef.current;
      if (!currentUser) return;

      const isCurrentConversation =
        data.sender === currentUser._id ||
        data.receiver === currentUser._id;

      if (!isCurrentConversation) {
        setUsers((previous) =>
          previous.map((user) =>
            user._id === data.sender
              ? { ...user, unreadCount: (user.unreadCount || 0) + 1 }
              : user
          )
        );
        return;
      }

      setMessages((previous) => {
        const existing = previous[currentUser._id] || [];

        if (existing.some((msg) => msg.id === data._id)) return previous;

        return {
          ...previous,
          [currentUser._id]: [
            ...existing,
            {
              id: data._id,
              text: data.text,
              sender: data.sender,
              receiver: data.receiver,
              createdAt: data.createdAt,
              read: data.read ?? false,
              edited: data.edited ?? false,
              replyTo: data.replyTo
                ? {
                    id: data.replyTo._id || data.replyTo.id || "",
                    text: data.replyTo.text,
                    sender: data.replyTo.sender,
                  }
                : undefined,
            },
          ],
        };
      });

      if (data.sender === currentUser._id) {
        markMessagesRead(data.sender);
      }
    });

    socket.on("userTyping", (data: { senderId: string }) => {
      if (selectedUserRef.current?._id === data.senderId) {
        setIsTyping(true);
      }
    });

    socket.on("userStoppedTyping", (data: { senderId: string }) => {
      if (selectedUserRef.current?._id === data.senderId) {
        setIsTyping(false);
      }
    });

    socket.on(
      "messagesRead",
      (data: { readerId: string; messageIds: string[] }) => {
        const readIds = new Set(data.messageIds);

        setMessages((previous) => {
          const updated = { ...previous };

          Object.keys(updated).forEach((key) => {
            updated[key] = updated[key].map((msg) =>
              readIds.has(msg.id) ? { ...msg, read: true } : msg
            );
          });

          return updated;
        });
      }
    );

    socket.on(
      "messageDeleted",
      (data: { messageId: string; action: "forMe" | "everyone" }) => {
        setMessages((previous) => {
          const updated = { ...previous };

          Object.keys(updated).forEach((key) => {
            if (data.action === "forMe") {
              updated[key] = updated[key].filter(
                (msg) => msg.id !== data.messageId
              );
            } else {
              updated[key] = updated[key].map((msg) =>
                msg.id === data.messageId
                  ? { ...msg, text: "", deletedForEveryone: true }
                  : msg
              );
            }
          });

          return updated;
        });
      }
    );

    socket.on(
      "messageEdited",
      (data: { messageId: string; text: string }) => {
        setMessages((previous) => {
          const updated = { ...previous };

          Object.keys(updated).forEach((key) => {
            updated[key] = updated[key].map((msg) =>
              msg.id === data.messageId
                ? { ...msg, text: data.text, edited: true }
                : msg
            );
          });

          return updated;
        });
      }
    );

    socket.on(
      "userStatusChanged",
      (data: { userId: string; isOnline: boolean }) => {
        setUsers((previous) =>
          previous.map((user) =>
            user._id === data.userId
              ? { ...user, isOnline: data.isOnline }
              : user
          )
        );

        setSelectedUser((previous) =>
          previous?._id === data.userId
            ? { ...previous, isOnline: data.isOnline }
            : previous
        );
      }
    );

    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);

      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!selectedUser) return;

    let isActive = true;

    setIsTyping(false);
    setMessage("");
    setReplyingTo(null);
    setEditingMessage(null);
    setSelectedMessageId(null);

    const fetchMessages = async () => {
      setChatLoading(true);
      setChatError("");

      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `http://localhost:5000/api/messages/${selectedUser._id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load messages");
        }

        const formattedMessages: Message[] = data.map(
          (msg: IncomingMessage) => ({
            id: msg._id,
            text: msg.text,
            sender: msg.sender,
            receiver: msg.receiver,
            createdAt: msg.createdAt,
            read: msg.read ?? false,
            deletedForEveryone: msg.deletedForEveryone ?? false,
            edited: msg.edited ?? (msg as any).isEdited ?? false,
            replyTo: msg.replyTo
              ? {
                  id: msg.replyTo._id || msg.replyTo.id || "",
                  text: msg.replyTo.text,
                  sender: msg.replyTo.sender,
                }
              : undefined,
          })
        );

        if (isActive) {
          setMessages((previous) => ({
            ...previous,
            [selectedUser._id]: formattedMessages,
          }));

          markMessagesRead(selectedUser._id, (success) => {
            if (!success || !isActive) return;

            setMessages((previous) => ({
              ...previous,
              [selectedUser._id]: (previous[selectedUser._id] || []).map(
                (msg) =>
                  msg.sender === selectedUser._id
                    ? { ...msg, read: true }
                    : msg
              ),
            }));

            setUsers((previous) =>
              previous.map((user) =>
                user._id === selectedUser._id
                  ? { ...user, unreadCount: 0 }
                  : user
              )
            );

            setSelectedUser((previous) =>
              previous?._id === selectedUser._id
                ? { ...previous, unreadCount: 0 }
                : previous
            );
          });
        }
      } catch (err) {
        if (isActive) {
          setChatError(
            err instanceof Error ? err.message : "Unable to load messages"
          );
        }
      } finally {
        if (isActive) setChatLoading(false);
      }
    };

    fetchMessages();

    return () => {
      isActive = false;
    };
  }, [selectedUser?._id]);

  const handleMessageChange = (value: string) => {
    setMessage(value);

    if (editingMessage) return;

    const socket = socketRef.current;
    if (!selectedUser || !socket?.connected) return;

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);

    if (value.trim()) {
      socket.emit("typing", { receiverId: selectedUser._id });

      typingTimerRef.current = setTimeout(() => {
        socket.emit("stopTyping", { receiverId: selectedUser._id });
      }, 1500);
    } else {
      socket.emit("stopTyping", { receiverId: selectedUser._id });
    }
  };

  const sendMessage = () => {
    if (!message.trim() || !selectedUser) return;

    const socket = socketRef.current;

    if (!socket?.connected) {
      setChatError("Chat server is not connected. Please try again.");
      return;
    }

    const textToSend = message.trim();

    if (editingMessage) {
      socket.emit(
        "editMessage",
        { messageId: editingMessage.id, text: textToSend },
        (response: { success: boolean; message?: string }) => {
          if (!response.success) {
            setChatError(response.message || "Unable to edit message.");
            return;
          }

          setMessages((previous) => ({
            ...previous,
            [selectedUser._id]: (previous[selectedUser._id] || []).map((msg) =>
              msg.id === editingMessage.id
                ? { ...msg, text: textToSend, edited: true }
                : msg
            ),
          }));

          setMessage("");
          setEditingMessage(null);
          setChatError("");
        }
      );

      return;
    }

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);

    socket.emit("stopTyping", { receiverId: selectedUser._id });

    socket.emit(
      "sendMessage",
      {
        receiverId: selectedUser._id,
        text: textToSend,
        replyTo: replyingTo?.id || null,
      },
      (response: {
        success: boolean;
        message?: string | IncomingMessage;
      }) => {
        if (response.success) {
          setMessage("");
          setReplyingTo(null);
          setChatError("");
        } else {
          setChatError(
            typeof response.message === "string"
              ? response.message
              : "Message could not be sent."
          );
        }
      }
    );
  };

  const handleDeleteMessage = (
    messageId: string,
    action: "forMe" | "everyone"
  ) => {
    const socket = socketRef.current;

    if (!socket?.connected) {
      setChatError("Chat server is not connected.");
      return;
    }

    socket.emit(
      "deleteMessage",
      { messageId, action },
      (response: { success: boolean; message?: string }) => {
        if (!response.success) {
          setChatError(response.message || "Failed to delete message");
          return;
        }

        setSelectedMessageId(null);
        setChatError("");
      }
    );
  };

  const handleMenuAction = async (
    action: MenuAction,
    msg: Message,
    isSentByMe: boolean
  ) => {
    setSelectedMessageId(null);

    if (action === "reply") {
      setReplyingTo(msg);
      setEditingMessage(null);
      setMessage("");
      return;
    }

    if (action === "copy") {
      try {
        await navigator.clipboard.writeText(msg.text);
        setChatError("");
      } catch {
        setChatError("Unable to copy message.");
      }
      return;
    }

    if (action === "edit" && isSentByMe) {
      setEditingMessage(msg);
      setReplyingTo(null);
      setMessage(msg.text);
      return;
    }

    if (action === "forMe") {
      handleDeleteMessage(msg.id, "forMe");
      return;
    }

    if (action === "everyone" && isSentByMe) {
      handleDeleteMessage(msg.id, "everyone");
    }
  };

  const filteredUsers = users.filter((user) =>
    `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase())
  );

  const currentMessages = selectedUser
    ? messages[selectedUser._id] || []
    : [];

  return (
    <div className={`h-[calc(100dvh-80px)] min-h-[560px] overflow-hidden p-2 sm:p-4 ${pageBg}`}>
      <div className={`mx-auto flex h-full max-w-7xl flex-col overflow-hidden rounded-2xl border shadow-lg ${panelBg} ${borderColor}`}>

        {/* Top heading */}
        <div className={`flex shrink-0 items-center justify-between border-b px-4 py-3 ${panelBg} ${borderColor}`}>
          <div>
            <h1 className={`text-xl font-bold ${primaryText}`}>ChatSphere</h1>
            <p className={`text-xs ${secondaryText}`}>Stay connected, anytime.</p>
          </div>

          <div className="flex items-center gap-3">
            <span className={`hidden rounded-full px-3 py-1 text-xs font-semibold sm:inline-block ${surfaceBg} ${accentText}`}>
              {users.length} people
            </span>

            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className={`flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium transition ${borderColor} ${hoverBg} ${primaryText}`}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              <span>{isDark ? "☀️" : "🌙"}</span>
              <span className="hidden sm:inline">
                {isDark ? "Light mode" : "Dark mode"}
              </span>
            </button>
            <div className="relative">
  <button
    type="button"
    onClick={() => setProfileMenuOpen((previous) => !previous)}
    className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 ${borderColor} ${surfaceBg} ${accentText} font-bold`}
    title="My Profile"
  >
    {currentUser?.profilePicture ? (
      <img
        src={currentUser.profilePicture}
        alt="My profile"
        className="h-full w-full object-cover"
      />
    ) : (
      currentUser?.name?.charAt(0).toUpperCase() || "U"
    )}
  </button>

  {profileMenuOpen && (
    <div className={`absolute right-0 top-12 z-50 w-56 rounded-xl border p-3 shadow-xl ${panelBg} ${borderColor}`}>
      <p className={`font-semibold ${primaryText}`}>
        {currentUser?.name || "User"}
      </p>
      <p className={`mb-3 truncate text-xs ${secondaryText}`}>
        {currentUser?.email || ""}
      </p>

      <button
        type="button"
        onClick={() => navigate("/profile")}
        className={`w-full rounded-lg px-3 py-2 text-left text-sm ${primaryText} ${hoverBg}`}
      >
        👤 My Profile
      </button>

      <button
        type="button"
        onClick={() => {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/login");
        }}
        className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-500 hover:bg-red-500/10"
      >
        ↪ Logout
      </button>
    </div>
  )}
</div>
          </div>
        </div>

        {/* Main layout */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[310px_minmax(0,1fr)]">

   {/* Sidebar */}
<aside className={`min-h-0 flex-col border-r ${borderColor} ${panelBg} ${selectedUser ? "hidden md:flex" : "flex"}`}>
  <div className={`shrink-0 border-b p-3 ${borderColor}`}>
    <div className="mb-3 flex items-center justify-between">
      <h2 className={`font-semibold ${primaryText}`}>Chats</h2>

      <button
        type="button"
        onClick={() => {
          setShowCreateGroup(true);
          setGroupError("");
        }}
        className={`rounded-lg px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 ${accentBg}`}
      >
        + New Group
      </button>
    </div>

    <input
      type="text"
      placeholder="Search people..."
      value={search}
      onChange={(e) => setSearch(e.target.value)}
      className={`w-full rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#B895F5] ${inputBg} ${primaryText}`}
    />
  </div>

  
            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading && (
                <p className={`p-5 text-sm ${secondaryText}`}>Loading chats...</p>
              )}

              {error && (
                <p className="p-5 text-sm text-red-500">{error}</p>
              )}

              {!loading && !error && filteredUsers.length === 0 && (
                <p className={`p-5 text-sm ${secondaryText}`}>No people found.</p>
              )}

              {filteredUsers.map((user) => (
                <button
                  key={user._id}
                  onClick={() => setSelectedUser(user)}
                  className={`flex w-full items-center gap-3 border-b px-3 py-3 text-left transition ${borderColor} ${hoverBg} ${
                    selectedUser?._id === user._id ? surfaceBg : ""
                  }`}
                >
                  <div className="relative shrink-0">
                    {user.profilePicture ? (
                      <img
                        src={user.profilePicture}
                        alt={user.name}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    ) : (
                      <div className={`flex h-12 w-12 items-center justify-center rounded-full text-lg font-semibold ${surfaceBg} ${accentText}`}>
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 ${isDark ? "border-[#211B2C]" : "border-white"} ${user.isOnline ? "bg-green-500" : "bg-slate-400"}`} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className={`truncate font-semibold ${primaryText}`}>{user.name}</p>
                    <p className={`mt-1 text-xs ${secondaryText}`}>
                      {user.isOnline ? "Online" : "Offline"}
                    </p>
                  </div>

                  {user.unreadCount > 0 && (
                    <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold text-white ${accentBg}`}>
                      {user.unreadCount > 99 ? "99+" : user.unreadCount}
                    </span>
                  )}
                </button>
              ))}
           {/* Groups Section */}
{groups.length > 0 && (
  <div className="border-b">
    <p className={`px-3 py-2 text-xs font-semibold uppercase ${secondaryText}`}>
      Groups
    </p>

    {groups.map((group) => (
      <div
        key={group._id}
        className={`flex items-center gap-3 px-3 py-3 ${hoverBg}`}
      >
        <div className={`flex h-12 w-12 items-center justify-center rounded-full ${surfaceBg} ${accentText}`}>
          👥
        </div>

        <div className="min-w-0 flex-1">
          <p className={`truncate font-semibold ${primaryText}`}>
            {group.name}
          </p>
          <p className={`text-xs ${secondaryText}`}>
            {group.members.length} members
          </p>
        </div>
      </div>
    ))}
  </div>
)} </div>
          </aside>
          {/* Create Group Modal */}
{showCreateGroup && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
    <div className={`w-full max-w-md rounded-2xl p-5 shadow-2xl ${panelBg}`}>
      <div className="mb-5 flex items-center justify-between">
        <h2 className={`text-xl font-semibold ${primaryText}`}>
          Create New Group
        </h2>

        <button
          type="button"
          onClick={() => {
            setShowCreateGroup(false);
            setGroupError("");
          }}
          className={`text-2xl ${secondaryText}`}
        >
          ×
        </button>
      </div>

      <label className={`mb-2 block text-sm font-medium ${primaryText}`}>
        Group Name
      </label>

      <input
        type="text"
        value={groupName}
        onChange={(e) => setGroupName(e.target.value)}
        placeholder="Enter group name"
        maxLength={50}
        className={`mb-4 w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#B895F5] ${borderColor} ${inputBg} ${primaryText}`}
      />

      <p className={`mb-3 text-sm font-semibold ${primaryText}`}>
        Select Members ({selectedMembers.length})
      </p>

      <div className={`max-h-64 overflow-y-auto rounded-xl border ${borderColor}`}>
        {users
          .filter((user) => user._id !== currentUser?._id)
          .map((user) => (
            <label
              key={user._id}
              className={`flex cursor-pointer items-center gap-3 border-b p-3 last:border-0 ${borderColor} ${hoverBg}`}
            >
              <input
                type="checkbox"
                checked={selectedMembers.includes(user._id)}
                onChange={() => toggleGroupMember(user._id)}
                className="h-4 w-4 accent-purple-500"
              />

              {user.profilePicture ? (
                <img
                  src={user.profilePicture}
                  alt={user.name}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className={`flex h-10 w-10 items-center justify-center rounded-full font-semibold ${surfaceBg} ${accentText}`}>
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-medium ${primaryText}`}>
                  {user.name}
                </p>
                <p className={`truncate text-xs ${secondaryText}`}>
                  {user.email}
                </p>
              </div>
            </label>
          ))}
      </div>

      {groupError && (
        <p className="mt-3 text-sm text-red-500">{groupError}</p>
      )}

      <button
        type="button"
        onClick={handleCreateGroup}
        disabled={groupLoading}
        className={`mt-5 w-full rounded-xl py-3 font-semibold text-white transition hover:brightness-110 disabled:opacity-50 ${accentBg}`}
      >
        {groupLoading ? "Creating..." : "Create Group"}
      </button>
    </div>
  </div>
)}
          {/* Chat panel */}
          <section className={`min-h-0 flex-col overflow-hidden ${selectedUser ? "flex" : "hidden md:flex"}`}>
            {selectedUser ? (
              <>
                {/* Chat header */}
                <div className={`flex shrink-0 items-center gap-3 border-b px-4 py-3 ${surfaceBg} ${borderColor}`}>
                  <button
                    type="button"
                    onClick={() => setSelectedUser(null)}
                    className={`mr-1 text-xl md:hidden ${primaryText}`}
                    aria-label="Back"
                  >
                    ←
                  </button>

                  {selectedUser.profilePicture ? (
                    <img
                      src={selectedUser.profilePicture}
                      alt={selectedUser.name}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full font-semibold ${panelBg} ${accentText}`}>
                      {selectedUser.name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div>
                    <h2 className={`font-semibold ${primaryText}`}>{selectedUser.name}</h2>
                    <p className={`text-xs ${secondaryText}`}>
                      {isTyping ? "Typing..." : selectedUser.isOnline ? "Online" : "Offline"}
                    </p>
                  </div>
                </div>

                {/* Messages */}
                <div className={`relative min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6 ${isDark ? "bg-[#191522]" : "bg-[#FAF5FF]"}`}>
                  <div
                    className="pointer-events-none absolute inset-0 opacity-[0.12]"
                    style={{
                      backgroundImage: isDark
                        ? "radial-gradient(#B895F5 0.7px, transparent 0.7px)"
                        : "radial-gradient(#A477D5 0.7px, transparent 0.7px)",
                      backgroundSize: "18px 18px",
                    }}
                  />

                  <div className="relative z-10 space-y-3">
                    {chatLoading ? (
                      <p className={`py-6 text-center text-sm ${secondaryText}`}>
                        Loading messages...
                      </p>
                    ) : currentMessages.length === 0 ? (
                      <div className={`mx-auto mt-16 max-w-sm rounded-xl p-4 text-center text-sm shadow-sm ${surfaceBg} ${primaryText}`}>
                        ✨ Start your conversation with {selectedUser.name}.
                      </div>
                    ) : (
                      currentMessages.map((msg) => {
                        const isSentByMe = msg.sender !== selectedUser._id;
                        const isMenuOpen = selectedMessageId === msg.id;

                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isSentByMe ? "justify-end" : "justify-start"}`}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              if (!msg.deletedForEveryone) {
                                setSelectedMessageId(msg.id);
                              }
                            }}
                            onTouchStart={() => {
                              if (!msg.deletedForEveryone) {
                                if (longPressTimerRef.current) {
                                  clearTimeout(longPressTimerRef.current);
                                }

                                longPressTimerRef.current = setTimeout(() => {
                                  setSelectedMessageId(msg.id);
                                }, 500);
                              }
                            }}
                            onTouchEnd={() => {
                              if (longPressTimerRef.current) {
                                clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                            }}
                            onTouchMove={() => {
                              if (longPressTimerRef.current) {
                                clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                            }}
                          >
                            <div className={`group relative flex max-w-[90%] items-start gap-1 sm:max-w-[75%] ${isSentByMe ? "flex-row-reverse" : ""}`}>
                              {!msg.deletedForEveryone && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedMessageId(isMenuOpen ? null : msg.id)}
                                  className={`mt-2 rounded-full px-2 py-1 text-lg leading-none opacity-100 hover:bg-black/10 md:opacity-0 md:group-hover:opacity-100 ${secondaryText}`}
                                  title="Message options"
                                  aria-label="Message options"
                                >
                                  ⋮
                                </button>
                              )}

                              <div className="relative min-w-0">
                                {isMenuOpen && !msg.deletedForEveryone && (
                                  <div
                                    ref={menuRef}
                                    className={`absolute top-0 z-30 w-52 overflow-hidden rounded-xl border py-1 shadow-xl ${borderColor} ${panelBg} ${isSentByMe ? "right-0" : "left-0"}`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleMenuAction("reply", msg, isSentByMe)}
                                      className={`w-full px-4 py-2.5 text-left text-sm ${primaryText} ${hoverBg}`}
                                    >
                                      ↩ Reply
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleMenuAction("copy", msg, isSentByMe)}
                                      className={`w-full px-4 py-2.5 text-left text-sm ${primaryText} ${hoverBg}`}
                                    >
                                      ▢ Copy
                                    </button>

                                    {isSentByMe && (
                                      <button
                                        type="button"
                                        onClick={() => handleMenuAction("edit", msg, isSentByMe)}
                                        className={`w-full px-4 py-2.5 text-left text-sm ${primaryText} ${hoverBg}`}
                                      >
                                        ✎ Edit
                                      </button>
                                    )}

                                    <div className={`my-1 border-t ${borderColor}`} />

                                    <button
                                      type="button"
                                      onClick={() => handleMenuAction("forMe", msg, isSentByMe)}
                                      className={`w-full px-4 py-2.5 text-left text-sm ${primaryText} ${hoverBg}`}
                                    >
                                      Delete for you
                                    </button>

                                    {isSentByMe && (
                                      <button
                                        type="button"
                                        onClick={() => handleMenuAction("everyone", msg, isSentByMe)}
                                        className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-500/10"
                                      >
                                        Delete for everyone
                                      </button>
                                    )}
                                  </div>
                                )}

                                <div
                                  className={`min-w-[100px] rounded-xl px-3 py-2 shadow-sm ${
                                    isSentByMe
                                      ? `rounded-tr-none ${sentBubble}`
                                      : `rounded-tl-none ${receivedBubble}`
                                  }`}
                                >
                                  {msg.replyTo && (
                                    <div className={`mb-2 rounded-md border-l-4 px-2 py-1.5 ${isDark ? "border-[#B895F5] bg-black/15" : "border-[#A477D5] bg-[#F7F0FC]"}`}>
                                      <p className={`text-xs font-semibold ${accentText}`}>
                                        Reply
                                      </p>
                                      <p className={`line-clamp-2 text-xs ${secondaryText}`}>
                                        {msg.replyTo.text}
                                      </p>
                                    </div>
                                  )}

                                  {msg.deletedForEveryone ? (
                                    <p className={`text-sm italic ${secondaryText}`}>
                                      This message was deleted
                                    </p>
                                  ) : (
                                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                                      {msg.text}
                                    </p>
                                  )}

                                  <div className="mt-1 flex items-center justify-end gap-1">
                                    {msg.edited && !msg.deletedForEveryone && (
                                      <span className={`text-[10px] italic ${secondaryText}`}>
                                        Edited
                                      </span>
                                    )}

                                    <span className={`text-[10px] ${secondaryText}`}>
                                      {formatMessageTime(msg.createdAt)}
                                    </span>

                                    {isSentByMe && (
                                      <span
                                        title={msg.read ? "Seen" : "Sent"}
                                        className={`text-xs font-bold ${msg.read ? "text-sky-400" : secondaryText}`}
                                      >
                                        {msg.read ? "✓✓" : "✓"}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                </div>

                {chatError && (
                  <p className="shrink-0 bg-transparent px-4 pt-2 text-sm text-red-500">
                    {chatError}
                  </p>
                )}

                {/* Message composer */}
                <div className={`shrink-0 border-t px-3 py-3 sm:px-5 ${panelBg} ${borderColor}`}>
                  {(replyingTo || editingMessage) && (
                    <div className={`mb-3 flex items-center justify-between rounded-xl border-l-4 px-3 py-2 ${isDark ? "border-[#B895F5] bg-[#30243F]" : "border-[#A477D5] bg-[#F0E4FA]"}`}>
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold ${accentText}`}>
                          {editingMessage ? "Editing message" : "Replying to message"}
                        </p>
                        <p className={`truncate text-sm ${secondaryText}`}>
                          {(editingMessage || replyingTo)?.text}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(null);
                          setEditingMessage(null);
                          setMessage("");
                        }}
                        className={`ml-3 text-xl ${secondaryText}`}
                        aria-label="Cancel"
                      >
                        ×
                      </button>
                    </div>
                  )}

                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      sendMessage();
                    }}
                    className="flex items-center gap-2"
                  >
                    <button
                      type="button"
                      title="Attachment"
                      onClick={() => setChatError("Attachment feature is coming soon.")}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl transition ${secondaryText} ${hoverBg}`}
                    >
                      +
                    </button>

                    <div className={`flex min-w-0 flex-1 items-center rounded-2xl border px-4 transition focus-within:border-[#B895F5] focus-within:ring-2 focus-within:ring-[#B895F5]/20 ${borderColor} ${inputBg}`}>
                      <input
                        type="text"
                        placeholder={
                          editingMessage
                            ? "Edit your message..."
                            : "Write a message..."
                        }
                        value={message}
                        onChange={(event) => handleMessageChange(event.target.value)}
                        className={`min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-slate-400 ${primaryText}`}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={!message.trim()}
                      aria-label={editingMessage ? "Save edit" : "Send message"}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 ${accentBg}`}
                    >
                      {editingMessage ? "✓" : "➤"}
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className={`flex flex-1 flex-col items-center justify-center p-8 text-center ${pageBg}`}>
                <div className={`mb-5 flex h-24 w-24 items-center justify-center rounded-full text-5xl ${surfaceBg}`}>
                  💬
                </div>
                <h2 className={`text-2xl font-light ${primaryText}`}>
                  Welcome to ChatSphere
                </h2>
                <p className={`mt-3 max-w-sm text-sm ${secondaryText}`}>
                  Select a person from your chats to start a conversation.
                </p>
                <div className={`mt-8 h-1 w-32 rounded-full ${accentBg}`} />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default Users;
