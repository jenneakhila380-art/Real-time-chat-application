const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const http = require("http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const User = require("./models/User");
const Message = require("./models/Message");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const messageRoutes = require("./routes/messageRoutes");
const groupRoutes = require("./routes/groupRoutes");

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT"],
  },
});

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/groups", groupRoutes);

app.get("/", (req, res) => {
  res.send("ChatSphere Backend is Running!");
});

// Track active connections for each user
const activeUsers = new Map();

io.on("connection", async (socket) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      socket.disconnect(true);
      return;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      socket.disconnect(true);
      return;
    }

    const userId = user._id.toString();

    // Join personal room
    socket.join(userId);

    if (!activeUsers.has(userId)) {
      activeUsers.set(userId, new Set());
    }

    activeUsers.get(userId).add(socket.id);

    await User.findByIdAndUpdate(userId, {
      isOnline: true,
    });

    console.log(`${user.name} is online`);

    io.emit("userStatusChanged", {
      userId,
      isOnline: true,
    });

    // Typing indicator
    socket.on("typing", (data) => {
      const { receiverId } = data || {};

      if (
        !receiverId ||
        !mongoose.Types.ObjectId.isValid(receiverId)
      ) {
        return;
      }

      io.to(receiverId).emit("userTyping", {
        senderId: userId,
      });
    });

    // Stop typing indicator
    socket.on("stopTyping", (data) => {
      const { receiverId } = data || {};

      if (
        !receiverId ||
        !mongoose.Types.ObjectId.isValid(receiverId)
      ) {
        return;
      }

      io.to(receiverId).emit("userStoppedTyping", {
        senderId: userId,
      });
    });

    // Send real-time messages
    socket.on("sendMessage", async (data, callback) => {
      try {
        const { receiverId, text, replyTo} = data || {};

        if (
          !receiverId ||
          !mongoose.Types.ObjectId.isValid(receiverId) ||
          typeof text !== "string" ||
          !text.trim()
        ) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: "Valid receiver and message text are required",
            });
          }
          return;
        }

        const receiver = await User.findById(receiverId);

        if (!receiver) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: "Receiver not found",
            });
          }
          return;
        }

       let replyMessageId = null;

if (replyTo) {
  if (!mongoose.Types.ObjectId.isValid(replyTo)) {
    callback?.({
      success: false,
      message: "Invalid reply message ID",
    });
    return;
  }

  const originalMessage = await Message.findOne({
    _id: replyTo,
    $or: [
      { sender: userId, receiver: receiverId },
      { sender: receiverId, receiver: userId },
    ],
    deletedForEveryone: false,
  });

  if (!originalMessage) {
    callback?.({
      success: false,
      message: "Original message not found",
    });
    return;
  }

  replyMessageId = originalMessage._id;
}

const savedMessage = await Message.create({
  sender: userId,
  receiver: receiverId,
  text: text.trim(),
  replyTo: replyMessageId,
});

const populatedMessage = await Message.findById(savedMessage._id)
  .populate("replyTo", "text sender");

const messageData = {
  _id: populatedMessage._id,
  sender: userId,
  receiver: receiverId,
  text: populatedMessage.text,
  read: populatedMessage.read,
  replyTo: populatedMessage.replyTo,
  createdAt: populatedMessage.createdAt,
};

        // Deliver to receiver and sender
        io.to(receiverId).emit("newMessage", messageData);
        io.to(userId).emit("newMessage", messageData);

        if (typeof callback === "function") {
          callback({
            success: true,
            message: messageData,
          });
        }

        console.log(`Message sent from ${user.name} to ${receiver.name}`);
      } catch (error) {
        console.error("Message sending error:", error.message);

        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Failed to send message",
          });
        }
      }
    });

    // Mark messages as read and notify the sender
    socket.on("markMessagesRead", async (data, callback) => {
      try {
        const { senderId } = data || {};

        if (
          !senderId ||
          !mongoose.Types.ObjectId.isValid(senderId)
        ) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: "Valid sender ID is required",
            });
          }
          return;
        }

        const unreadMessages = await Message.find({
          sender: senderId,
          receiver: userId,
          read: false,
        }).select("_id");

        if (unreadMessages.length > 0) {
          const messageIds = unreadMessages.map((msg) =>
            msg._id.toString()
          );

          await Message.updateMany(
            {
              _id: { $in: unreadMessages.map((msg) => msg._id) },
              receiver: userId,
              read: false,
            },
            {
              $set: { read: true },
            }
          );

          // Notify original sender
          io.to(senderId).emit("messagesRead", {
            readerId: userId,
            messageIds,
          });

          console.log(
            `${user.name} read ${messageIds.length} message(s)`
          );
        }

        if (typeof callback === "function") {
          callback({
            success: true,
            message: "Messages marked as read",
          });
        }
      } catch (error) {
        console.error("Read receipt error:", error.message);

        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Failed to mark messages as read",
          });
        }
      }
    });
// Delete messages in real time
    socket.on("deleteMessage", async (data, callback) => {
      try {
        const { messageId, action } = data || {};

        if (
          !messageId ||
          !mongoose.Types.ObjectId.isValid(messageId) ||
          !["forMe", "everyone"].includes(action)
        ) {
          callback?.({
            success: false,
            message: "Invalid delete request",
          });
          return;
        }

        const message = await Message.findOne({
          _id: messageId,
          $or: [
            { sender: userId },
            { receiver: userId },
          ],
        });

        if (!message) {
          callback?.({
            success: false,
            message: "Message not found",
          });
          return;
        }

        if (message.deletedForEveryone) {
          callback?.({
            success: false,
            message: "Message already deleted",
          });
          return;
        }

        if (action === "everyone") {
          if (message.sender.toString() !== userId) {
            callback?.({
              success: false,
              message: "Only the sender can delete for everyone",
            });
            return;
          }

          message.deletedForEveryone = true;
          message.text = "This message was deleted";
          await message.save();

          const deleteData = {
            messageId,
            action: "everyone",
          };

          io.to(message.sender.toString()).emit(
            "messageDeleted",
            deleteData
          );

          io.to(message.receiver.toString()).emit(
            "messageDeleted",
            deleteData
          );
        } else {
          const alreadyDeleted = message.deletedFor.some(
            (id) => id.toString() === userId
          );

          if (!alreadyDeleted) {
            message.deletedFor.push(userId);
            await message.save();
          }

          socket.emit("messageDeleted", {
            messageId,
            action: "forMe",
          });
        }

        callback?.({
          success: true,
          message: "Message deleted successfully",
        });

      } catch (error) {
        console.error("Delete message error:", error.message);

        callback?.({
          success: false,
          message: "Failed to delete message",
        });
      }
    });
    // Edit messages in real time
    socket.on("editMessage", async (data, callback) => {
      try {
        const { messageId, text } = data || {};

        if (
          !messageId ||
          !mongoose.Types.ObjectId.isValid(messageId) ||
          typeof text !== "string" ||
          !text.trim()
        ) {
          callback?.({
            success: false,
            message: "Valid message ID and text are required",
          });
          return;
        }

        const message = await Message.findOne({
          _id: messageId,
          sender: userId,
          deletedForEveryone: false,
        });

        if (!message) {
          callback?.({
            success: false,
            message: "Message not found or you cannot edit it",
          });
          return;
        }

        message.text = text.trim();
        message.isEdited = true;
        message.editedAt = new Date();

        await message.save();

        const editData = {
          messageId: message._id.toString(),
          text: message.text,
          isEdited: true,
          editedAt: message.editedAt,
        };

        io.to(message.sender.toString()).emit(
          "messageEdited",
          editData
        );

        io.to(message.receiver.toString()).emit(
          "messageEdited",
          editData
        );

        callback?.({
          success: true,
          message: "Message edited successfully",
        });
      } catch (error) {
        console.error("Edit message error:", error.message);

        callback?.({
          success: false,
          message: "Failed to edit message",
        });
      }
    });
    // Handle disconnect
    socket.on("disconnect", async () => {
      const userSockets = activeUsers.get(userId);

      if (userSockets) {
        userSockets.delete(socket.id);

        if (userSockets.size === 0) {
          activeUsers.delete(userId);

          await User.findByIdAndUpdate(userId, {
            isOnline: false,
          });

          console.log(`${user.name} is offline`);

          io.emit("userStatusChanged", {
            userId,
            isOnline: false,
          });
        }
      }
    });
  } catch (error) {
    console.error("Socket authentication error:", error.message);
    socket.disconnect(true);
  }
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();