const Message = require("../models/Message");
const mongoose = require("mongoose");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Send direct message
const sendMessage = async (req, res) => {
  try {
    const { receiverId, text = "", replyTo = null, attachments = [] } = req.body;

    if (!isValidId(receiverId)) {
      return res.status(400).json({ message: "Invalid receiver ID" });
    }

    if (
      typeof text !== "string" ||
      (!text.trim() && (!Array.isArray(attachments) || !attachments.length))
    ) {
      return res.status(400).json({
        message: "Message text or attachment is required",
      });
    }

    let replyMessageId = null;

    if (replyTo) {
      const original = await Message.findOne({
        _id: replyTo,
        $or: [
          { sender: req.user._id, receiver: receiverId },
          { sender: receiverId, receiver: req.user._id },
        ],
        deletedForEveryone: false,
      });

      if (!original) {
        return res.status(404).json({ message: "Original message not found" });
      }

      replyMessageId = original._id;
    }

    const message = await Message.create({
      sender: req.user._id,
      receiver: receiverId,
      text: text.trim(),
      replyTo: replyMessageId,
      attachments,
    });

    const populated = await Message.findById(message._id)
      .populate("sender", "name email profilePicture")
      .populate("replyTo", "text sender");

    res.status(201).json(populated);
  } catch (error) {
    console.error("Send message error:", error);
    res.status(500).json({ message: "Failed to send message" });
  }
};

// Fetch direct conversation
const getMessages = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;

    if (!isValidId(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const messages = await Message.find({
      $or: [
        { sender: currentUserId, receiver: userId },
        { sender: userId, receiver: currentUserId },
      ],
      deletedFor: { $ne: currentUserId },
    })
      .populate("sender", "name email profilePicture")
      .populate("replyTo", "text sender")
      .sort({ createdAt: 1 });

    res.status(200).json(messages);
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({ message: "Failed to fetch messages" });
  }
};

// Mark direct messages as read
const markMessagesAsRead = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isValidId(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const result = await Message.updateMany(
      {
        sender: userId,
        receiver: req.user._id,
        read: false,
      },
      {
        $set: { read: true },
        $addToSet: { readBy: req.user._id },
      }
    );

    res.status(200).json({
      message: "Messages marked as read",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark read error:", error);
    res.status(500).json({ message: "Failed to mark messages as read" });
  }
};

// Edit a message
const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { text } = req.body;

    if (!isValidId(messageId) || !text?.trim()) {
      return res.status(400).json({ message: "Valid message and text required" });
    }

    const message = await Message.findOne({
      _id: messageId,
      sender: req.user._id,
      deletedForEveryone: false,
    });

    if (!message) {
      return res.status(404).json({ message: "Message not found or not editable" });
    }

    message.text = text.trim();
    message.isEdited = true;
    message.editedAt = new Date();

    await message.save();

    const updatedMessage = await Message.findById(messageId)
      .populate("sender", "name email profilePicture")
      .populate("replyTo", "text sender");

    res.status(200).json({
      message: "Message updated successfully",
      updatedMessage,
    });
  } catch (error) {
    console.error("Edit message error:", error);
    res.status(500).json({ message: "Failed to edit message" });
  }
};

// Delete a message
const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { action } = req.body;

    if (!isValidId(messageId) || !["forMe", "everyone"].includes(action)) {
      return res.status(400).json({ message: "Invalid delete request" });
    }

    const message = await Message.findOne({
      _id: messageId,
      $or: [
        { sender: req.user._id },
        { receiver: req.user._id },
      ],
    });

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    if (action === "everyone") {
      if (message.sender.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          message: "Only the sender can delete for everyone",
        });
      }

      message.deletedForEveryone = true;
      message.text = "This message was deleted";
      message.attachments = [];
    } else {
      message.deletedFor.addToSet
        ? message.deletedFor.addToSet(req.user._id)
        : message.deletedFor.push(req.user._id);
    }

    await message.save();

    res.status(200).json({
      message: "Message deleted successfully",
      messageId,
      action,
    });
  } catch (error) {
    console.error("Delete message error:", error);
    res.status(500).json({ message: "Failed to delete message" });
  }
};

// Search messages in a direct conversation
const searchMessages = async (req, res) => {
  try {
    const { userId } = req.params;
    const query = String(req.query.q || "").trim();

    if (!isValidId(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    if (!query) {
      return res.status(200).json({ messages: [] });
    }

    const messages = await Message.find({
      $or: [
        { sender: req.user._id, receiver: userId },
        { sender: userId, receiver: req.user._id },
      ],
      deletedFor: { $ne: req.user._id },
      deletedForEveryone: false,
      text: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
    })
      .populate("sender", "name email")
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({ messages });
  } catch (error) {
    console.error("Search messages error:", error);
    res.status(500).json({ message: "Failed to search messages" });
  }
};

// Forward a message to another user
const forwardMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { receiverId } = req.body;

    if (!isValidId(messageId) || !isValidId(receiverId)) {
      return res.status(400).json({ message: "Invalid IDs" });
    }

    const original = await Message.findOne({
      _id: messageId,
      $or: [
        { sender: req.user._id },
        { receiver: req.user._id },
      ],
      deletedForEveryone: false,
      deletedFor: { $ne: req.user._id },
    });

    if (!original) {
      return res.status(404).json({ message: "Original message not found" });
    }

    const forwarded = await Message.create({
      sender: req.user._id,
      receiver: receiverId,
      text: original.text,
      attachments: original.attachments,
      forwardedFrom: original._id,
    });

    res.status(201).json({
      message: "Message forwarded successfully",
      forwarded,
    });
  } catch (error) {
    console.error("Forward message error:", error);
    res.status(500).json({ message: "Failed to forward message" });
  }
};

// Toggle reaction
const toggleReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!isValidId(messageId) || typeof emoji !== "string" || !emoji.trim()) {
      return res.status(400).json({ message: "Invalid reaction" });
    }

    const message = await Message.findOne({
      _id: messageId,
      $or: [
        { sender: req.user._id },
        { receiver: req.user._id },
      ],
      deletedForEveryone: false,
    });

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    const existing = message.reactions.find(
      (reaction) => reaction.user.toString() === req.user._id.toString()
    );

    if (existing && existing.emoji === emoji) {
      message.reactions = message.reactions.filter(
        (reaction) => reaction.user.toString() !== req.user._id.toString()
      );
    } else if (existing) {
      existing.emoji = emoji;
    } else {
      message.reactions.push({
        user: req.user._id,
        emoji,
      });
    }

    await message.save();

    res.status(200).json({
      message: "Reaction updated",
      reactions: message.reactions,
    });
  } catch (error) {
    console.error("Reaction error:", error);
    res.status(500).json({ message: "Failed to update reaction" });
  }
};

// Pin / unpin a direct message
const togglePinMessage = async (req, res) => {
  try {
    const { messageId } = req.params;

    if (!isValidId(messageId)) {
      return res.status(400).json({ message: "Invalid message ID" });
    }

    const message = await Message.findOne({
      _id: messageId,
      $or: [
        { sender: req.user._id },
        { receiver: req.user._id },
      ],
      deletedForEveryone: false,
    });

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    message.isPinned = !message.isPinned;
    message.pinnedBy = message.isPinned ? req.user._id : null;
    message.pinnedAt = message.isPinned ? new Date() : null;

    await message.save();

    res.status(200).json({
      message: message.isPinned ? "Message pinned" : "Message unpinned",
      isPinned: message.isPinned,
    });
  } catch (error) {
    console.error("Pin message error:", error);
    res.status(500).json({ message: "Failed to update pin" });
  }
};

module.exports = {
  sendMessage,
  getMessages,
  markMessagesAsRead,
  editMessage,
  deleteMessage,
  searchMessages,
  forwardMessage,
  toggleReaction,
  togglePinMessage,
};