import { Router } from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import axios from "axios";

const router = Router();

// Upload setup
const upload = multer({ dest: "uploads/" });

// 📌 1. Upload Resume + JD
router.post("/analyze", upload.single("resume"), async (req, res) => {
  try {
    const { jd } = req.body;
    const filePath = req.file.path;

    // Read resume text (Phase 2 = raw text only, no parsing yet)
    const resumeText = fs.readFileSync(filePath, "utf-8", (err) => {
      if (err) console.error("File read error:", err);
    });

    // Call NLP service
    const response = await axios.post("http://127.0.0.1:6000/analyze", {
      resume: resumeText,
      jd: jd,
    });

    res.json({
      nlp: response.data,
      message: "Resume analyzed successfully ✅",
    });
  } catch (err) {
    console.error("Error in /resume/analyze:", err.message);
    res.status(500).json({ error: "Analysis failed" });
  }
});

export default router;