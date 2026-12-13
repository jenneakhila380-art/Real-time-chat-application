const express = require("express");
const router = express.Router();

const upload = require("../middleware/uploadMiddleware");
const { uploadFile } = require("../controllers/fileController");
const { protect } = require("../middleware/authMiddleware");

// Upload images, videos and documents
router.post("/", protect, (req, res, next) => {
  upload.single("file")(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        message: error.message || "File upload failed",
      });
    }

    next();
  });
}, uploadFile);

module.exports = router;