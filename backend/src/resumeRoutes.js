import express from "express";
import multer from "multer";
import pool from "./db.js";
import requireAuth from "./middleware/auth.js";
import { extractTextFromFile } from "./utils/extractText.js";

const router = express.Router();

const storage = multer.memoryStorage();
const upload = multer({ storage });

const RESUME_COLUMNS =
  "id, filename, matched_skills, missing_skills, score, feedback, suggestions, created_at";

const normalizeResumeRow = (row) => {
  if (!row) {
    return row;
  }

  const normalized = { ...row };

  if (normalized.score !== null && typeof normalized.score !== "number") {
    const numericScore = Number(normalized.score);
    normalized.score = Number.isNaN(numericScore) ? normalized.score : numericScore;
  }

  for (const field of ["matched_skills", "missing_skills", "suggestions"]) {
    const value = normalized[field];
    if (typeof value === "string") {
      try {
        normalized[field] = JSON.parse(value);
      } catch (parseErr) {
        console.warn(`Failed to parse ${field} JSON from resumes table`, {
          message: parseErr.message,
        });
      }
    }
  }

  return normalized;
};

const STOPWORDS = new Set(["", "a", "an", "the", "and", "with", "for", "to", "of", "in", "on", "at", "by", "is", "are", "be", "this", "that", "it", "from"]);

const sanitizeText = (text = "") =>
  text.toLowerCase().replace(/[^a-z0-9\s,]+/g, " ").replace(/\s+/g, " ").trim();

const extractKeywords = (text) => {
  const sanitized = sanitizeText(text);
  if (!sanitized) {
    return [];
  }

  const tokens = sanitized
    .split(/[\s,]+/)
    .map((word) => word.trim())
    .filter((word) => word && !STOPWORDS.has(word));

  return Array.from(new Set(tokens));
};

const buildSuggestions = (missingSkills) =>
  missingSkills.map((skill) => `Add or emphasize experience with ${skill}.`);

const buildFeedback = (matchedSkills, missingSkills) => {
  if (missingSkills.length === 0 && matchedSkills.length > 0) {
    return "Great match! Your resume covers the required skills.";
  }

  if (missingSkills.length === 0) {
    return "No specific skills were required in the job description.";
  }

  return `Consider highlighting the following skills: ${missingSkills.join(", ")}.`;
};
router.get("/resumes", requireAuth, async (req, res) => {
  const { minScore, skill } = req.query;

  const filters = [];
  const params = [];

  if (minScore !== undefined) {
    const parsedMinScore = Number.parseFloat(minScore);

    if (Number.isNaN(parsedMinScore)) {
      return res.status(400).json({ error: "minScore must be a valid number" });
    }

    filters.push("score IS NOT NULL AND score >= ?");
    params.push(parsedMinScore);
  }

  if (typeof skill === "string" && skill.trim()) {
    filters.push("JSON_CONTAINS(matched_skills, JSON_QUOTE(?), '$')");
    params.push(skill.trim());
  }

  const querySegments = [
    `SELECT ${RESUME_COLUMNS}`,
    "FROM resumes",
    filters.length ? `WHERE ${filters.join(" AND ")}` : "",
    "ORDER BY created_at DESC",
  ].filter(Boolean);

  try {
    const [rows] = await pool.execute(querySegments.join(" "), params);

    const normalizedRows = Array.isArray(rows) ? rows.map(normalizeResumeRow) : [];

    res.json(normalizedRows);
  } catch (err) {
    console.error("Error fetching resumes list", {
      message: err.message,
      stack: err.stack,
    });

    res.status(500).json({ error: "Failed to fetch resumes" });
  }
});

router.get("/analytics", async (req, res) => {
  try {
    const [[analytics]] = await pool.execute(
      `SELECT COUNT(*) AS totalResumes, AVG(score) AS averageScore FROM resumes`
    );

    const [missingSkillRows] = await pool.execute(
      `SELECT jt.skill AS skill, COUNT(*) AS frequency
       FROM resumes
       JOIN JSON_TABLE(
         COALESCE(NULLIF(missing_skills, ''), '[]'),
         '$[*]'
         COLUMNS(skill VARCHAR(255) PATH '$')
       ) AS jt
       WHERE jt.skill IS NOT NULL AND jt.skill <> ''
       GROUP BY jt.skill
       ORDER BY frequency DESC, jt.skill ASC
       LIMIT 5`
    );

    const [[scoreBucketRow]] = await pool.execute(
      `SELECT
         SUM(CASE WHEN normalized_score >= 0 AND normalized_score < 50 THEN 1 ELSE 0 END) AS bucket_0_50,
         SUM(CASE WHEN normalized_score >= 50 AND normalized_score < 70 THEN 1 ELSE 0 END) AS bucket_50_70,
         SUM(CASE WHEN normalized_score >= 70 AND normalized_score < 90 THEN 1 ELSE 0 END) AS bucket_70_90,
         SUM(CASE WHEN normalized_score >= 90 AND normalized_score <= 100 THEN 1 ELSE 0 END) AS bucket_90_100
       FROM (
         SELECT CASE
           WHEN score IS NULL THEN NULL
           WHEN score <= 1 THEN score * 100
           ELSE score
         END AS normalized_score
         FROM resumes
       ) AS normalized_scores`
    );

    const totalResumes = Number(analytics?.totalResumes ?? 0);
    const rawAverage = analytics?.averageScore;
    const averageScore =
      rawAverage === null || rawAverage === undefined ? null : Number(rawAverage);

    const topMissingSkills = Array.isArray(missingSkillRows)
      ? missingSkillRows.map((row) => ({
          skill: row.skill,
          count: Number(row.frequency ?? 0),
        }))
      : [];

    const scoreBuckets = {
      "0-50": Number(scoreBucketRow?.bucket_0_50 ?? 0),
      "50-70": Number(scoreBucketRow?.bucket_50_70 ?? 0),
      "70-90": Number(scoreBucketRow?.bucket_70_90 ?? 0),
      "90-100": Number(scoreBucketRow?.bucket_90_100 ?? 0),
    };

    res.json({
      totalResumes,
      averageScore,
      topMissingSkills,
      scoreBuckets,
    });
  } catch (err) {
    console.error("Error computing analytics", {
      message: err.message,
      stack: err.stack,
    });

    res.status(500).json({ error: "Failed to fetch analytics" });
  }
});

router.get("/resumes/:id", async (req, res) => {
  const resumeId = Number.parseInt(req.params.id, 10);

  if (!Number.isInteger(resumeId) || resumeId <= 0) {
    return res.status(400).json({ error: "Invalid resume id" });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT ${RESUME_COLUMNS}
       FROM resumes
       WHERE id = ?`,
      [resumeId]
    );

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(404).json({ error: "Resume not found" });
    }

    const normalizedResume = normalizeResumeRow(rows[0]);

    res.json(normalizedResume);
  } catch (err) {
    console.error("Error fetching resume by id", {
      resumeId,
      message: err.message,
      stack: err.stack,
    });

    res.status(500).json({ error: "Failed to fetch resume" });
  }
});


router.get("/resume/history", requireAuth, async (req, res) => {
  const userIdRaw = req.user?.id;
  const userId = Number.parseInt(userIdRaw, 10);

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT ${RESUME_COLUMNS}
       FROM resumes
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    const normalizedRows = Array.isArray(rows) ? rows.map(normalizeResumeRow) : [];
    const response = normalizedRows.map((row) => ({
      id: row.id,
      filename: row.filename,
      score: row.score,
      created_at: row.created_at,
      matched_skills: row.matched_skills ?? [],
      missing_skills: row.missing_skills ?? [],
      feedback: row.feedback ?? "",
      suggestions: row.suggestions ?? [],
    }));

    res.json(response);
  } catch (err) {
    console.error("Failed to fetch resume history", {
      userId,
      message: err.message,
      stack: err.stack,
    });

    res.status(500).json({ error: "Failed to fetch resume history" });
  }
});

router.post("/resume/analyze", requireAuth, upload.single("resume"), async (req, res) => {
  try {
    const jdRaw = req.body?.jd;
    const jd = jdRaw !== undefined && jdRaw !== null ? jdRaw.toString().trim() : "";
    const resumeTextRaw = req.body?.resumeText;
    const resumeText =
      resumeTextRaw !== undefined && resumeTextRaw !== null
        ? resumeTextRaw.toString().trim()
        : "";

    if (!jd) {
      return res.status(400).json({ error: "Job description is required." });
    }

    const hasResumeFile = Boolean(req.file);
    if (!hasResumeFile && !resumeText) {
      return res.status(400).json({
        error: "A resume file (PDF or DOCX) or resume text is required.",
      });
    }
    let resumeContent = resumeText;

    if (!resumeContent && hasResumeFile) {
      console.log("Uploaded file info:", req.file);

      try {
        resumeContent = await extractTextFromFile(req.file);
      } catch (extractErr) {
        console.error("Failed to extract text from resume", {
          message: extractErr.message,
          stack: extractErr.stack,
        });
        resumeContent = "";
      }
    }

    if (!resumeContent) {
      return res.status(400).json({ error: "Unable to extract text from the uploaded resume." });
    }

    const requiredSkills = extractKeywords(jd);
    const resumeSkillsSet = new Set(extractKeywords(resumeContent));
    const matchedSkills = requiredSkills.filter((skill) => resumeSkillsSet.has(skill));
    const missingSkills = requiredSkills.filter((skill) => !resumeSkillsSet.has(skill));
    const scoreValue =
      requiredSkills.length > 0
        ? Number(((matchedSkills.length / requiredSkills.length) * 100).toFixed(2))
        : 0;

    const feedback = buildFeedback(matchedSkills, missingSkills);
    const suggestions = buildSuggestions(missingSkills);

    const payload = {
      filename: req.file?.originalname ?? null,
      matchedSkills: JSON.stringify(matchedSkills),
      missingSkills: JSON.stringify(missingSkills),
      score: scoreValue,
      feedback,
      suggestions: JSON.stringify(suggestions),
    };

    try {
      const userId = req.user?.id || req.userId || 1; // fallback for testing
      await pool.execute(
        `INSERT INTO resumes (user_id, filename, matched_skills, missing_skills, score, feedback, suggestions)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          payload.filename,
          payload.matchedSkills,
          payload.missingSkills,
          payload.score,
          payload.feedback,
          payload.suggestions,
        ]
      );
    } catch (dbErr) {
      console.error("Failed to persist resume analysis", {
        message: dbErr.message,
        stack: dbErr.stack,
      });
      return res.status(500).json({ error: "DB insert failed" });
    }

    const analysis = {
      matched_skills: matchedSkills,
      missing_skills: missingSkills,
      score: scoreValue,
      feedback,
      suggestions,
    };

    res.json({
      ...analysis,
      filename: payload.filename,
      message: "Resume analyzed successfully",
    });
  } catch (err) {
    const statusCode = err.response?.status || 500;
    const detailedError = err.response?.data || err.message || "Unknown error from service";

    console.error("Error in /api/resume/analyze", {
      status: statusCode,
      data: err.response?.data,
      message: err.message,
      stack: err.stack,
    });

    res.status(statusCode).json({
      error: "Analysis failed",
      details: detailedError,
    });
  }
});

export default router;

















