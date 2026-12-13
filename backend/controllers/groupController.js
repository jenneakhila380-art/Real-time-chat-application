const Group = require("../models/Group");
const User = require("../models/User");

const createGroup = async (req, res) => {
  try {
    const { name, members = [] } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Group name is required",
      });
    }

    if (!Array.isArray(members)) {
      return res.status(400).json({
        message: "Members must be an array",
      });
    }

    const uniqueMembers = [
      ...new Set([
        ...members.map(String),
        String(req.user._id),
      ]),
    ];

    const validUsers = await User.find({
      _id: { $in: uniqueMembers },
    }).select("_id");

    if (validUsers.length !== uniqueMembers.length) {
      return res.status(400).json({
        message: "One or more selected users do not exist",
      });
    }

    if (uniqueMembers.length < 2) {
      return res.status(400).json({
        message: "Select at least one member",
      });
    }

    const group = await Group.create({
      name: name.trim(),
      members: uniqueMembers,
      admins: [req.user._id],
      createdBy: req.user._id,
    });

    const populatedGroup = await Group.findById(group._id)
      .populate("members", "name email profilePicture")
      .populate("admins", "name email")
      .populate("createdBy", "name email");

    res.status(201).json({
      message: "Group created successfully",
      group: populatedGroup,
    });
  } catch (error) {
    console.error("Create group error:", error.message);

    res.status(500).json({
      message: "Unable to create group",
    });
  }
};

const getMyGroups = async (req, res) => {
  try {
    const groups = await Group.find({
      members: req.user._id,
    })
      .populate("members", "name email profilePicture")
      .populate("admins", "name email")
      .populate("createdBy", "name email")
      .sort({ updatedAt: -1 });

    res.status(200).json({ groups });
  } catch (error) {
    console.error("Get groups error:", error.message);

    res.status(500).json({
      message: "Unable to fetch groups",
    });
  }
};

module.exports = {
  createGroup,
  getMyGroups,
};