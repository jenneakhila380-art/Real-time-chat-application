const express = require("express");
const dotenv = require("dotenv");
dotenv.config();

const cors = require("cors");
const http = require("http");
const path = require("path");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const User = require("./models/User");
const Message = require("./models/Message");
const Group = require("./models/Group");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const messageRoutes = require("./routes/messageRoutes");
const groupRoutes = require("./routes/groupRoutes");
const fileRoutes = require("./routes/fileRoutes");

const app = express();
const server = http.createServer(app);

const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";

const io = new Server(server, {
  cors: {
    origin: allowedOrigin,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  },
});

app.use(cors({
  origin: allowedOrigin,
  credentials: true,
}));

app.use(express.json({ limit: "2mb" }));

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/files", fileRoutes);

app.get("/", (req, res) => {
  res.send("ChatSphere Backend is Running!");
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "ChatSphere API is healthy",
  });
});

const activeUsers = new Map();

const emitToUser = (userId, event, data) => {
  if (userId) {
    io.to(String(userId)).emit(event, data);
  }
};

const emitToGroup = (groupId, event, data) => {
  io.to(`group:${groupId}`).emit(event, data);
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const isGroupMember = async (groupId, userId) => {
  if (!isValidId(groupId)) return false;

  return Boolean(
    await Group.exists({
      _id: groupId,
      members: userId,
    })
  );
};

// Socket authentication
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication token missing"));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new Error("User not found"));
    }

    socket.user = user;
    next();
  } catch (error) {
    next(new Error("Socket authentication failed"));
  }
});

io.on("connection", async (socket) => {
  const user = socket.user;
  const userId = user._id.toString();

  try {
    socket.join(userId);

    if (!activeUsers.has(userId)) {
      activeUsers.set(userId, new Set());
    }

    activeUsers.get(userId).add(socket.id);

    await User.findByIdAndUpdate(userId, {
      isOnline: true,
    });

    io.emit("userStatusChanged", {
      userId,
      isOnline: true,
    });

    // Join all existing groups
    const groups = await Group.find({
      members: user._id,
    }).select("_id");

    for (const group of groups) {
      socket.join(`group:${group._id}`);
    }

    // Join a newly created or selected group
    socket.on("joinGroup", async ({ groupId } = {}, callback) => {
      try {
        if (!isValidId(groupId)) {
          return callback?.({
            success: false,
            message: "Invalid group ID",
          });
        }

        const group = await Group.findOne({
          _id: groupId,
          members: user._id,
        });

        if (!group) {
          return callback?.({
            success: false,
            message: "Group not found or access denied",
          });
        }

        socket.join(`group:${groupId}`);

        callback?.({ success: true });
      } catch (error) {
        callback?.({
          success: false,
          message: "Unable to join group",
        });
      }
    });

    // Leave group room
    socket.on("leaveGroup", async ({ groupId } = {}) => {
      if (!isValidId(groupId)) return;

      socket.leave(`group:${groupId}`);
    });

    // Direct typing
    socket.on("typing", ({ receiverId } = {}) => {
      if (!isValidId(receiverId)) return;

      emitToUser(receiverId, "userTyping", {
        senderId: userId,
      });
    });

    socket.on("stopTyping", ({ receiverId } = {}) => {
      if (!isValidId(receiverId)) return;

      emitToUser(receiverId, "userStoppedTyping", {
        senderId: userId,
      });
    });

    // Group typing
    socket.on("groupTyping", async ({ groupId } = {}) => {
      if (!(await isGroupMember(groupId, user._id))) return;

      socket.to(`group:${groupId}`).emit("groupUserTyping", {
        groupId,
        senderId: userId,
        senderName: user.name,
      });
    });

    socket.on("groupStopTyping", async ({ groupId } = {}) => {
      if (!(await isGroupMember(groupId, user._id))) return;

      socket.to(`group:${groupId}`).emit("groupUserStoppedTyping", {
        groupId,
        senderId: userId,
      });
    });

    // Send direct message
    socket.on("sendMessage", async (data, callback) => {
      try {
        const {
          receiverId,
          text = "",
          replyTo = null,
          attachments = [],
        } = data || {};

        if (
          !isValidId(receiverId) ||
          typeof text !== "string" ||
          !Array.isArray(attachments) ||
          (!text.trim() && attachments.length === 0)
        ) {
          return callback?.({
            success: false,
            message: "Valid receiver and message content are required",
          });
        }

        const receiver = await User.findById(receiverId);

        if (!receiver) {
          return callback?.({
            success: false,
            message: "Receiver not found",
          });
        }

        let replyMessageId = null;

        if (replyTo) {
          const original = await Message.findOne({
            _id: replyTo,
            deletedForEveryone: false,
            $or: [
              { sender: userId, receiver: receiverId },
              { sender: receiverId, receiver: userId },
            ],
          });

          if (!original) {
            return callback?.({
              success: false,
              message: "Original message not found",
            });
          }

          replyMessageId = original._id;
        }

        const saved = await Message.create({
          sender: userId,
          receiver: receiverId,
          text: text.trim(),
          replyTo: replyMessageId,
          attachments,
        });

        const populated = await Message.findById(saved._id)
          .populate("sender", "name email profilePicture")
          .populate("replyTo", "text sender attachments");

        const messageData = populated.toObject();

        emitToUser(receiverId, "newMessage", messageData);
        emitToUser(userId, "newMessage", messageData);

        callback?.({
          success: true,
          message: messageData,
        });
      } catch (error) {
        console.error("Direct message error:", error);

        callback?.({
          success: false,
          message: "Failed to send message",
        });
      }
    });

    // Send group message
    socket.on("sendGroupMessage", async (data, callback) => {
      try {
        const {
          groupId,
          text = "",
          replyTo = null,
          attachments = [],
        } = data || {};

        if (
          !isValidId(groupId) ||
          typeof text !== "string" ||
          !Array.isArray(attachments) ||
          (!text.trim() && attachments.length === 0)
        ) {
          return callback?.({
            success: false,
            message: "Valid group and message content are required",
          });
        }

        const group = await Group.findOne({
          _id: groupId,
          members: user._id,
        });

        if (!group) {
          return callback?.({
            success: false,
            message: "Group not found or access denied",
          });
        }

        // Ensure this socket has joined the group room
        socket.join(`group:${groupId}`);

        let replyMessageId = null;

        if (replyTo) {
          const original = await Message.findOne({
            _id: replyTo,
            group: groupId,
            deletedForEveryone: false,
          });

          if (!original) {
            return callback?.({
              success: false,
              message: "Original group message not found",
            });
          }

          replyMessageId = original._id;
        }

        const saved = await Message.create({
          sender: userId,
          group: groupId,
          text: text.trim(),
          replyTo: replyMessageId,
          attachments,
        });

        const populated = await Message.findById(saved._id)
          .populate("sender", "name email profilePicture")
          .populate("replyTo", "text sender attachments");

        const messageData = populated.toObject();

        emitToGroup(groupId, "newGroupMessage", messageData);

        callback?.({
          success: true,
          message: messageData,
        });
      } catch (error) {
        console.error("Group message error:", error);

        callback?.({
          success: false,
          message: "Failed to send group message",
        });
      }
    });

    // Direct read receipts
    socket.on("markMessagesRead", async ({ senderId } = {}, callback) => {
      try {
        if (!isValidId(senderId)) {
          return callback?.({
            success: false,
            message: "Invalid sender ID",
          });
        }

        const unread = await Message.find({
          sender: senderId,
          receiver: userId,
          read: false,
          deletedFor: { $ne: user._id },
        }).select("_id");

        if (unread.length) {
          const ids = unread.map((msg) => msg._id);

          await Message.updateMany(
            { _id: { $in: ids } },
            {
              $set: { read: true },
              $addToSet: { readBy: user._id },
            }
          );

          emitToUser(senderId, "messagesRead", {
            readerId: userId,
            messageIds: ids.map(String),
          });
        }

        callback?.({ success: true });
      } catch (error) {
        callback?.({
          success: false,
          message: "Failed to mark messages read",
        });
      }
    });

    // Delivery receipt
    socket.on("messageDelivered", async ({ messageId } = {}) => {
      try {
        if (!isValidId(messageId)) return;

        const message = await Message.findOne({
          _id: messageId,
          receiver: user._id,
        });

        if (!message) return;

        await Message.updateOne(
          { _id: messageId },
          { $addToSet: { deliveredTo: user._id } }
        );

        emitToUser(message.sender, "messageDelivered", {
          messageId,
          deliveredTo: userId,
        });
      } catch (error) {
        console.error("Delivery receipt error:", error);
      }
    });

    // Group read receipts
    socket.on("markGroupMessagesRead", async ({ groupId } = {}) => {
      try {
        const group = await Group.findOne({
          _id: groupId,
          members: user._id,
        });

        if (!group) return;

        socket.join(`group:${groupId}`);

        const unread = await Message.find({
          group: groupId,
          sender: { $ne: user._id },
          readBy: { $ne: user._id },
          deletedFor: { $ne: user._id },
        }).select("_id");

        if (!unread.length) return;

        const ids = unread.map((msg) => msg._id);

        await Message.updateMany(
          { _id: { $in: ids } },
          { $addToSet: { readBy: user._id } }
        );

        emitToGroup(groupId, "groupMessagesRead", {
          groupId,
          readerId: userId,
          messageIds: ids.map(String),
        });
      } catch (error) {
        console.error("Group read receipt error:", error);
      }
    });

    // Edit direct or group message
    socket.on("editMessage", async ({ messageId, text } = {}, callback) => {
      try {
        if (
          !isValidId(messageId) ||
          typeof text !== "string" ||
          !text.trim()
        ) {
          return callback?.({
            success: false,
            message: "Invalid edit request",
          });
        }

        const message = await Message.findOne({
          _id: messageId,
          sender: user._id,
          deletedForEveryone: false,
        });

        if (!message) {
          return callback?.({
            success: false,
            message: "Message not found or cannot be edited",
          });
        }

        if (
          message.group &&
          !(await isGroupMember(message.group, user._id))
        ) {
          return callback?.({
            success: false,
            message: "You are no longer a group member",
          });
        }

        message.text = text.trim();
        message.isEdited = true;
        message.editedAt = new Date();

        await message.save();

        const editData = {
          messageId,
          text: message.text,
          edited: true,
          isEdited: true,
          editedAt: message.editedAt,
        };

        if (message.group) {
          emitToGroup(message.group, "messageEdited", editData);
        } else {
          emitToUser(message.sender, "messageEdited", editData);
          emitToUser(message.receiver, "messageEdited", editData);
        }

        callback?.({ success: true });
      } catch (error) {
        callback?.({
          success: false,
          message: "Failed to edit message",
        });
      }
    });

    // Delete direct or group message
    socket.on("deleteMessage", async ({ messageId, action } = {}, callback) => {
      try {
        if (
          !isValidId(messageId) ||
          !["forMe", "everyone"].includes(action)
        ) {
          return callback?.({
            success: false,
            message: "Invalid delete request",
          });
        }

        const message = await Message.findById(messageId);

        if (!message) {
          return callback?.({
            success: false,
            message: "Message not found",
          });
        }

        let canAccess = false;

        if (message.group) {
          canAccess = await isGroupMember(message.group, user._id);
        } else {
          canAccess =
            message.sender.toString() === userId ||
            message.receiver?.toString() === userId;
        }

        if (!canAccess) {
          return callback?.({
            success: false,
            message: "You cannot access this message",
          });
        }

        if (action === "everyone") {
          if (message.sender.toString() !== userId) {
            return callback?.({
              success: false,
              message: "Only the sender can delete for everyone",
            });
          }

         await Message.updateOne(
  { _id: messageId },
  {
    $set: {
      deletedForEveryone: true,
      text: "",
      attachments: [],
    },
  },
  { runValidators: false }
);

          const payload = {
            messageId,
            action: "everyone",
            text: "This message was deleted",
          };

          if (message.group) {
            emitToGroup(message.group, "messageDeleted", payload);
          } else {
            emitToUser(message.sender, "messageDeleted", payload);
            emitToUser(message.receiver, "messageDeleted", payload);
          }
        } else {
          await Message.updateOne(
            { _id: messageId },
            { $addToSet: { deletedFor: user._id } }
          );

          socket.emit("messageDeleted", {
            messageId,
            action: "forMe",
          });
        }

        callback?.({ success: true });
      } catch (error) {
        console.error("Delete message error:", error);

        callback?.({
          success: false,
          message: "Failed to delete message",
        });
      }
    });

    // Disconnect
    socket.on("disconnect", async () => {
      try {
        const sockets = activeUsers.get(userId);

        if (!sockets) return;

        sockets.delete(socket.id);

        if (sockets.size === 0) {
          activeUsers.delete(userId);

          await User.findByIdAndUpdate(userId, {
            isOnline: false,
          });

          io.emit("userStatusChanged", {
            userId,
            isOnline: false,
          });
        }
      } catch (error) {
        console.error("Disconnect error:", error);
      }
    });
  } catch (error) {
    console.error("Socket connection error:", error);
    socket.disconnect(true);
  }
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    server.listen(PORT, () => {
      console.log(`ChatSphere server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();