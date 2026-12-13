const mongoose = require("mongoose");
const Group = require("../models/Group");
const User = require("../models/User");
const Message = require("../models/Message");

const isGroupAdmin = (group, userId) =>
  group.admins.some(
    (admin) => admin.toString() === userId.toString()
  );

const createGroup = async (req, res) => {
  try {
    const { name, members = [], groupPicture = "" } = req.body;
    const userId = req.user._id;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Group name is required" });
    }

    const memberIds = [
      ...new Set(
        [...members, userId.toString()].map((id) => id.toString())
      ),
    ];

    const validMembers = await User.find({
      _id: { $in: memberIds },
    }).select("_id");

    if (validMembers.length !== memberIds.length) {
      return res.status(400).json({
        message: "One or more selected users do not exist",
      });
    }

    const group = await Group.create({
      name: name.trim(),
      groupPicture,
      members: memberIds,
      admins: [userId],
      createdBy: userId,
    });

    const populatedGroup = await Group.findById(group._id)
      .populate("members", "name email profilePicture")
      .populate("admins", "name email profilePicture")
      .populate("createdBy", "name email profilePicture");

    res.status(201).json({
      message: "Group created successfully",
      group: populatedGroup,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create group",
      error: error.message,
    });
  }
};

const getMyGroups = async (req, res) => {
  try {
    const groups = await Group.find({
      members: req.user._id,
    })
      .populate("members", "name email profilePicture isOnline")
      .populate("admins", "name email profilePicture")
      .populate("createdBy", "name email profilePicture")
      .sort({ updatedAt: -1 });

    res.status(200).json({ groups });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch groups",
      error: error.message,
    });
  }
};

const addGroupMembers = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { members = [] } = req.body;

    const group = await Group.findById(groupId);

    if (!group) {
      return res.status(404).json({ message: "Group not found" });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only group admins can add members",
      });
    }

    const memberIds = [...new Set(members.map(String))];

    const validMembers = await User.find({
      _id: { $in: memberIds },
    }).select("_id");

    if (validMembers.length !== memberIds.length) {
      return res.status(400).json({
        message: "One or more users do not exist",
      });
    }

    group.members.addToSet(...memberIds);
    await group.save();

    const updatedGroup = await Group.findById(groupId)
      .populate("members", "name email profilePicture")
      .populate("admins", "name email profilePicture")
      .populate("createdBy", "name email profilePicture");

    res.status(200).json({
      message: "Members added successfully",
      group: updatedGroup,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to add members",
      error: error.message,
    });
  }
};

const removeGroupMember = async (req, res) => {
  try {
    const { groupId, memberId } = req.params;

    const group = await Group.findById(groupId);

    if (!group) {
      return res.status(404).json({ message: "Group not found" });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only group admins can remove members",
      });
    }

    if (memberId === group.createdBy.toString()) {
      return res.status(400).json({
        message: "The group creator cannot be removed",
      });
    }

    group.members.pull(memberId);
    group.admins.pull(memberId);

    await group.save();

    res.status(200).json({
      message: "Member removed successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to remove member",
      error: error.message,
    });
  }
};

const updateGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { name, groupPicture } = req.body;

    const group = await Group.findById(groupId);

    if (!group) {
      return res.status(404).json({ message: "Group not found" });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only group admins can update group details",
      });
    }

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({
          message: "Group name cannot be empty",
        });
      }
      group.name = name.trim();
    }

    if (groupPicture !== undefined) {
      group.groupPicture = groupPicture;
    }

    await group.save();

    const updatedGroup = await Group.findById(groupId)
      .populate("members", "name email profilePicture")
      .populate("admins", "name email profilePicture")
      .populate("createdBy", "name email profilePicture");

    res.status(200).json({
      message: "Group updated successfully",
      group: updatedGroup,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update group",
      error: error.message,
    });
  }
};

const leaveGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    const group = await Group.findById(groupId);

    if (!group) {
      return res.status(404).json({ message: "Group not found" });
    }

    if (!group.members.some((member) => member.toString() === userId.toString())) {
      return res.status(400).json({
        message: "You are not a member of this group",
      });
    }

    if (group.createdBy.toString() === userId.toString()) {
      return res.status(400).json({
        message: "Transfer ownership before leaving this group",
      });
    }

    group.members.pull(userId);
    group.admins.pull(userId);

    await group.save();

    res.status(200).json({
      message: "You left the group successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to leave group",
      error: error.message,
    });
  }
};

const deleteGroup = async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await Group.findById(groupId);

    if (!group) {
      return res.status(404).json({ message: "Group not found" });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only group admins can delete the group",
      });
    }

    await Message.deleteMany({ group: groupId });
    await group.deleteOne();

    res.status(200).json({
      message: "Group deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to delete group",
      error: error.message,
    });
  }
};

module.exports = {
  createGroup,
  getMyGroups,
  addGroupMembers,
  removeGroupMember,
  updateGroup,
  leaveGroup,
  deleteGroup,
};