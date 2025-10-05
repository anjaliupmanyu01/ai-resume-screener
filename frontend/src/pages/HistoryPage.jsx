import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const columns = [
  { key: "filename", label: "Filename" },
  { key: "score", label: "Score" },
  { key: "created_at", label: "Analyzed" },
];

const formatDate = (value) => {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

function HistoryPage() {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    const fetchHistory = async () => {
      try {
        setError("");
        setLoading(true);
        const response = await fetch("http://localhost:5000/api/resume/history", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.status === 401) {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
          return;
        }

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          const message = data?.error || data?.message || "Failed to fetch history";
          throw new Error(message);
        }

        const data = await response.json();
        setHistory(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message || "Failed to fetch history.");
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [navigate]);

  const rows = useMemo(() => history.map((item) => ({
      ...item,
      score: typeof item.score === "number" ? `${Math.round(item.score)}%` : item.score ?? "N/A",
      created_at: formatDate(item.created_at),
    })), [history]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 px-4 py-12 text-slate-100 sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-slate-900/70 px-4 py-1 text-xs font-medium uppercase tracking-[0.25em] text-slate-400">
              History
            </span>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white lg:text-4xl">
              Analysis History
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-slate-400">
              Review all past resume analyses, including match scores and the dates they were generated.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate("/analyze")}
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 shadow-lg shadow-slate-900/40 transition hover:border-indigo-400/60 hover:bg-indigo-500/10 hover:text-white"
            >
              Back to Analyzer
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("token");
                navigate("/login", { replace: true });
              }}
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 shadow-lg shadow-slate-900/40 transition hover:border-rose-400/60 hover:bg-rose-500/10 hover:text-rose-100"
            >
              Logout
            </button>
          </div>
        </header>

        <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl shadow-indigo-900/30 backdrop-blur">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-medium text-slate-100">Resume Analyses</h2>
              <p className="mt-1 text-sm text-slate-400">
                {history.length > 0
                  ? `Showing ${history.length} recorded analyses.`
                  : "No analyses found yet."}
              </p>
            </div>
            {loading && (
              <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.3em] text-slate-400">
                <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-400" />
                Loading
              </div>
            )}
          </div>

          {error && (
            <div className="mt-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 shadow shadow-rose-950/30">
              {error}
            </div>
          )}

          <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
            <table className="min-w-full divide-y divide-white/10 text-sm">
              <thead className="bg-slate-900/80">
                <tr className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  {columns.map((column) => (
                    <th key={column.key} className="px-4 py-3">
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 bg-slate-950/40">
                {rows.length > 0 ? (
                  rows.map((item) => (
                    <tr key={item.id ?? `${item.filename}-${item.created_at}`} className="hover:bg-slate-900/60">
                      <td className="px-4 py-3 text-slate-200">{item.filename || "(untitled)"}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                          {item.score || "N/A"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{item.created_at || "-"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-4 py-6 text-center text-slate-500" colSpan={columns.length}>
                      {loading ? "" : "No history recorded yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default HistoryPage;
