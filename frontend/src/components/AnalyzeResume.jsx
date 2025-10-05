import { useState } from "react";
import api from "../api";

const AnalyzeResume = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [result, setResult] = useState(null);

  const handleFileChange = (event) => {
    const file = event.target.files && event.target.files[0];
    setSelectedFile(file ?? null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      setStatus({ type: "error", message: "Please upload a resume file before analyzing." });
      return;
    }

    if (!jobDescription.trim()) {
      setStatus({ type: "error", message: "Please enter a job description." });
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setStatus({ type: "error", message: "You must be logged in to analyze resumes." });
      return;
    }

    const formData = new FormData();
    formData.append("resume", selectedFile);
    formData.append("jd", jobDescription);

    setLoading(true);
    setStatus({ type: "", message: "" });

    try {
      const response = await api.post("/resume/analyze", formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });

      setResult(response.data ?? null);
      setStatus({ type: "success", message: "Analysis complete." });
    } catch (error) {
      const message =
        (error.response && error.response.data && error.response.data.message) ||
        error.message ||
        "Analysis failed. Please try again.";

      setStatus({ type: "error", message });
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const statusStyles =
    status.type === "success"
      ? "bg-green-100 text-green-700"
      : "bg-rose-100 text-rose-700";

  return (
    <div className="max-w-3xl mx-auto rounded-lg bg-white p-8 shadow-lg">
      <h1 className="text-2xl font-semibold text-slate-900">Analyze a Resume</h1>
      <p className="mt-2 text-sm text-slate-500">
        Upload a resume and provide the job description to see how well it matches.
      </p>

      {status.message && (
        <div
          className={`mt-4 rounded-md border border-transparent px-4 py-3 text-sm ${statusStyles}`}
          role="alert"
        >
          {status.message}
        </div>
      )}

      <form className="mt-6 space-y-6" onSubmit={handleSubmit}>
        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="resume">
            Resume file
          </label>
          <input
            id="resume"
            name="resume"
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={handleFileChange}
            className="mt-1 block w-full text-sm text-slate-600 file:mr-4 file:rounded-md file:border-0 file:bg-indigo-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-indigo-700"
          />
          <p className="mt-1 text-xs text-slate-400">Accepted formats: PDF, DOC, DOCX.</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="jobDescription">
            Job description
          </label>
          <textarea
            id="jobDescription"
            name="jobDescription"
            rows="6"
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            placeholder="Paste the job description here..."
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-400"
        >
          {loading ? "Analyzing..." : "Analyze resume"}
        </button>
      </form>

      {result && (
        <div className="mt-8 space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
              <h2 className="text-lg font-semibold text-slate-900">Match score</h2>
              <p className="mt-2 text-3xl font-bold text-indigo-600">
                {typeof result.score === "number" ? `${Math.round(result.score)}%` : "N/A"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Higher scores indicate a closer alignment between the resume and the job description.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
              <h2 className="text-lg font-semibold text-slate-900">Feedback summary</h2>
              <p className="mt-2 text-sm text-slate-700">
                {result.feedback || "No additional feedback was provided."}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Matched skills</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {Array.isArray(result.matchedSkills) && result.matchedSkills.length > 0 ? (
                  result.matchedSkills.map((skill) => (
                    <li key={skill} className="rounded-md bg-green-100 px-3 py-1 text-green-700">
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">No matched skills identified.</li>
                )}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Missing skills</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {Array.isArray(result.missingSkills) && result.missingSkills.length > 0 ? (
                  result.missingSkills.map((skill) => (
                    <li key={skill} className="rounded-md bg-rose-100 px-3 py-1 text-rose-700">
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">No missing skills reported.</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyzeResume;
