import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import authRoutes from "./authRoutes.js";
import resumeRoutes from "./resumeRoutes.js"; // Resume routes import

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const HOST = "0.0.0.0";

app.use(cors());
app.use(express.json());

app.use("/api", authRoutes);
app.use("/api", resumeRoutes);

app.get("/", (req, res) => {
  res.json({ status: "ok", message: "AI Resume Screener Backend is running" });
});

app.listen(PORT, HOST, () => {
  console.log(`Backend running on http://${HOST}:${PORT}`);
});
