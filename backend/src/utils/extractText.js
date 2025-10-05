import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse"); // ✅ CommonJS import fix
import mammoth from "mammoth";

export async function extractTextFromFile(file) {
  try {
    if (!file) throw new Error("No file provided");

    const mime = file.mimetype || "";
    const name = (file.originalname || "").toLowerCase();

    const isPDF = mime.includes("pdf") || name.endsWith(".pdf");
    const isDOCX = mime.includes("word") || name.endsWith(".docx");

    if (isPDF) {
      // ✅ pdf-parse expects buffer
      const { text } = await pdfParse(file.buffer);
      return text || "";
    } else if (isDOCX) {
      // ✅ mammoth handles .docx files
      const { value } = await mammoth.extractRawText({ buffer: file.buffer });
      return value || "";
    } else {
      throw new Error(`Unsupported file type: ${mime} | ${name}`);
    }
  } catch (err) {
    console.error("Error extracting text:", err);
    throw new Error("Failed to extract text: " + err.message);
  }
}