const API_URL = "http://localhost:5000/api";
const SERVER_URL = "http://localhost:5000";

export interface UploadedFile {
  originalName: string;
  filename: string;
  mimetype: string;
  size: number;
  url: string;
}

export const uploadFile = async (
  file: File
): Promise<UploadedFile> => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please login before uploading files");
  }

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/files`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "File upload failed");
  }

  const uploadedFile: UploadedFile = data.file;

  return {
    ...uploadedFile,
    url: uploadedFile.url.startsWith("http")
      ? uploadedFile.url
      : `${SERVER_URL}${uploadedFile.url}`,
  };
};