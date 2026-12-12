
const Message = require("../models/Message");
const mongoose = require("mongoose");

// Send a message
const sendMessage = async (req, res) => {
  try {
    const { receiverId, text, replyTo } = req.body;

    if (!receiverId || !text || !text.trim()) {
      return res.status(400).json({
        message: "Receiver and message text are required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({ message: "Invalid receiver ID" });
    }

    let replyMessageId = null;

    if (replyTo) {
      if (!mongoose.Types.ObjectId.isValid(replyTo)) {
        return res.status(400).json({ message: "Invalid reply message ID" });
      }

      const originalMessage = await Message.findOne({
        _id: replyTo,
        $or: [
          { sender: req.user._id, receiver: receiverId },
          { sender: receiverId, receiver: req.user._id },
        ],
        deletedForEveryone: false,
      });

      if (!originalMessage) {
        return res.status(404).json({
          message: "Original message not found",
        });
      }

      replyMessageId = originalMessage._id;
    }

    const newMessage = await Message.create({
      sender: req.user._id,
      receiver: receiverId,
      text: text.trim(),
      replyTo: replyMessageId,
    });

    const populatedMessage = await Message.findById(newMessage._id)
      .populate("replyTo", "text sender");

    res.status(201).json(populatedMessage);
  } catch (error) {
    res.status(500).json({
      message: "Failed to send message",
      error: error.message,
    });
  }
};

// Get conversation messages
const getMessages = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const messages = await Message.find({
      $and: [
        {
          $or: [
            { sender: currentUserId, receiver: userId },
            { sender: userId, receiver: currentUserId },
          ],
        },
        { deletedFor: { $ne: currentUserId } },
      ],
    })
      .populate("replyTo", "text sender")
      .sort({ createdAt: 1 });

    res.status(200).json(messages);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch messages",
      error: error.message,
    });
  }
};

// Mark received messages as read
const markMessagesAsRead = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const result = await Message.updateMany(
      {
        sender: userId,
        receiver: currentUserId,
        read: false,
      },
      { $set: { read: true } }
    );

    res.status(200).json({
      message: "Messages marked as read",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to mark messages as read",
      error: error.message,
    });
  }
};

// Edit message
const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { text } = req.body;
    const currentUserId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ message: "Invalid message ID" });
    }

    if (!text || !text.trim()) {
      return res.status(400).json({
        message: "Message text cannot be empty",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      sender: currentUserId,
      deletedForEveryone: false,
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found or you cannot edit it",
      });
    }

    message.text = text.trim();
    message.isEdited = true;
    message.editedAt = new Date();

    await message.save();

    const updatedMessage = await Message.findById(messageId)
      .populate("replyTo", "text sender");

    res.status(200).json({
      message: "Message updated successfully",
      updatedMessage,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to edit message",
      error: error.message,
    });
  }
};

// Delete message
const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { action } = req.body;
    const currentUserId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ message: "Invalid message ID" });
    }

    if (!["forMe", "everyone"].includes(action)) {
      return res.status(400).json({ message: "Invalid delete action" });
    }

    const message = await Message.findOne({
      _id: messageId,
      $or: [
        { sender: currentUserId },
        { receiver: currentUserId },
      ],
    });

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    if (message.deletedForEveryone) {
      return res.status(400).json({
        message: "Message has already been deleted for everyone",
      });
    }

    if (action === "everyone") {
      if (message.sender.toString() !== currentUserId.toString()) {
        return res.status(403).json({
          message: "Only the sender can delete for everyone",
        });
      }

      message.deletedForEveryone = true;
      message.text = "This message was deleted";
      await message.save();
    } else {
      const alreadyDeleted = message.deletedFor.some(
        (id) => id.toString() === currentUserId.toString()
      );

      if (!alreadyDeleted) {
        message.deletedFor.push(currentUserId);
        await message.save();
      }
    }

    res.status(200).json({
      message: "Message deleted successfully",
      messageId,
      action,
      deletedForEveryone: message.deletedForEveryone,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to delete message",
      error: error.message,
    });
  }
};

module.exports = {
  sendMessage,
  getMessages,
  markMessagesAsRead,
  editMessage,
  deleteMessage,
};
