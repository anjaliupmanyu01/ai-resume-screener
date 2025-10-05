import { Router } from "express";

const router = Router();

router.get("/", (req, res) => {
  res.json({
    ok: true,
    uptime: process.uptime(),
    message: "healthy",
    timestamp: new Date().toISOString(),
  });
});

export default router;