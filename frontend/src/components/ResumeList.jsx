import React, { useEffect, useState } from "react";
import axios from "axios";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "",
});

export const fetchResumes = async (token) => {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const { data } = await apiClient.get("/resumes", { headers });
  return data;
};

const parseSkills = (value) => {
  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch (err) {
      // Fall back to comma separated parsing if the string is not valid JSON
      return value
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean);
    }
  }

  return [];
};

const formatScore = (score) => {
  if (score === null || score === undefined) {
    return "N/A";
  }

  const numericScore = Number(score);
  if (Number.isNaN(numericScore)) {
    return "N/A";
  }

  const percentage = numericScore <= 1 ? numericScore * 100 : numericScore;
  return `${Math.round(percentage)}%`;
};

const renderSkills = (skills, emptyLabel) => {
  const values = parseSkills(skills);

  if (values.length === 0) {
    return <span className="text-sm text-gray-400">{emptyLabel}</span>;
  }

  return (
    <ul className="flex flex-wrap gap-2">
      {values.map((skill) => (
        <li
          key={skill}
          className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
        >
          {skill}
        </li>
      ))}
    </ul>
  );
};

const ResumeList = () => {
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadResumes = async () => {
      try {
        const data = await fetchResumes();
        if (!isMounted) {
          return;
        }

        const normalized = Array.isArray(data)
          ? data.map((resume) => ({
              ...resume,
              matched_skills: parseSkills(resume.matched_skills),
              missing_skills: parseSkills(resume.missing_skills),
            }))
          : [];

        setResumes(normalized);
        setError(null);
      } catch (err) {
        if (!isMounted) {
          return;
        }

        console.error("Failed to load resumes", err);
        setError("Unable to load resumes right now. Please try again shortly.");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadResumes();

    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return <div className="p-6 text-gray-600">Loading resumes...</div>;
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded border border-red-200 bg-red-50 p-4 text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (resumes.length === 0) {
    return (
      <div className="p-6">
        <div className="rounded border border-dashed border-gray-300 bg-white p-8 text-center">
          <h2 className="text-lg font-semibold text-gray-900">No resumes yet</h2>
          <p className="mt-2 text-sm text-gray-500">
            Upload a resume to see it listed here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="overflow-hidden rounded-lg bg-white shadow">
        <div className="border-b border-gray-200 px-6 py-4">
          <h2 className="text-xl font-semibold text-gray-900">Uploaded Resumes</h2>
          <p className="mt-1 text-sm text-gray-500">Latest resumes ordered by submission date.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left font-medium uppercase tracking-wide text-gray-500">
                  Filename
                </th>
                <th className="px-6 py-3 text-left font-medium uppercase tracking-wide text-gray-500">
                  Score
                </th>
                <th className="px-6 py-3 text-left font-medium uppercase tracking-wide text-gray-500">
                  Matched Skills
                </th>
                <th className="px-6 py-3 text-left font-medium uppercase tracking-wide text-gray-500">
                  Missing Skills
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {resumes.map((resume) => (
                <tr key={resume.id ?? resume.filename}>
                  <td className="px-6 py-4 text-gray-900">
                    {resume.filename || "Untitled"}
                  </td>
                  <td className="px-6 py-4 text-gray-700">{formatScore(resume.score)}</td>
                  <td className="px-6 py-4 text-gray-700">
                    {renderSkills(resume.matched_skills, "No matched skills")}
                  </td>
                  <td className="px-6 py-4 text-gray-700">
                    {renderSkills(resume.missing_skills, "No missing skills")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ResumeList;
