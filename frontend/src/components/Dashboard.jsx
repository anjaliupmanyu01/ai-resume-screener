import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const SCORE_BUCKETS = [
  { label: "0-50", key: "0-50" },
  { label: "50-70", key: "50-70" },
  { label: "70-90", key: "70-90" },
  { label: "90-100", key: "90-100" },
];

const PIE_COLORS = ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728"];

const Dashboard = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchAnalytics = async () => {
      try {
        const { data } = await axios.get("/api/analytics");
        if (!isMounted) {
          return;
        }

        setAnalytics(data ?? null);
        setError(null);
      } catch (err) {
        if (!isMounted) {
          return;
        }

        console.error("Failed to load analytics", err);
        setError("Unable to load analytics. Please try again later.");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAnalytics();

    return () => {
      isMounted = false;
    };
  }, []);

  const topMissingSkills = useMemo(() => {
    if (!analytics || !Array.isArray(analytics.topMissingSkills)) {
      return [];
    }

    return analytics.topMissingSkills.map((item) => ({
      skill: item.skill || "Unknown",
      count: Number(item.count ?? 0),
    }));
  }, [analytics]);

  const bucketData = useMemo(() => {
    const source = analytics?.scoreBuckets ?? {};

    return SCORE_BUCKETS.map(({ label, key }) => ({
      label,
      value: Number(source[key] ?? source[label] ?? 0),
    }));
  }, [analytics]);

  const totalResumes = Number(analytics?.totalResumes ?? 0);
  const averageScore = analytics?.averageScore ?? null;
  const averageScoreDisplay =
    averageScore === null || Number.isNaN(Number(averageScore))
      ? "N/A"
      : `${Math.round(Number(averageScore))}`;

  if (loading) {
    return <div className="p-6 text-gray-600">Loading dashboard...</div>;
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

  if (!analytics) {
    return (
      <div className="p-6">
        <div className="rounded border border-dashed border-gray-300 bg-white p-8 text-center">
          <h2 className="text-lg font-semibold text-gray-900">No analytics yet</h2>
          <p className="mt-2 text-sm text-gray-500">Upload resumes to see analytics populate.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-gray-500">Total Resumes</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{totalResumes}</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-gray-500">Average Score</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">
            {averageScoreDisplay}
            {averageScoreDisplay !== "N/A" ? "%" : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900">Top Missing Skills</h3>
          <p className="mb-4 text-sm text-gray-500">Most frequently missing across resumes.</p>
          {topMissingSkills.length === 0 ? (
            <div className="rounded border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
              No missing skill data yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topMissingSkills} margin={{ top: 16, right: 16, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="skill" tick={{ fontSize: 12 }} interval={0} angle={-20} dy={10} textAnchor="end" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <RechartsTooltip cursor={{ fill: "rgba(148, 163, 184, 0.1)" }} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} fill="#6366f1" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900">Score Distribution</h3>
          <p className="mb-4 text-sm text-gray-500">Share of resumes in each score bucket.</p>
          <div className="flex h-72 w-full items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={bucketData}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={50}
                  paddingAngle={2}
                >
                  {bucketData.map((entry, index) => (
                    <Cell key={`slice-${entry.label}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip formatter={(value, name) => [`${value}`, `${name}`]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-4 space-y-2 text-sm text-gray-600">
            {bucketData.map((bucket, index) => (
              <li key={bucket.label} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                  />
                  <span>{bucket.label}</span>
                </div>
                <span className="font-medium text-gray-900">{bucket.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
