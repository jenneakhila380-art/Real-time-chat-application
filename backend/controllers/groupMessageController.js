const mongoose = require("mongoose");
const Message = require("../models/Message");
const Group = require("../models/Group");

// Check whether the current user belongs to the group
const checkGroupMember = async (groupId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(groupId)) {
    return null;
  }

  const group = await Group.findById(groupId);

  if (!group) return null;

  const isMember = group.members.some(
    (member) => member.toString() === userId.toString()
  );

  return isMember ? group : null;
};

// Get group messages
const getGroupMessages = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    const group = await checkGroupMember(groupId, userId);

    if (!group) {
      return res.status(403).json({
        message: "Group not found or you are not a member",
      });
    }

    const messages = await Message.find({
      group: groupId,
      deletedFor: { $ne: userId },
    })
      .populate("sender", "name email profilePicture")
      .populate({
        path: "replyTo",
        select: "text sender attachments",
        populate: {
          path: "sender",
          select: "name",
        },
      })
      .populate("forwardedFrom")
      .sort({ createdAt: 1 });

    res.status(200).json({ messages });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch group messages",
      error: error.message,
    });
  }
};

// Send a group message
const sendGroupMessage = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { text, attachments = [], replyTo } = req.body;
    const userId = req.user._id;

    const group = await checkGroupMember(groupId, userId);

    if (!group) {
      return res.status(403).json({
        message: "Group not found or you are not a member",
      });
    }

    if ((!text || !text.trim()) && attachments.length === 0) {
      return res.status(400).json({
        message: "Message text or attachment is required",
      });
    }

    if (replyTo) {
      const originalMessage = await Message.findOne({
        _id: replyTo,
        group: groupId,
      });

      if (!originalMessage) {
        return res.status(404).json({
          message: "Reply message not found",
        });
      }
    }

    const message = await Message.create({
      sender: userId,
      group: groupId,
      text: text || "",
      attachments,
      replyTo: replyTo || null,
    });

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name email profilePicture")
      .populate("replyTo", "text sender attachments");

    res.status(201).json({
      message: "Group message sent successfully",
      data: populatedMessage,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to send group message",
      error: error.message,
    });
  }
};

// Mark group messages as read
const markGroupMessagesAsRead = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    const group = await checkGroupMember(groupId, userId);

    if (!group) {
      return res.status(403).json({
        message: "Group not found or you are not a member",
      });
    }

    await Message.updateMany(
      {
        group: groupId,
        sender: { $ne: userId },
        readBy: { $ne: userId },
      },
      {
        $addToSet: { readBy: userId },
      }
    );

    res.status(200).json({
      message: "Group messages marked as read",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update read receipts",
      error: error.message,
    });
  }
};

// Search messages inside a group
const searchGroupMessages = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { q } = req.query;
    const userId = req.user._id;

    const group = await checkGroupMember(groupId, userId);

    if (!group) {
      return res.status(403).json({
        message: "Group not found or you are not a member",
      });
    }

    if (!q || !q.trim()) {
      return res.status(400).json({
        message: "Search query is required",
      });
    }

    const escapedQuery = q.trim().replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const messages = await Message.find({
      group: groupId,
      deletedFor: { $ne: userId },
      text: { $regex: escapedQuery, $options: "i" },
    })
      .populate("sender", "name email profilePicture")
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({ messages });
  } catch (error) {
    res.status(500).json({
      message: "Failed to search group messages",
      error: error.message,
    });
  }
};

module.exports = {
  getGroupMessages,
  sendGroupMessage,
  markGroupMessagesAsRead,
  searchGroupMessages,
};