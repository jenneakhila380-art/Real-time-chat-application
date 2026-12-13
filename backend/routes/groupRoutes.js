const express = require("express");
const router = express.Router();

const {
  createGroup,
  getMyGroups,
  addGroupMembers,
  removeGroupMember,
  updateGroup,
  leaveGroup,
  deleteGroup,
} = require("../controllers/groupController");

const {
  getGroupMessages,
  sendGroupMessage,
  markGroupMessagesAsRead,
  searchGroupMessages,
} = require("../controllers/groupMessageController");

const { protect } = require("../middleware/authMiddleware");

// Create and list groups
router.post("/", protect, createGroup);
router.get("/", protect, getMyGroups);

// Group message search (before general messages route)
router.get("/:groupId/messages/search", protect, searchGroupMessages);

// Group messages
router.get("/:groupId/messages", protect, getGroupMessages);
router.post("/:groupId/messages", protect, sendGroupMessage);
router.put("/:groupId/read", protect, markGroupMessagesAsRead);

// Group member management
router.post("/:groupId/members", protect, addGroupMembers);
router.delete("/:groupId/members/:memberId", protect, removeGroupMember);

// Update group details
router.patch("/:groupId", protect, updateGroup);

// Leave or delete group
router.post("/:groupId/leave", protect, leaveGroup);
router.delete("/:groupId", protect, deleteGroup);

module.exports = router;