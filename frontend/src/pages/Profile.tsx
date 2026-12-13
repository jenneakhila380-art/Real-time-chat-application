import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { updateProfile } from "../services/api";

interface User {
  _id: string;
  name: string;
  email: string;
  profilePicture?: string;
  statusMessage?: string;
}

function Profile() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [profilePicture, setProfilePicture] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const storedUser = localStorage.getItem("user");

    if (!storedUser || !localStorage.getItem("token")) {
      navigate("/login");
      return;
    }

    try {
      const parsedUser: User = JSON.parse(storedUser);
      setUser(parsedUser);
      setName(parsedUser.name || "");
      setProfilePicture(parsedUser.profilePicture || "");
      setStatusMessage(parsedUser.statusMessage || "");
    } catch {
      localStorage.removeItem("user");
      navigate("/login");
    }
  }, [navigate]);

  const handleImageChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSize = 400;

        const scale = Math.min(
          maxSize / image.width,
          maxSize / image.height,
          1
        );

        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);

        const context = canvas.getContext("2d");

        if (!context) {
          setError("Unable to process image.");
          return;
        }

        context.drawImage(
          image,
          0,
          0,
          canvas.width,
          canvas.height
        );

        const compressedImage = canvas.toDataURL(
          "image/jpeg",
          0.75
        );

        setProfilePicture(compressedImage);
      };

      image.onerror = () => {
        setError("Unable to load selected image.");
      };

      image.src = reader.result as string;
    };

    reader.onerror = () => {
      setError("Unable to read selected image.");
    };

    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!name.trim()) {
      setError("Name is required.");
      return;
    }

    try {
      setLoading(true);

      const updatedUser = await updateProfile({
        name: name.trim(),
        profilePicture,
        statusMessage: statusMessage.trim(),
      });

      const updatedData = { ...user, ...updatedUser };

      setUser(updatedData);
      localStorage.setItem(
        "user",
        JSON.stringify(updatedData)
      );

      setSuccess("Profile updated successfully!");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update profile."
      );
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen h-screen overflow-y-auto bg-gradient-to-br from-purple-50 via-white to-blue-50 p-5">
      <div className="max-w-2xl mx-auto">
        <Link
          to="/users"
          className="text-purple-700 font-semibold"
        >
          ← Back to Chats
        </Link>

        <div className="bg-white rounded-3xl shadow-xl border border-purple-100 p-7 md:p-10 mt-6">
          <h1 className="text-3xl font-bold text-slate-900">
            My Profile
          </h1>

          <p className="text-slate-500 mt-2">
            Manage your ChatSphere profile details.
          </p>

          <div className="flex flex-col items-center my-8">
            <div className="relative">
              {profilePicture ? (
                <img
                  src={profilePicture}
                  alt="Profile"
                  className="w-28 h-28 rounded-full object-cover border-4 border-purple-100"
                />
              ) : (
                <div className="w-28 h-28 rounded-full bg-purple-100 flex items-center justify-center text-4xl font-bold text-purple-700 border-4 border-purple-100">
                  {name.charAt(0).toUpperCase()}
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-purple-600 text-white text-2xl font-bold border-4 border-white flex items-center justify-center hover:bg-purple-700 shadow-md"
                title="Change profile picture"
              >
                +
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageChange}
              />
            </div>

            <p className="text-xs text-purple-600 mt-3">
              Tap + to change profile picture
            </p>

            <p className="font-semibold text-slate-800 mt-2">
              {user.email}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-5"
          >
            <div>
              <label className="block text-sm font-semibold mb-2">
                Full Name
              </label>

              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                required
                className="w-full p-3 rounded-xl border border-slate-200 outline-none focus:border-purple-500"
                placeholder="Enter your name"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Status Message
              </label>

              <textarea
                value={statusMessage}
                onChange={(e) =>
                  setStatusMessage(e.target.value)
                }
                maxLength={150}
                rows={3}
                className="w-full p-3 rounded-xl border border-slate-200 outline-none focus:border-purple-500 resize-none"
                placeholder="What's on your mind?"
              />

              <p className="text-xs text-slate-400 text-right mt-1">
                {statusMessage.length}/150
              </p>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                {error}
              </p>
            )}

            {success && (
              <p className="text-sm text-green-700 bg-green-50 p-3 rounded-lg">
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-3 rounded-xl font-bold hover:opacity-90 disabled:opacity-60"
            >
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Profile;