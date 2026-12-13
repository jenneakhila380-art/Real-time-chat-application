const User = require("../models/User");
const Message = require("../models/Message");

const getUsers = async (req, res) => {
  try {
    const users = await User.find({
      _id: { $ne: req.user._id },
    })
      .select("name email profilePicture statusMessage isOnline")
      .sort({ name: 1 });

    const usersWithUnreadCount = await Promise.all(
      users.map(async (user) => {
        const unreadCount = await Message.countDocuments({
          sender: user._id,
          receiver: req.user._id,
          read: false,
        });

        return {
          ...user.toObject(),
          unreadCount,
        };
      })
    );

    res.status(200).json({
      message: "Users fetched successfully",
      users: usersWithUnreadCount,
    });
  } catch (error) {
    console.error("Get users error:", error.message);
    res.status(500).json({
      message: "Unable to fetch users",
    });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { name, profilePicture, statusMessage } = req.body;

    const updates = {};

    if (typeof name === "string") {
      const trimmedName = name.trim();

      if (!trimmedName || trimmedName.length > 50) {
        return res.status(400).json({
          message: "Name must be between 1 and 50 characters",
        });
      }

      updates.name = trimmedName;
    }

    if (typeof profilePicture === "string") {
      updates.profilePicture = profilePicture.trim();
    }

    if (typeof statusMessage === "string") {
      if (statusMessage.length > 150) {
        return res.status(400).json({
          message: "Status message cannot exceed 150 characters",
        });
      }

      updates.statusMessage = statusMessage.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No profile details provided",
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      message: "Profile updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update profile error:", error.message);
    res.status(500).json({
      message: "Unable to update profile",
    });
  }
};

module.exports = { getUsers, updateProfile };