import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

function AnalyzePage() {
  const navigate = useNavigate();
  const [resumeFile, setResumeFile] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  const handleViewHistory = () => {
    navigate("/history");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setResult(null);

    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    if (!resumeFile) {
      setError("Please select a resume file (PDF).");
      return;
    }

    if (!jobDescription.trim()) {
      setError("Please provide a job description.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", resumeFile);
    formData.append("jd", jobDescription);

    setLoading(true);

    try {
      const response = await fetch("http://localhost:5000/api/resume/analyze", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (response.status === 401) {
        localStorage.removeItem("token");
        navigate("/login", { replace: true });
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const message = data?.error || data?.message || "Analysis failed";
        throw new Error(message);
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError(err.message || "Analysis failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const scoreValue = useMemo(() => {
    if (!result || typeof result.score !== "number" || Number.isNaN(result.score)) {
      return null;
    }
    return Math.max(0, Math.min(100, result.score));
  }, [result]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 px-4 py-12 text-slate-100 sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-slate-900/70 px-4 py-1 text-xs font-medium uppercase tracking-[0.25em] text-slate-400">
              Dashboard
            </span>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white lg:text-4xl">
              AI Resume Analyzer
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-slate-400">
              Upload a candidate resume and benchmark it against your job description. Get a match score,
              highlighted strengths, and missing skills in seconds.
            </p>
          </div>
          <div className="flex gap-3">
          <button
            type="button"
            onClick={handleViewHistory}
            className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 shadow-lg shadow-slate-900/40 transition hover:border-indigo-400/60 hover:bg-indigo-500/10 hover:text-white"
          >
            View History
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 shadow-lg shadow-slate-900/40 transition hover:border-rose-400/60 hover:bg-rose-500/10 hover:text-rose-100"
          >
            Logout
          </button>
        </div>
        </header>

        <section className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl shadow-indigo-900/30 backdrop-blur">
              <h2 className="text-lg font-medium text-slate-100">Submit for Analysis</h2>
              <p className="mt-2 text-sm text-slate-400">
                Provide a resume file and detailed job description to receive an instant compatibility report.
              </p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-6">
                <div className="space-y-2">
                  <label htmlFor="resume" className="text-sm font-medium text-slate-300">
                    Resume File (PDF)
                  </label>
                  <input
                    id="resume"
                    type="file"
                    accept=".pdf"
                    onChange={(event) => setResumeFile(event.target.files?.[0] ?? null)}
                    className="block w-full cursor-pointer rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-300 file:mr-4 file:rounded-md file:border-0 file:bg-indigo-500 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:border-indigo-400/70 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                  <p className="text-xs text-slate-500">Max size 5MB. Only PDF files supported.</p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="jobDescription" className="text-sm font-medium text-slate-300">
                    Job Description
                  </label>
                  <textarea
                    id="jobDescription"
                    rows={8}
                    value={jobDescription}
                    onChange={(event) => setJobDescription(event.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 shadow-inner shadow-slate-950/40 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Paste the role summary, responsibilities, and required skills."
                    required
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 shadow shadow-rose-950/30">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/40 transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:bg-indigo-400"
                >
                  {loading ? "Analyzing..." : "Analyze Resume"}
                </button>
              </form>
            </div>

            <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6 shadow-xl shadow-indigo-900/20 backdrop-blur">
              <h3 className="text-sm font-medium uppercase tracking-[0.3em] text-slate-500">Tips</h3>
              <ul className="mt-4 space-y-3 text-sm text-slate-400">
                <li>• Include clear bullet points in your job description for better matching.</li>
                <li>• Upload resumes in PDF format to preserve formatting and extract consistent text.</li>
                <li>• Highlight must-have skills explicitly so they appear in the gap analysis.</li>
              </ul>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-slate-900/60 p-8 shadow-2xl shadow-indigo-900/30 backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-medium text-slate-100">Analysis Snapshot</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Results appear here after you submit a resume and job description.
                </p>
              </div>
              {scoreValue !== null && (
                <div className="text-right">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Match Score</p>
                  <p className="mt-1 text-2xl font-semibold text-white">{scoreValue}%</p>
                </div>
              )}
            </div>

            {scoreValue !== null && (
              <div className="mt-6">
                <div className="h-2 w-full rounded-full bg-slate-800">
                  <div
                    className={`h-2 rounded-full bg-gradient-to-r from-indigo-400 via-indigo-500 to-emerald-400 transition-all`}
                    style={{ width: `${scoreValue}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  A higher percentage indicates stronger alignment between the resume and job description.
                </p>
              </div>
            )}

            {result ? (
              <div className="mt-8 space-y-8">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 shadow shadow-slate-950/30">
                    <p className="text-sm font-medium text-slate-300">Feedback Summary</p>
                    <p className="mt-2 text-sm text-slate-200">
                      {result.feedback || "No feedback provided."}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 shadow shadow-slate-950/30">
                    <p className="text-sm font-medium text-slate-300">Suggested Actions</p>
                    <p className="mt-2 text-sm text-slate-200">
                      {Array.isArray(result.suggestions) && result.suggestions.length > 0
                        ? result.suggestions.join(" • ")
                        : "No additional suggestions."}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 shadow shadow-emerald-950/20">
                    <p className="text-sm font-semibold text-emerald-200">Matched Skills</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {Array.isArray(result.matched_skills) && result.matched_skills.length > 0 ? (
                        result.matched_skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-100 shadow shadow-emerald-900/30"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <p className="text-xs text-emerald-100/80">No matched skills identified.</p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 shadow shadow-rose-950/20">
                    <p className="text-sm font-semibold text-rose-200">Missing Skills</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {Array.isArray(result.missing_skills) && result.missing_skills.length > 0 ? (
                        result.missing_skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-100 shadow shadow-rose-900/30"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <p className="text-xs text-rose-100/80">No gaps detected.</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-8 rounded-2xl border border-dashed border-white/10 bg-slate-900/70 p-8 text-sm text-slate-400">
                Submit a resume and job description to see AI-driven insights, including match score, matched skills,
                missing skills, and tailored feedback.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default AnalyzePage;

