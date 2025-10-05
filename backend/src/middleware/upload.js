import multer from "multer";

const storage = multer.memoryStorage();
const allowed = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
]);

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    if (allowed.has(file.mimetype)) return cb(null, true);
    cb(new Error("Only PDF or DOCX files are allowed"));
  },
});

export default upload;

