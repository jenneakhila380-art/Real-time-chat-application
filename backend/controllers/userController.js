const User = require("../models/User");
const Message = require("../models/Message");

const getUsers = async (req, res) => {
  try {
    const users = await User.find({
      _id: { $ne: req.user._id },
    })
      .select("name email profilePicture isOnline")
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

module.exports = { getUsers };