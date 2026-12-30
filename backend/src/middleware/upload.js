import multer from "multer";
import { badRequest } from "../lib/errors.js";
import { DOCUMENT_MIME_TYPES, IMAGE_MIME_TYPES } from "../lib/validation.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (IMAGE_MIME_TYPES.has(file.mimetype) || DOCUMENT_MIME_TYPES.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(badRequest("Only JPG, PNG, WebP, or PDF files up to 2 MB are supported"));
  }
});

export const uploadSingle = (field) => upload.single(field);

export function uploadErrorHandler(error, _req, _res, next) {
  if (error instanceof multer.MulterError) {
    next(badRequest(error.code === "LIMIT_FILE_SIZE" ? "Uploaded file must be 2 MB or smaller" : "Invalid upload"));
    return;
  }
  next(error);
}
