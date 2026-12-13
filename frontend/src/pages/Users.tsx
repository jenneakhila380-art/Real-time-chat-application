
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import {
  getUsers,
  createGroup,
  getMyGroups,
  addGroupMembers,
  removeGroupMember,
  updateGroup,
  leaveGroup,
  deleteGroup,
  type ChatUser,
  type ChatGroup,
} from "../services/api";
import { uploadFile, type UploadedFile } from "../services/upload";

type Theme = "light" | "dark";
type ChatType = "user" | "group";
type DeleteAction = "forMe" | "everyone";
type MenuAction = "reply" | "copy" | "edit" | "forMe" | "everyone";

interface Attachment {
  originalName: string;
  filename: string;
  mimetype: string;
  size: number;
  url: string;
}

interface Message {
  id: string;
  text: string;
  sender: string;
  receiver?: string;
  group?: string;
  createdAt?: string;
  read?: boolean;
  readBy?: string[];
  deletedForEveryone?: boolean;
  edited?: boolean;
  attachments?: Attachment[];
  replyTo?: {
    id: string;
    text: string;
    sender: string;
  };
}

interface IncomingMessage {
  _id?: string;
  id?: string;
  text?: string;
  sender: string | { _id: string; name?: string };
  receiver?: string | { _id: string };
  group?: string | { _id: string };
  createdAt?: string;
  read?: boolean;
  readBy?: string[];
  deletedForEveryone?: boolean;
  edited?: boolean;
  isEdited?: boolean;
  attachments?: Attachment[];
  replyTo?: {
    _id?: string;
    id?: string;
    text?: string;
    sender?: string | { _id: string };
  };
}

const getId = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "_id" in value) {
    return String((value as { _id: unknown })._id);
  }
  return "";
};

const formatMessageTime = (createdAt?: string) => {
  if (!createdAt) return "";
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatFileSize = (size: number) => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const normalizeMessage = (msg: IncomingMessage): Message => ({
  id: msg._id || msg.id || "",
  text: msg.text || "",
  sender: getId(msg.sender),
  receiver: getId(msg.receiver),
  group: getId(msg.group),
  createdAt: msg.createdAt,
  read: msg.read ?? false,
  readBy: msg.readBy || [],
  deletedForEveryone: msg.deletedForEveryone ?? false,
  edited: msg.edited ?? msg.isEdited ?? false,
  attachments: msg.attachments || [],
  replyTo: msg.replyTo
    ? {
        id: msg.replyTo._id || msg.replyTo.id || "",
        text: msg.replyTo.text || "",
        sender: getId(msg.replyTo.sender),
      }
    : undefined,
});

function Users() {
  const navigate = useNavigate();

  const [users, setUsers] = useState<ChatUser[]>([]);
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedUser, setSelectedUser] = useState<ChatUser | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<ChatGroup | null>(null);
  const [chatType, setChatType] = useState<ChatType>("user");

  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [message, setMessage] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showGroupSettings, setShowGroupSettings] = useState(false);
const [editingGroupName, setEditingGroupName] = useState("");
const [membersToAdd, setMembersToAdd] = useState<string[]>([]);
const [groupActionLoading, setGroupActionLoading] = useState(false);
const [groupActionError, setGroupActionError] = useState("");
  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [groupLoading, setGroupLoading] = useState(false);
  const [groupError, setGroupError] = useState("");

  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem("chatsphere-theme") === "dark" ? "dark" : "light"
  );

  const [currentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });

  const currentUserId = getId(currentUser?._id || currentUser?.id);
  const isDark = theme === "dark";

  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const selectedUserRef = useRef<ChatUser | null>(null);
  const selectedGroupRef = useRef<ChatGroup | null>(null);
  const chatTypeRef = useRef<ChatType>("user");
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
  const sentBubble = isDark
    ? "bg-[#8D68C9] text-white"
    : "bg-[#EADCF8] text-[#49345D]";
  const receivedBubble = isDark
    ? "bg-[#30243F] text-[#F0E8FF]"
    : "bg-white text-[#49345D]";

  const activeChatId =
    chatType === "user" ? selectedUser?._id : selectedGroup?._id;

  const currentMessages = activeChatId ? messages[activeChatId] || [] : [];

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    selectedGroupRef.current = selectedGroup;
  }, [selectedGroup]);

  useEffect(() => {
    chatTypeRef.current = chatType;
  }, [chatType]);

  useEffect(() => {
    localStorage.setItem("chatsphere-theme", theme);
  }, [theme]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, activeChatId]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setSelectedMessageId(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userData, groupData] = await Promise.all([
          getUsers(),
          getMyGroups(),
        ]);
        setUsers(userData);
        setGroups(groupData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load chats");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const addMessage = (key: string, incoming: IncomingMessage) => {
    const formatted = normalizeMessage(incoming);
    if (!formatted.id) return;

    setMessages((previous) => {
      const existing = previous[key] || [];
      if (existing.some((item) => item.id === formatted.id)) return previous;
      return { ...previous, [key]: [...existing, formatted] };
    });
  };

  const markDirectRead = (senderId: string) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;

    socket.emit("markMessagesRead", { senderId }, (response: { success: boolean }) => {
      if (!response?.success) return;

      setMessages((previous) => {
        const updated = { ...previous };
        Object.keys(updated).forEach((key) => {
          updated[key] = updated[key].map((msg) =>
            msg.sender === senderId ? { ...msg, read: true } : msg
          );
        });
        return updated;
      });
    });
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
      setChatError("");
      getMyGroups()
        .then((data) => {
          setGroups(data);
          data.forEach((group) => {
            socket.emit("joinGroup", { groupId: group._id });
          });
        })
        .catch((err) => console.error("Group refresh failed:", err));
    });

    socket.on("connect_error", () => {
      setChatError("Unable to connect to chat server.");
    });

    socket.on("newMessage", (data: IncomingMessage) => {
      const senderId = getId(data.sender);
      const receiverId = getId(data.receiver);
      const otherId = senderId === currentUserId ? receiverId : senderId;

      if (!otherId) return;

      addMessage(otherId, data);

      const active = selectedUserRef.current;
      if (active?._id === otherId && chatTypeRef.current === "user") {
        if (senderId !== currentUserId) markDirectRead(senderId);
      } else if (senderId !== currentUserId) {
        setUsers((previous) =>
          previous.map((user) =>
            user._id === otherId
              ? { ...user, unreadCount: (user.unreadCount || 0) + 1 }
              : user
          )
        );
      }
    });

    socket.on("newGroupMessage", (data: IncomingMessage) => {
      const groupId = getId(data.group);
      if (!groupId) return;

      addMessage(groupId, data);

      const active = selectedGroupRef.current;
      if (active?._id === groupId && chatTypeRef.current === "group") {
        socket.emit("markGroupMessagesRead", { groupId });
      }
    });

    socket.on("userTyping", (data: { senderId: string }) => {
      if (selectedUserRef.current?._id === data.senderId) setIsTyping(true);
    });

    socket.on("userStoppedTyping", (data: { senderId: string }) => {
      if (selectedUserRef.current?._id === data.senderId) setIsTyping(false);
    });

    socket.on("groupUserTyping", (data: { groupId: string; senderId: string; senderName: string }) => {
      if (selectedGroupRef.current?._id !== data.groupId) return;
      if (data.senderId === currentUserId) return;
      setTypingUsers((previous) =>
        previous.includes(data.senderName) ? previous : [...previous, data.senderName]
      );
    });

    socket.on("groupUserStoppedTyping", (data: { groupId: string; senderId: string }) => {
      if (selectedGroupRef.current?._id !== data.groupId) return;
      setTypingUsers([]);
    });

    socket.on("messagesRead", (data: { messageIds: string[] }) => {
      const ids = new Set(data.messageIds);
      setMessages((previous) => {
        const updated = { ...previous };
        Object.keys(updated).forEach((key) => {
          updated[key] = updated[key].map((msg) =>
            ids.has(msg.id) ? { ...msg, read: true } : msg
          );
        });
        return updated;
      });
    });

    socket.on("groupMessagesRead", (data: { groupId: string; readerId: string; messageIds: string[] }) => {
      setMessages((previous) => ({
        ...previous,
        [data.groupId]: (previous[data.groupId] || []).map((msg) => ({
          ...msg,
          readBy: data.messageIds.includes(msg.id)
            ? Array.from(new Set([...(msg.readBy || []), data.readerId]))
            : msg.readBy,
        })),
      }));
    });

    socket.on("messageDeleted", (data: { messageId: string; action: DeleteAction; text?: string }) => {
      setMessages((previous) => {
        const updated = { ...previous };
        Object.keys(updated).forEach((key) => {
          if (data.action === "forMe") {
            updated[key] = updated[key].filter((msg) => msg.id !== data.messageId);
          } else {
            updated[key] = updated[key].map((msg) =>
              msg.id === data.messageId
                ? { ...msg, text: "", attachments: [], deletedForEveryone: true }
                : msg
            );
          }
        });
        return updated;
      });
    });

    socket.on("messageEdited", (data: { messageId: string; text: string }) => {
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
    });

    socket.on("userStatusChanged", (data: { userId: string; isOnline: boolean }) => {
      setUsers((previous) =>
        previous.map((user) =>
          user._id === data.userId ? { ...user, isOnline: data.isOnline } : user
        )
      );
      setSelectedUser((previous) =>
        previous?._id === data.userId
          ? { ...previous, isOnline: data.isOnline }
          : previous
      );
    });

    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [currentUserId]);

  const fetchDirectMessages = async (userId: string) => {
    const token = localStorage.getItem("token");
    const response = await fetch(`http://localhost:5000/api/messages/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Unable to load messages");
    const list = Array.isArray(data) ? data : data.messages || [];
    return list.map((item: IncomingMessage) => normalizeMessage(item));
  };

  const fetchGroupMessages = async (groupId: string) => {
    const token = localStorage.getItem("token");
    const response = await fetch(`http://localhost:5000/api/groups/${groupId}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Unable to load group messages");
    const list = Array.isArray(data) ? data : data.messages || [];
    return list.map((item: IncomingMessage) => normalizeMessage(item));
  };

  useEffect(() => {
    if (!activeChatId) return;
    let active = true;

    setMessage("");
    setReplyingTo(null);
    setEditingMessage(null);
    setSelectedMessageId(null);
    setIsTyping(false);
    setTypingUsers([]);
    setChatError("");

    const load = async () => {
      setChatLoading(true);
      try {
        const data =
          chatType === "user"
            ? await fetchDirectMessages(activeChatId)
            : await fetchGroupMessages(activeChatId);

        if (!active) return;

        setMessages((previous) => ({
          ...previous,
          [activeChatId]: data,
        }));

        const socket = socketRef.current;
        if (chatType === "user") {
          if (socket?.connected) {
            socket.emit("markMessagesRead", { senderId: activeChatId });
          }
          setUsers((previous) =>
            previous.map((user) =>
              user._id === activeChatId ? { ...user, unreadCount: 0 } : user
            )
          );
        } else {
          if (socket?.connected) {
            socket.emit("joinGroup", { groupId: activeChatId });
            socket.emit("markGroupMessagesRead", { groupId: activeChatId });
          }
        }
      } catch (err) {
        if (active) {
          setChatError(err instanceof Error ? err.message : "Unable to load messages");
        }
      } finally {
        if (active) setChatLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [activeChatId, chatType]);

  const selectUser = (user: ChatUser) => {
    if (selectedGroup) {
      socketRef.current?.emit("leaveGroup", { groupId: selectedGroup._id });
    }
    setChatType("user");
    setSelectedGroup(null);
    setSelectedUser(user);
  };

  const selectGroup = (group: ChatGroup) => {
    if (selectedGroup && selectedGroup._id !== group._id) {
      socketRef.current?.emit("leaveGroup", { groupId: selectedGroup._id });
    }
    setChatType("group");
    setSelectedUser(null);
    setSelectedGroup(group);
    socketRef.current?.emit("joinGroup", { groupId: group._id });
  };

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
      const newGroup = await createGroup(groupName.trim(), selectedMembers);
      setGroups((previous) => [newGroup, ...previous]);
      setGroupName("");
      setSelectedMembers([]);
      setShowCreateGroup(false);
      setChatType("group");
      setSelectedUser(null);
      setSelectedGroup(newGroup);
      socketRef.current?.emit("joinGroup", { groupId: newGroup._id });
    } catch (err) {
      setGroupError(err instanceof Error ? err.message : "Unable to create group");
    } finally {
      setGroupLoading(false);
    }
  };
  const isGroupAdmin = (group: ChatGroup) =>
  (group.admins || []).some(
    (admin) => getId(admin) === currentUserId
  );

const isGroupCreator = (group: ChatGroup) =>
  getId(group.createdBy) === currentUserId;

const refreshGroups = async () => {
  const updatedGroups = await getMyGroups();
  setGroups(updatedGroups);

  if (selectedGroup) {
    const updatedSelected = updatedGroups.find(
      (group) => group._id === selectedGroup._id
    );

    if (updatedSelected) {
      setSelectedGroup(updatedSelected);
    }
  }

  return updatedGroups;
};

const handleAddMembers = async () => {
  if (!selectedGroup || membersToAdd.length === 0) return;

  try {
    setGroupActionLoading(true);
    setGroupActionError("");

    await addGroupMembers(selectedGroup._id, membersToAdd);
    await refreshGroups();

    setMembersToAdd([]);
  } catch (err) {
    setGroupActionError(
      err instanceof Error ? err.message : "Unable to add members"
    );
  } finally {
    setGroupActionLoading(false);
  }
};

const handleRemoveMember = async (memberId: string) => {
  if (!selectedGroup) return;

  if (!window.confirm("Remove this member from the group?")) return;

  try {
    setGroupActionLoading(true);
    setGroupActionError("");

    await removeGroupMember(selectedGroup._id, memberId);
    await refreshGroups();
  } catch (err) {
    setGroupActionError(
      err instanceof Error ? err.message : "Unable to remove member"
    );
  } finally {
    setGroupActionLoading(false);
  }
};

const handleRenameGroup = async () => {
  if (!selectedGroup || !editingGroupName.trim()) return;

  try {
    setGroupActionLoading(true);
    setGroupActionError("");

    await updateGroup(selectedGroup._id, {
      name: editingGroupName.trim(),
    });

    await refreshGroups();
    setEditingGroupName("");
  } catch (err) {
    setGroupActionError(
      err instanceof Error ? err.message : "Unable to rename group"
    );
  } finally {
    setGroupActionLoading(false);
  }
};

const handleLeaveGroup = async () => {
  if (!selectedGroup) return;

  if (!window.confirm("Are you sure you want to leave this group?")) return;

  try {
    setGroupActionLoading(true);
    setGroupActionError("");

    await leaveGroup(selectedGroup._id);

    socketRef.current?.emit("leaveGroup", {
      groupId: selectedGroup._id,
    });

    setGroups((previous) =>
      previous.filter((group) => group._id !== selectedGroup._id)
    );

    setSelectedGroup(null);
    setChatType("user");
    setMessages((previous) => {
      const updated = { ...previous };
      delete updated[selectedGroup._id];
      return updated;
    });

    setShowGroupSettings(false);
  } catch (err) {
    setGroupActionError(
      err instanceof Error ? err.message : "Unable to leave group"
    );
  } finally {
    setGroupActionLoading(false);
  }
};

const handleDeleteGroup = async () => {
  if (!selectedGroup) return;

  if (!window.confirm("Delete this group permanently?")) return;

  try {
    setGroupActionLoading(true);
    setGroupActionError("");

    await deleteGroup(selectedGroup._id);

    socketRef.current?.emit("leaveGroup", {
      groupId: selectedGroup._id,
    });

    setGroups((previous) =>
      previous.filter((group) => group._id !== selectedGroup._id)
    );

    setSelectedGroup(null);
    setChatType("user");
    setMessages((previous) => {
      const updated = { ...previous };
      delete updated[selectedGroup._id];
      return updated;
    });

    setShowGroupSettings(false);
  } catch (err) {
    setGroupActionError(
      err instanceof Error ? err.message : "Unable to delete group"
    );
  } finally {
    setGroupActionLoading(false);
  }
};

  const handleMessageChange = (value: string) => {
    setMessage(value);
    const socket = socketRef.current;
    if (editingMessage || !socket?.connected) return;

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);

    if (chatType === "user" && selectedUser) {
      if (value.trim()) {
        socket.emit("typing", { receiverId: selectedUser._id });
        typingTimerRef.current = setTimeout(() => {
          socket.emit("stopTyping", { receiverId: selectedUser._id });
        }, 1500);
      } else {
        socket.emit("stopTyping", { receiverId: selectedUser._id });
      }
    } else if (chatType === "group" && selectedGroup) {
      if (value.trim()) {
        socket.emit("groupTyping", { groupId: selectedGroup._id });
        typingTimerRef.current = setTimeout(() => {
          socket.emit("groupStopTyping", { groupId: selectedGroup._id });
        }, 1500);
      } else {
        socket.emit("groupStopTyping", { groupId: selectedGroup._id });
      }
    }
  };

  const sendMessage = () => {
    const textToSend = message.trim();
    if (!textToSend || !activeChatId) return;

    const socket = socketRef.current;
    if (!socket?.connected) {
      setChatError("Chat server is not connected. Please try again.");
      return;
    }

    if (editingMessage) {
      socket.emit(
        "editMessage",
        { messageId: editingMessage.id, text: textToSend },
        (response: { success: boolean; message?: string }) => {
          if (!response.success) {
            setChatError(response.message || "Unable to edit message");
            return;
          }
          setMessages((previous) => ({
            ...previous,
            [activeChatId]: (previous[activeChatId] || []).map((msg) =>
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

    if (chatType === "user" && selectedUser) {
      socket.emit("stopTyping", { receiverId: selectedUser._id });
      socket.emit(
        "sendMessage",
        {
          receiverId: selectedUser._id,
          text: textToSend,
          replyTo: replyingTo?.id || null,
        },
        (response: { success: boolean; message?: unknown }) => {
          if (!response.success) {
            setChatError(typeof response.message === "string" ? response.message : "Message could not be sent");
            return;
          }
          setMessage("");
          setReplyingTo(null);
          setChatError("");
        }
      );
    } else if (chatType === "group" && selectedGroup) {
      socket.emit("groupStopTyping", { groupId: selectedGroup._id });
      socket.emit(
        "sendGroupMessage",
        {
          groupId: selectedGroup._id,
          text: textToSend,
          replyTo: replyingTo?.id || null,
        },
        (response: { success: boolean; message?: unknown }) => {
          if (!response.success) {
            setChatError(typeof response.message === "string" ? response.message : "Message could not be sent");
            return;
          }
          setMessage("");
          setReplyingTo(null);
          setChatError("");
        }
      );
    }
  };

  const handleUpload = async (file?: File) => {
    if (!file || !activeChatId) return;
    setUploading(true);
    setChatError("");

    try {
      const uploaded: UploadedFile = await uploadFile(file);
      const attachment: Attachment = {
        originalName: uploaded.originalName,
        filename: uploaded.filename,
        mimetype: uploaded.mimetype,
        size: uploaded.size,
        url: uploaded.url,
      };

      const socket = socketRef.current;
      if (!socket?.connected) throw new Error("Chat server is not connected");

      const payload = {
        text: "",
        attachments: [attachment],
        replyTo: replyingTo?.id || null,
      };

      const eventName = chatType === "user" ? "sendMessage" : "sendGroupMessage";
      const args =
        chatType === "user"
          ? { ...payload, receiverId: selectedUser?._id }
          : { ...payload, groupId: selectedGroup?._id };

      socket.emit(
        eventName,
        args,
        (response: { success: boolean; message?: unknown }) => {
          if (!response.success) {
            setChatError(typeof response.message === "string" ? response.message : "File message failed");
            return;
          }
          setReplyingTo(null);
          setChatError("");
        }
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "File upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteMessage = (messageId: string, action: DeleteAction) => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setChatError("Chat server is not connected.");
      return;
    }

    socket.emit("deleteMessage", { messageId, action }, (response: { success: boolean; message?: string }) => {
      if (!response.success) {
        setChatError(response.message || "Failed to delete message");
        return;
      }
      setSelectedMessageId(null);
      setChatError("");
    });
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
    } else if (action === "copy") {
      try {
        await navigator.clipboard.writeText(msg.text);
        setChatError("");
      } catch {
        setChatError("Unable to copy message.");
      }
    } else if (action === "edit" && isSentByMe) {
      setEditingMessage(msg);
      setReplyingTo(null);
      setMessage(msg.text);
    } else if (action === "forMe") {
      handleDeleteMessage(msg.id, "forMe");
    } else if (action === "everyone" && isSentByMe) {
      handleDeleteMessage(msg.id, "everyone");
    }
  };

  const filteredUsers = users.filter((user) =>
    `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase())
  );

  const filteredGroups = groups.filter((group) =>
    group.name.toLowerCase().includes(search.toLowerCase())
  );

  const activeTitle =
    chatType === "user" ? selectedUser?.name : selectedGroup?.name;

  const activeTyping =
    chatType === "user"
      ? isTyping
      : typingUsers.length > 0
        ? `${typingUsers.join(", ")} typing...`
        : "";

  const renderAttachment = (attachment: Attachment) => {
    const isImage = attachment.mimetype.startsWith("image/");
    const isVideo = attachment.mimetype.startsWith("video/");

    return (
      <div key={attachment.filename} className="mt-2 max-w-full">
        {isImage ? (
          <a href={attachment.url} target="_blank" rel="noreferrer">
            <img
              src={attachment.url}
              alt={attachment.originalName}
              className="max-h-64 max-w-full rounded-lg object-contain"
            />
          </a>
        ) : isVideo ? (
          <video
            src={attachment.url}
            controls
            className="max-h-64 max-w-full rounded-lg"
          />
        ) : (
          <a
            href={attachment.url}
            target="_blank"
            rel="noreferrer"
            download={attachment.originalName}
            className="flex items-center gap-3 rounded-lg bg-black/10 p-3"
          >
            <span className="text-2xl">📄</span>
            <span className="min-w-0">
              <span className="block break-all text-sm font-medium">
                {attachment.originalName}
              </span>
              <span className="text-xs opacity-70">
                {formatFileSize(attachment.size)} · Download
              </span>
            </span>
          </a>
        )}
      </div>
    );
  };

  return (
    <div className={`h-[calc(100dvh-80px)] min-h-[560px] overflow-hidden p-2 sm:p-4 ${pageBg}`}>
      <div className={`mx-auto flex h-full max-w-7xl flex-col overflow-hidden rounded-2xl border shadow-lg ${panelBg} ${borderColor}`}>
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
              className={`flex items-center gap-2 rounded-full border px-3 py-2 text-sm ${borderColor} ${hoverBg} ${primaryText}`}
            >
              {isDark ? "☀️ Light mode" : "🌙 Dark mode"}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((previous) => !previous)}
                className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 ${borderColor} ${surfaceBg} ${accentText} font-bold`}
                title="My Profile"
              >
                {currentUser?.profilePicture ? (
                  <img src={currentUser.profilePicture} alt="My profile" className="h-full w-full object-cover" />
                ) : (
                  currentUser?.name?.charAt(0).toUpperCase() || "U"
                )}
              </button>

              {profileMenuOpen && (
                <div className={`absolute right-0 top-12 z-50 w-56 rounded-xl border p-3 shadow-xl ${panelBg} ${borderColor}`}>
                  <p className={`font-semibold ${primaryText}`}>{currentUser?.name || "User"}</p>
                  <p className={`mb-3 truncate text-xs ${secondaryText}`}>{currentUser?.email || ""}</p>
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

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[310px_minmax(0,1fr)]">
          <aside className={`min-h-0 flex-col border-r ${borderColor} ${panelBg} ${activeChatId ? "hidden md:flex" : "flex"}`}>
            <div className={`shrink-0 border-b p-3 ${borderColor}`}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className={`font-semibold ${primaryText}`}>Chats</h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateGroup(true);
                    setGroupError("");
                  }}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold text-white ${accentBg}`}
                >
                  + New Group
                </button>
              </div>
              <input
                type="text"
                placeholder="Search people and groups..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={`w-full rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#B895F5] ${inputBg} ${primaryText}`}
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading && <p className={`p-5 text-sm ${secondaryText}`}>Loading chats...</p>}
              {error && <p className="p-5 text-sm text-red-500">{error}</p>}

              {!loading && filteredUsers.map((user) => (
                <button
                  key={user._id}
                  onClick={() => selectUser(user)}
                  className={`flex w-full items-center gap-3 border-b px-3 py-3 text-left ${borderColor} ${hoverBg} ${selectedUser?._id === user._id ? surfaceBg : ""}`}
                >
                  <div className="relative shrink-0">
                    {user.profilePicture ? (
                      <img src={user.profilePicture} alt={user.name} className="h-12 w-12 rounded-full object-cover" />
                    ) : (
                      <div className={`flex h-12 w-12 items-center justify-center rounded-full text-lg font-semibold ${surfaceBg} ${accentText}`}>
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 ${isDark ? "border-[#211B2C]" : "border-white"} ${user.isOnline ? "bg-green-500" : "bg-slate-400"}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate font-semibold ${primaryText}`}>{user.name}</p>
                    <p className={`mt-1 text-xs ${secondaryText}`}>{user.isOnline ? "Online" : "Offline"}</p>
                  </div>
                  {user.unreadCount > 0 && (
                    <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs text-white ${accentBg}`}>
                      {user.unreadCount > 99 ? "99+" : user.unreadCount}
                    </span>
                  )}
                </button>
              ))}

              <div className="border-b">
                <p className={`px-3 py-3 text-xs font-semibold uppercase ${secondaryText}`}>Groups</p>
                {filteredGroups.map((group) => (
                  <button
                    key={group._id}
                    onClick={() => selectGroup(group)}
                    className={`flex w-full items-center gap-3 px-3 py-3 text-left ${hoverBg} ${selectedGroup?._id === group._id ? surfaceBg : ""}`}
                  >
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${surfaceBg} ${accentText}`}>
                      👥
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate font-semibold ${primaryText}`}>{group.name}</p>
                      <p className={`text-xs ${secondaryText}`}>{group.members?.length || 0} members</p>
                    </div>
                  </button>
                ))}
                {!loading && filteredGroups.length === 0 && (
                  <p className={`px-3 pb-3 text-xs ${secondaryText}`}>No groups yet.</p>
                )}
              </div>
            </div>
          </aside>

          {showCreateGroup && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className={`w-full max-w-md rounded-2xl p-5 shadow-2xl ${panelBg}`}>
                <div className="mb-5 flex items-center justify-between">
                  <h2 className={`text-xl font-semibold ${primaryText}`}>Create New Group</h2>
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

                <label className={`mb-2 block text-sm font-medium ${primaryText}`}>Group Name</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                  placeholder="Enter group name"
                  maxLength={50}
                  className={`mb-4 w-full rounded-xl border px-4 py-3 text-sm outline-none ${borderColor} ${inputBg} ${primaryText}`}
                />

                <p className={`mb-3 text-sm font-semibold ${primaryText}`}>
                  Select Members ({selectedMembers.length})
                </p>

                <div className={`max-h-64 overflow-y-auto rounded-xl border ${borderColor}`}>
                  {users.filter((user) => user._id !== currentUserId).map((user) => (
                    <label key={user._id} className={`flex cursor-pointer items-center gap-3 border-b p-3 last:border-0 ${borderColor} ${hoverBg}`}>
                      <input
                        type="checkbox"
                        checked={selectedMembers.includes(user._id)}
                        onChange={() => toggleGroupMember(user._id)}
                        className="h-4 w-4 accent-purple-500"
                      />
                      {user.profilePicture ? (
                        <img src={user.profilePicture} alt={user.name} className="h-10 w-10 rounded-full object-cover" />
                      ) : (
                        <div className={`flex h-10 w-10 items-center justify-center rounded-full font-semibold ${surfaceBg} ${accentText}`}>
                          {user.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-sm font-medium ${primaryText}`}>{user.name}</p>
                        <p className={`truncate text-xs ${secondaryText}`}>{user.email}</p>
                      </div>
                    </label>
                  ))}
                </div>

                {groupError && <p className="mt-3 text-sm text-red-500">{groupError}</p>}

                <button
                  type="button"
                  onClick={handleCreateGroup}
                  disabled={groupLoading}
                  className={`mt-5 w-full rounded-xl py-3 font-semibold text-white disabled:opacity-50 ${accentBg}`}
                >
                  {groupLoading ? "Creating..." : "Create Group"}
                </button>
              </div>
            </div>
          )}
          {showGroupSettings && selectedGroup && (
  <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
    <div className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-5 shadow-2xl ${panelBg}`}>
      <div className="mb-5 flex items-center justify-between">
        <h2 className={`text-xl font-bold ${primaryText}`}>
          Group Settings
        </h2>
        <button
          type="button"
          onClick={() => setShowGroupSettings(false)}
          className={`text-2xl ${secondaryText}`}
        >
          ×
        </button>
      </div>

      {groupActionError && (
        <p className="mb-3 text-sm text-red-500">{groupActionError}</p>
      )}

      {isGroupAdmin(selectedGroup) && (
        <>
          <label className={`mb-2 block text-sm font-semibold ${primaryText}`}>
            Group Name
          </label>

          <div className="mb-5 flex gap-2">
            <input
              value={editingGroupName}
              onChange={(event) => setEditingGroupName(event.target.value)}
              maxLength={50}
              className={`min-w-0 flex-1 rounded-lg border px-3 py-2 ${borderColor} ${inputBg} ${primaryText}`}
            />
            <button
              type="button"
              disabled={groupActionLoading || !editingGroupName.trim()}
              onClick={handleRenameGroup}
              className={`rounded-lg px-4 text-sm text-white disabled:opacity-50 ${accentBg}`}
            >
              Rename
            </button>
          </div>

          <label className={`mb-2 block text-sm font-semibold ${primaryText}`}>
            Add Members
          </label>

          <div className={`mb-3 max-h-36 overflow-y-auto rounded-lg border ${borderColor}`}>
            {users
              .filter(
                (user) =>
                  !selectedGroup.members.some(
                    (member) => getId(member) === user._id
                  )
              )
              .map((user) => (
                <label
                  key={user._id}
                  className={`flex cursor-pointer items-center gap-3 border-b p-3 last:border-0 ${borderColor} ${hoverBg}`}
                >
                  <input
                    type="checkbox"
                    checked={membersToAdd.includes(user._id)}
                    onChange={() =>
                      setMembersToAdd((previous) =>
                        previous.includes(user._id)
                          ? previous.filter((id) => id !== user._id)
                          : [...previous, user._id]
                      )
                    }
                  />
                  <span className={`text-sm ${primaryText}`}>
                    {user.name}
                  </span>
                </label>
              ))}
          </div>

          <button
            type="button"
            onClick={handleAddMembers}
            disabled={groupActionLoading || membersToAdd.length === 0}
            className={`mb-5 w-full rounded-lg py-2 text-sm font-semibold text-white disabled:opacity-50 ${accentBg}`}
          >
            Add Selected Members
          </button>
        </>
      )}

      <p className={`mb-2 text-sm font-semibold ${primaryText}`}>
        Members ({selectedGroup.members?.length || 0})
      </p>

      <div className={`mb-5 rounded-lg border ${borderColor}`}>
        {selectedGroup.members?.map((member) => {
          const memberId = getId(member);
          const isCreator = memberId === getId(selectedGroup.createdBy);

          return (
            <div
              key={memberId}
              className={`flex items-center justify-between gap-3 border-b p-3 last:border-0 ${borderColor}`}
            >
              <div className="min-w-0">
                <p className={`truncate text-sm font-medium ${primaryText}`}>
                  {member.name}
                  {isCreator ? " (Creator)" : ""}
                  {memberId === currentUserId ? " (You)" : ""}
                </p>
                <p className={`truncate text-xs ${secondaryText}`}>
                  {member.email}
                </p>
              </div>

              {isGroupAdmin(selectedGroup) &&
                !isCreator &&
                memberId !== currentUserId && (
                  <button
                    type="button"
                    disabled={groupActionLoading}
                    onClick={() => handleRemoveMember(memberId)}
                    className="shrink-0 text-sm text-red-500"
                  >
                    Remove
                  </button>
                )}
            </div>
          );
        })}
      </div>

      {!isGroupCreator(selectedGroup) && (
        <button
          type="button"
          disabled={groupActionLoading}
          onClick={handleLeaveGroup}
          className="mb-3 w-full rounded-lg border border-orange-400 py-3 text-sm font-semibold text-orange-500 disabled:opacity-50"
        >
          Leave Group
        </button>
      )}

      {isGroupAdmin(selectedGroup) && (
        <button
          type="button"
          disabled={groupActionLoading}
          onClick={handleDeleteGroup}
          className="w-full rounded-lg bg-red-500 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          Delete Group
        </button>
      )}

      {groupActionLoading && (
        <p className={`mt-3 text-center text-xs ${secondaryText}`}>
          Please wait...
        </p>
      )}
    </div>
  </div>
)}

          <section className={`min-h-0 flex-col overflow-hidden ${activeChatId ? "flex" : "hidden md:flex"}`}>
            {activeChatId ? (
              <>
                <div className={`flex shrink-0 items-center gap-3 border-b px-4 py-3 ${surfaceBg} ${borderColor}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUser(null);
                      setSelectedGroup(null);
                    }}
                    className={`mr-1 text-xl md:hidden ${primaryText}`}
                    aria-label="Back"
                  >
                    ←
                  </button>

                  {chatType === "user" && selectedUser?.profilePicture ? (
                    <img src={selectedUser.profilePicture} alt={activeTitle || "User"} className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full font-semibold ${panelBg} ${accentText}`}>
                      {chatType === "group" ? "👥" : selectedUser?.name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div>
                    <h2 className={`font-semibold ${primaryText}`}>{activeTitle}</h2>
                    {chatType === "group" && (
  <button
    type="button"
    onClick={() => {
      setEditingGroupName(selectedGroup?.name || "");
      setGroupActionError("");
      setMembersToAdd([]);
      setShowGroupSettings(true);
    }}
    className={`ml-auto rounded-lg border px-3 py-2 text-sm ${borderColor} ${primaryText} ${hoverBg}`}
  >
    ⚙ Group Settings
  </button>
)}
                    <p className={`text-xs ${secondaryText}`}>
                      {activeTyping || (chatType === "user" ? selectedUser?.isOnline ? "Online" : "Offline" : `${selectedGroup?.members?.length || 0} members`)}
                    </p>
                  </div>
                </div>

                <div className={`relative min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6 ${isDark ? "bg-[#191522]" : "bg-[#FAF5FF]"}`}>
                  <div className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{
                    backgroundImage: isDark ? "radial-gradient(#B895F5 0.7px, transparent 0.7px)" : "radial-gradient(#A477D5 0.7px, transparent 0.7px)",
                    backgroundSize: "18px 18px",
                  }} />

                  <div className="relative z-10 space-y-3">
                    {chatLoading ? (
                      <p className={`py-6 text-center text-sm ${secondaryText}`}>Loading messages...</p>
                    ) : currentMessages.length === 0 ? (
                      <div className={`mx-auto mt-16 max-w-sm rounded-xl p-4 text-center text-sm shadow-sm ${surfaceBg} ${primaryText}`}>
                        ✨ Start your conversation with {activeTitle}.
                      </div>
                    ) : (
                      currentMessages.map((msg) => {
                        const isSentByMe = msg.sender === currentUserId;
                        const isMenuOpen = selectedMessageId === msg.id;

                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isSentByMe ? "justify-end" : "justify-start"}`}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              if (!msg.deletedForEveryone) setSelectedMessageId(msg.id);
                            }}
                            onTouchStart={() => {
                              if (msg.deletedForEveryone) return;
                              longPressTimerRef.current = setTimeout(() => setSelectedMessageId(msg.id), 500);
                            }}
                            onTouchEnd={() => {
                              if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                            }}
                            onTouchMove={() => {
                              if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                            }}
                          >
                            <div className={`group relative flex max-w-[90%] items-start gap-1 sm:max-w-[75%] ${isSentByMe ? "flex-row-reverse" : ""}`}>
                              
                              <div className="relative min-w-0">
                                {isMenuOpen && !msg.deletedForEveryone && (
                                  <div
                                    ref={menuRef}
                                    className={`absolute top-0 z-30 w-52 overflow-hidden rounded-xl border py-1 shadow-xl ${borderColor} ${panelBg} ${isSentByMe ? "right-0" : "left-0"}`}
                                  >
                                    <button type="button" onClick={() => handleMenuAction("reply", msg, isSentByMe)} className={`w-full px-4 py-2.5 text-left text-sm ${primaryText} ${hoverBg}`}>↩ Reply</button>
                                    <button type="button" onClick={() => handleMenuAction("copy", msg, isSentByMe)} className={`w-full px-4 py-2.5 text-left text-sm ${primaryText} ${hoverBg}`}>▢ Copy</button>
                                    {isSentByMe && <button type="button" onClick={() => handleMenuAction("edit", msg, isSentByMe)} className={`w-full px-4 py-2.5 text-left text-sm ${primaryText} ${hoverBg}`}>✎ Edit</button>}
                                    <div className={`my-1 border-t ${borderColor}`} />
                                    <button type="button" onClick={() => handleMenuAction("forMe", msg, isSentByMe)} className={`w-full px-4 py-2.5 text-left text-sm ${primaryText} ${hoverBg}`}>Delete for you</button>
                                    {isSentByMe && <button type="button" onClick={() => handleMenuAction("everyone", msg, isSentByMe)} className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-500/10">Delete for everyone</button>}
                                  </div>
                                )}

                                <div className={`min-w-[100px] rounded-xl px-3 py-2 shadow-sm ${isSentByMe ? `rounded-tr-none ${sentBubble}` : `rounded-tl-none ${receivedBubble}`}`}>
                                  {chatType === "group" && !isSentByMe && (
                                    <p className={`mb-1 text-xs font-semibold ${accentText}`}>
                                      {users.find((user) => user._id === msg.sender)?.name || "Group member"}
                                    </p>
                                  )}

                                  {msg.replyTo && (
                                    <div className={`mb-2 rounded-md border-l-4 px-2 py-1.5 ${isDark ? "border-[#B895F5] bg-black/15" : "border-[#A477D5] bg-[#F7F0FC]"}`}>
                                      <p className={`text-xs font-semibold ${accentText}`}>Reply</p>
                                      <p className={`line-clamp-2 text-xs ${secondaryText}`}>{msg.replyTo.text}</p>
                                    </div>
                                  )}

                                  {msg.deletedForEveryone ? (
                                    <p className={`text-sm italic ${secondaryText}`}>This message was deleted</p>
                                  ) : (
                                    <>
                                      {msg.text && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{msg.text}</p>}
                                      {msg.attachments?.map(renderAttachment)}
                                    </>
                                  )}

                                  <div className="mt-1 flex items-center justify-end gap-1">
                                    {msg.edited && !msg.deletedForEveryone && <span className={`text-[10px] italic ${secondaryText}`}>Edited</span>}
                                    <span className={`text-[10px] ${secondaryText}`}>{formatMessageTime(msg.createdAt)}</span>
                                    {isSentByMe && (
                                      <span title={chatType === "group" ? `${msg.readBy?.length || 0} read` : msg.read ? "Seen" : "Sent"} className={`text-xs font-bold ${msg.read || (msg.readBy?.length || 0) > 0 ? "text-sky-400" : secondaryText}`}>
                                        {msg.read || (msg.readBy?.length || 0) > 0 ? "✓✓" : "✓"}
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

                {chatError && <p className="shrink-0 px-4 pt-2 text-sm text-red-500">{chatError}</p>}

                <div className={`shrink-0 border-t px-3 py-3 sm:px-5 ${panelBg} ${borderColor}`}>
                  {(replyingTo || editingMessage) && (
                    <div className={`mb-3 flex items-center justify-between rounded-xl border-l-4 px-3 py-2 ${isDark ? "border-[#B895F5] bg-[#30243F]" : "border-[#A477D5] bg-[#F0E4FA]"}`}>
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold ${accentText}`}>{editingMessage ? "Editing message" : "Replying to message"}</p>
                        <p className={`truncate text-sm ${secondaryText}`}>{(editingMessage || replyingTo)?.text || "Attachment"}</p>
                      </div>
                      <button type="button" onClick={() => { setReplyingTo(null); setEditingMessage(null); setMessage(""); }} className={`ml-3 text-xl ${secondaryText}`}>×</button>
                    </div>
                  )}

                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      sendMessage();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*,.pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx"
                      className="hidden"
                      onChange={(event) => handleUpload(event.target.files?.[0])}
                    />
                    <button
                      type="button"
                      title="Attach file"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl ${secondaryText} ${hoverBg} disabled:opacity-50`}
                    >
                      {uploading ? "…" : "+"}
                    </button>

                    <div className={`flex min-w-0 flex-1 items-center rounded-2xl border px-4 focus-within:border-[#B895F5] ${borderColor} ${inputBg}`}>
                      <input
                        type="text"
                        placeholder={editingMessage ? "Edit your message..." : "Write a message..."}
                        value={message}
                        onChange={(event) => handleMessageChange(event.target.value)}
                        className={`min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-slate-400 ${primaryText}`}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={!message.trim() || uploading}
                      aria-label={editingMessage ? "Save edit" : "Send message"}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-40 ${accentBg}`}
                    >
                      {editingMessage ? "✓" : "➤"}
                    </button>
                  </form>
                  {uploading && <p className={`mt-2 text-xs ${secondaryText}`}>Uploading attachment...</p>}
                </div>
              </>
            ) : (
              <div className={`flex flex-1 flex-col items-center justify-center p-8 text-center ${pageBg}`}>
                <div className={`mb-5 flex h-24 w-24 items-center justify-center rounded-full text-5xl ${surfaceBg}`}>💬</div>
                <h2 className={`text-2xl font-light ${primaryText}`}>Welcome to ChatSphere</h2>
                <p className={`mt-3 max-w-sm text-sm ${secondaryText}`}>Select a person or group to start a conversation.</p>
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
