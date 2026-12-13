const API_URL = "http://localhost:5000/api";

export interface ChatUser {
  _id: string;
  name: string;
  email: string;
  profilePicture: string;
  isOnline: boolean;
  unreadCount: number;
  statusMessage?: string;
}

// Register User
export const registerUser = async (
  name: string,
  email: string,
  password: string
) => {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name, email, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Registration failed");
  }

  return data;
};

// Login User
export const loginUser = async (
  email: string,
  password: string
) => {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Login failed");
  }

  return data;
};

// Get All Users Except Logged-in User
export const getUsers = async (): Promise<ChatUser[]> => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please log in to view users");
  }

  const response = await fetch(`${API_URL}/users`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to fetch users");
  }

  return data.users;
};
export const updateProfile = async (profileData: {
  name?: string;
  profilePicture?: string;
  statusMessage?: string;
}) => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please log in to update your profile");
  }

  const response = await fetch(`${API_URL}/users/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(profileData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Profile update failed");
  }

  return data.user;
};
export interface GroupMember {
  _id: string;
  name: string;
  email: string;
  profilePicture?: string;
}

export interface ChatGroup {
  _id: string;
  name: string;
  groupPicture?: string;
  members: GroupMember[];
  admins: GroupMember[];
  createdBy: GroupMember;
  createdAt: string;
  updatedAt: string;
}

export const createGroup = async (
  name: string,
  members: string[]
): Promise<ChatGroup> => {
  const token = localStorage.getItem("token");

  const response = await fetch(`${API_URL}/groups`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, members }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to create group");
  }

  return data.group;
};

export const getMyGroups = async (): Promise<ChatGroup[]> => {
  const token = localStorage.getItem("token");

  const response = await fetch(`${API_URL}/groups`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch groups");
  }

  return data.groups;
};