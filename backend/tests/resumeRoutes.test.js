import express from "express";
import request from "supertest";
import { jest } from "@jest/globals";

const mockExecute = jest.fn();
const mockAxiosPost = jest.fn();

jest.unstable_mockModule("../src/db.js", () => ({
  __esModule: true,
  default: {
    execute: mockExecute,
  },
  getConnection: jest.fn(),
}));

jest.unstable_mockModule("../src/middleware/auth.js", () => ({
  __esModule: true,
  default: jest.fn((req, res, next) => next()),
}));

jest.unstable_mockModule("axios", () => ({
  __esModule: true,
  default: {
    post: mockAxiosPost,
  },
}));

jest.unstable_mockModule("multer", () => {
  const multerMock = () => ({
    single: () => (req, res, next) => {
      if (req.headers["x-test-attach-file"] === "true") {
        req.file = {
          originalname: "resume.pdf",
          mimetype: "application/pdf",
          buffer: Buffer.from("mock pdf"),
        };
      }
      next();
    },
  });

  multerMock.memoryStorage = jest.fn(() => ({}));

  return {
    __esModule: true,
    default: multerMock,
  };
});

let resumeRoutes;
let app;

beforeAll(async () => {
  ({ default: resumeRoutes } = await import("../src/resumeRoutes.js"));

  app = express();
  app.use(express.json());
  app.use("/api", resumeRoutes);
});

beforeEach(() => {
  mockExecute.mockReset();
  mockAxiosPost.mockReset();
});

describe("resumeRoutes", () => {
  test("GET /api/resumes returns normalized rows", async () => {
    mockExecute.mockResolvedValueOnce([
      [
        {
          id: 1,
          filename: "test.pdf",
          matched_skills: JSON.stringify(["javascript"]),
          missing_skills: JSON.stringify([]),
          suggestions: JSON.stringify([]),
          score: "85.5",
          feedback: "Great",
          created_at: "2024-01-01T00:00:00.000Z",
        },
      ],
    ]);

    const response = await request(app)
      .get("/api/resumes")
      .set("Authorization", "Bearer fake");

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(response.body[0]).toMatchObject({
      id: 1,
      filename: "test.pdf",
      matched_skills: ["javascript"],
      missing_skills: [],
    });
    expect(response.body[0].score).toBeCloseTo(85.5);
  });

  test("POST /api/resume/analyze stores and returns NLP result", async () => {
    mockAxiosPost.mockResolvedValueOnce({
      data: {
        matched_skills: ["javascript"],
        missing_skills: [],
        score: 90,
        feedback: "Solid",
        suggestions: ["typescript"],
      },
    });

    mockExecute.mockResolvedValueOnce([{ insertId: 123 }]);

    const response = await request(app)
      .post("/api/resume/analyze")
      .set("Authorization", "Bearer fake")
      .set("X-Test-Attach-File", "true")
      .send({
        jd: "Looking for a JavaScript developer",
        resumeText: "I have strong JavaScript skills",
      });

    expect(response.status).toBe(200);
    expect(mockAxiosPost).toHaveBeenCalledWith(expect.any(String), {
      resume: "I have strong JavaScript skills",
      jd: "Looking for a JavaScript developer",
    });
    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(response.body).toMatchObject({
      filename: "resume.pdf",
      message: "Resume forwarded to NLP service",
    });
    expect(response.body.nlp).toMatchObject({
      matched_skills: ["javascript"],
      score: 90,
    });
  });

  test("POST /api/resume/analyze missing data returns 400", async () => {
    const response = await request(app)
      .post("/api/resume/analyze")
      .set("Authorization", "Bearer fake")
      .send({
        jd: "",
        resumeText: "",
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Missing resume or job description");
    expect(mockAxiosPost).not.toHaveBeenCalled();
    expect(mockExecute).not.toHaveBeenCalled();
  });
});
