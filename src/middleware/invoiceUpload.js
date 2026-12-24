const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { randomUUID } = require('crypto');

const EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.png', '.jpg', '.jpeg', '.xml'];

/** Accepts one invoice file and saves it in the folder that getDir returns. */
function invoiceUpload({ getDir, maxBytes }) {
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        const dir = getDir(req);
        fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir));
      },
      filename: (req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: maxBytes, files: 1 },
    fileFilter: (req, file, cb) => {
      if (EXTENSIONS.includes(path.extname(file.originalname).toLowerCase())) return cb(null, true);
      cb(Object.assign(new Error('Please use a PDF, Word (.docx), Excel (.xlsx), PNG, JPG or XML file'), { statusCode: 400 }));
    },
  }).single('file');
}

module.exports = invoiceUpload;
