import { render, screen, waitFor } from "@testing-library/react";
import ResumeList from "../components/ResumeList.jsx";
import axios from "axios";
import { vi } from "vitest";

vi.mock("axios", () => ({
  default: {
    get: vi.fn(),
  },
}));

describe("ResumeList", () => {
  beforeEach(() => {
    axios.get.mockReset();
  });

  test("renders loading state and then table rows", async () => {
    axios.get.mockResolvedValueOnce({
      data: [
        {
          id: 1,
          filename: "resume.pdf",
          score: 0.82,
          matched_skills: ["javascript", "react"],
          missing_skills: ["typescript"],
        },
      ],
    });

    render(<ResumeList />);

    expect(screen.getByText(/loading resumes/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/uploaded resumes/i)).toBeInTheDocument();
    });

    expect(screen.getByText("resume.pdf")).toBeInTheDocument();
    expect(screen.getByText("82%" )).toBeInTheDocument();
    expect(screen.getByText("javascript")).toBeInTheDocument();
    expect(screen.getByText("typescript")).toBeInTheDocument();
  });

  test("renders empty state when no resumes", async () => {
    axios.get.mockResolvedValueOnce({ data: [] });

    render(<ResumeList />);

    await waitFor(() => {
      expect(screen.getByText(/no resumes yet/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/upload a resume/i)).toBeInTheDocument();
  });
});
