const express = require("express");
const router = express.Router();

const {
  sendMessage,
  getMessages,
  markMessagesAsRead,
  editMessage,
  deleteMessage,
} = require("../controllers/messageController");

const { protect } = require("../middleware/authMiddleware");

router.post("/", protect, sendMessage);

router.get("/:userId", protect, getMessages);

router.put("/:userId/read", protect, markMessagesAsRead);

router.put("/:messageId", protect, editMessage);

router.delete("/:messageId", protect, deleteMessage);

module.exports = router;