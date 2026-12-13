const express = require("express");
const router = express.Router();

const {
  createGroup,
  getMyGroups,
} = require("../controllers/groupController");

const { protect } = require("../middleware/authMiddleware");

router.post("/", protect, createGroup);

router.get("/", protect, getMyGroups);

module.exports = router;