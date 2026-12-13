const API_URL = "http://localhost:5000/api";

const getToken = () => {
  const token = localStorage.getItem("token");
  if (!token) throw new Error("Please login first");
  return token;
};

const authHeaders = () => ({
  Authorization: `Bearer ${getToken()}`,
});

const handleResponse = async (response: Response) => {
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
};

export interface ChatUser {
  _id: string;
  name: string;
  email: string;
  profilePicture: string;
  isOnline: boolean;
  unreadCount: number;
  statusMessage?: string;
}

export const registerUser = async (
  name: string,
  email: string,
  password: string
) => {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return handleResponse(response);
};

export const loginUser = async (email: string, password: string) => {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return handleResponse(response);
};

export const getUsers = async (): Promise<ChatUser[]> => {
  const response = await fetch(`${API_URL}/users`, {
    headers: authHeaders(),
  });
  const data = await handleResponse(response);
  return data.users;
};

export const updateProfile = async (profileData: {
  name?: string;
  profilePicture?: string;
  statusMessage?: string;
}) => {
  const response = await fetch(`${API_URL}/users/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify(profileData),
  });
  const data = await handleResponse(response);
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
  const response = await fetch(`${API_URL}/groups`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify({ name, members }),
  });
  const data = await handleResponse(response);
  return data.group;
};

export const getMyGroups = async (): Promise<ChatGroup[]> => {
  const response = await fetch(`${API_URL}/groups`, {
    headers: authHeaders(),
  });
  const data = await handleResponse(response);
  return data.groups;
};

// Add members to a group
export const addGroupMembers = async (
  groupId: string,
  members: string[]
) => {
  const response = await fetch(`${API_URL}/groups/${groupId}/members`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify({ members }),
  });
  return handleResponse(response);
};

// Remove a member from a group
export const removeGroupMember = async (
  groupId: string,
  memberId: string
) => {
  const response = await fetch(
    `${API_URL}/groups/${groupId}/members/${memberId}`,
    {
      method: "DELETE",
      headers: authHeaders(),
    }
  );
  return handleResponse(response);
};

// Rename or update group details
export const updateGroup = async (
  groupId: string,
  updates: { name?: string; groupPicture?: string }
) => {
  const response = await fetch(`${API_URL}/groups/${groupId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify(updates),
  });
  return handleResponse(response);
};

// Leave a group
export const leaveGroup = async (groupId: string) => {
  const response = await fetch(`${API_URL}/groups/${groupId}/leave`, {
    method: "POST",
    headers: authHeaders(),
  });
  return handleResponse(response);
};

// Delete a group
export const deleteGroup = async (groupId: string) => {
  const response = await fetch(`${API_URL}/groups/${groupId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return handleResponse(response);
};

// Group messages
export const searchGroupMessages = async (
  groupId: string,
  query: string
) => {
  const response = await fetch(
    `${API_URL}/groups/${groupId}/messages/search?q=${encodeURIComponent(query)}`,
    { headers: authHeaders() }
  );
  return handleResponse(response);
};

export const markGroupMessagesAsRead = async (groupId: string) => {
  const response = await fetch(`${API_URL}/groups/${groupId}/read`, {
    method: "PUT",
    headers: authHeaders(),
  });
  return handleResponse(response);
};