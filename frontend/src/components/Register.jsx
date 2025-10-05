import { useState } from "react";
import api from "../api.js";

const Register = () => {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [status, setStatus] = useState({ type: "", message: "" });
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus({ type: "", message: "" });
    setLoading(true);

    try {
      const { email, password } = formData;
      await api.post("/auth/register", { email, password });
      setStatus({
        type: "success",
        message: "Account created successfully. You can sign in now.",
      });
      setFormData({ email: "", password: "" });
    } catch (error) {
      const message = (
        error.response?.data?.message ||
        error.message ||
        "Registration failed. Please try again."
      );

      setStatus({ type: "error", message });
    } finally {
      setLoading(false);
    }
  };

  const statusStyles =
    status.type === "success"
      ? "bg-green-100 text-green-700"
      : "bg-rose-100 text-rose-700";

  return (
    <div className="max-w-md mx-auto rounded-lg bg-white p-8 shadow-lg">
      <h1 className="text-2xl font-semibold text-slate-900">Create an account</h1>
      <p className="mt-2 text-sm text-slate-500">
        Sign up to start analyzing resumes for your roles.
      </p>

      {status.message && (
        <div
          className={`mt-4 rounded-md border border-transparent px-4 py-3 text-sm ${statusStyles}`}
          role="alert"
        >
          {status.message}
        </div>
      )}

      <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={formData.email}
            onChange={handleChange}
            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={formData.password}
            onChange={handleChange}
            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            placeholder="Create a secure password"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-400"
        >
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>
    </div>
  );
};

export default Register;
