import OpenAI from "openai";
import { Router } from "express";
import multer from "multer";
import fs from "fs/promises";
import { extractTextFromFile } from "../utils/extractText.js";

const router = Router();

const upload = multer({ dest: "uploads/" });

const buildSuggestions = (missingSkills) =>
  missingSkills.map((skill) => `Add or emphasize experience with ${skill}.`);

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const openaiClient = OPENAI_API_KEY ? new OpenAI({ apiKey: OPENAI_API_KEY }) : null;

const KEYWORD_STOP_WORDS = ["the", "and", "with", "for", "a", "an", "of", "to", "in"];

const runKeywordAnalysis = (resumeText, jobDescription) => {
  const resumeWords = resumeText.toLowerCase().split(/[\s,.;:()]+/);
  const jobWords = jobDescription.toLowerCase().split(/[\s,.;:()]+/);

  const filteredResume = resumeWords.filter((word) => word && !KEYWORD_STOP_WORDS.includes(word));
  const filteredJob = jobWords.filter((word) => word && !KEYWORD_STOP_WORDS.includes(word));

  const matchedSkills = filteredJob.filter((word) => filteredResume.includes(word));
  const uniqueMatched = [...new Set(matchedSkills)];
  const missingSkills = filteredJob.filter((word) => !filteredResume.includes(word));

  const score = filteredJob.length > 0 ? Math.round((uniqueMatched.length / filteredJob.length) * 100) : 0;
  const feedback = `Match Score: ${score}%. Missing skills: ${missingSkills.join(", ") || "None"}`;

  return {
    score,
    matched_skills: uniqueMatched,
    missing_skills: missingSkills,
    feedback,
    suggestions: buildSuggestions(missingSkills),
  };
};

router.post("/resume/analyze", upload.single("resume"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Resume file (PDF or DOCX) is required." });
  }

  const jobDescriptionRaw = req.body?.jd;
  const jobDescription =
    jobDescriptionRaw !== undefined && jobDescriptionRaw !== null
      ? jobDescriptionRaw.toString().trim()
      : "";

  if (!jobDescription) {
    await fs.unlink(req.file.path).catch(() => {});
    return res.status(400).json({ error: "Job description is required." });
  }

  const filePath = req.file.path;
  let resumeText = "";

  try {
    resumeText = await extractTextFromFile(filePath);
  } catch (err) {
    console.error("Failed to extract resume text", { filePath, message: err.message });
  } finally {
    await fs.unlink(filePath).catch(() => {});
  }

  console.log("Extracted resume text:", resumeText.slice(0, 500));

  if (!resumeText) {
    return res.status(400).json({ error: "Unable to extract text from the uploaded resume." });
  }

  const keywordAnalysis = runKeywordAnalysis(resumeText, jobDescription);

  if (!openaiClient) {
    return res.json(keywordAnalysis);
  }

  try {
    const prompt = `Compare the following resume and job description.\nReturn a JSON with fields: score (0-100), matched_skills, missing_skills, and feedback.\nResume: ${resumeText.slice(0, 6000)}\nJob Description: ${jobDescription.slice(0, 4000)}`;

    const gptResponse = await openaiClient.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0,
      messages: [
        { role: "system", content: "You are an expert resume analyst." },
        { role: "user", content: prompt },
      ],
    });

    const messageContent = gptResponse.choices?.[0]?.message?.content?.trim();

    if (messageContent) {
      const jsonStart = messageContent.indexOf("{");
      const jsonEnd = messageContent.lastIndexOf("}");

      if (jsonStart !== -1 && jsonEnd !== -1) {
        const jsonPayload = messageContent.slice(jsonStart, jsonEnd + 1);

        try {
          const parsed = JSON.parse(jsonPayload);
          const score = Number.isFinite(Number(parsed.score))
            ? Math.round(Number(parsed.score))
            : keywordAnalysis.score;
          const matched_skills = Array.isArray(parsed.matched_skills)
            ? parsed.matched_skills.map((skill) => String(skill).trim()).filter(Boolean)
            : keywordAnalysis.matched_skills;
          const missing_skills = Array.isArray(parsed.missing_skills)
            ? parsed.missing_skills.map((skill) => String(skill).trim()).filter(Boolean)
            : keywordAnalysis.missing_skills;
          const feedback =
            typeof parsed.feedback === "string" && parsed.feedback.trim()
              ? parsed.feedback.trim()
              : keywordAnalysis.feedback;

          return res.json({
            score,
            matched_skills,
            missing_skills,
            feedback,
            suggestions: buildSuggestions(missing_skills),
          });
        } catch (parseErr) {
          console.error("Failed to parse GPT analysis", { message: parseErr.message });
        }
      }
    }
  } catch (gptErr) {
    console.error("GPT analysis failed", { message: gptErr.message });
  }

  return res.json(keywordAnalysis);
});

export default router;
