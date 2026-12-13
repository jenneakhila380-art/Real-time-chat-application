const express = require("express");
const router = express.Router();

const {
  sendMessage,
  getMessages,
  markMessagesAsRead,
  editMessage,
  deleteMessage,
  searchMessages,
  forwardMessage,
  toggleReaction,
  togglePinMessage,
} = require("../controllers/messageController");

const { protect } = require("../middleware/authMiddleware");

// Direct messages
router.post("/", protect, sendMessage);
router.get("/:userId", protect, getMessages);

// Search messages
router.get("/:userId/search", protect, searchMessages);

// Read receipts
router.put("/:userId/read", protect, markMessagesAsRead);

// Edit and delete
router.put("/:messageId", protect, editMessage);
router.delete("/:messageId", protect, deleteMessage);

// Forward
router.post("/:messageId/forward", protect, forwardMessage);

// Reactions
router.post("/:messageId/reactions", protect, toggleReaction);

// Pin / unpin
router.put("/:messageId/pin", protect, togglePinMessage);

module.exports = router;