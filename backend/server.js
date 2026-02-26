import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import multer from "multer";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// "Cloud" storage folder (simulim)
const CLOUD_DIR = path.join(process.cwd(), "cloud-storage");
fs.mkdirSync(CLOUD_DIR, { recursive: true });

// Multer memory storage (na vjen file si buffer)
const upload = multer({ storage: multer.memoryStorage() });

// Helpers
function safeRel(p) {
  // normalizo dhe mos lejo path traversal
  const norm = p.replaceAll("\\", "/");
  const cleaned = norm.replace(/^(\.\.\/)+/g, "").replace(/^\/+/, "");
  return cleaned;
}

function walk(dir, base = "") {
  const out = [];
  const items = fs.readdirSync(dir, { withFileTypes: true });
  for (const it of items) {
    const abs = path.join(dir, it.name);
    const rel = safeRel(path.join(base, it.name));
    if (it.isDirectory()) out.push(...walk(abs, rel));
    else out.push(rel);
  }
  return out;
}

app.get("/api/health", (req, res) => res.json({ ok: true }));

// LIST + SEARCH
// /api/files?q=pdf  -> kthen files që e përmbajnë "pdf"
app.get("/api/files", (req, res) => {
  const q = (req.query.q || "").toString().toLowerCase().trim();
  const files = walk(CLOUD_DIR);

  const filtered = q
    ? files.filter((f) => f.toLowerCase().includes(q))
    : files;

  const withMeta = filtered.map((key) => {
    const abs = path.join(CLOUD_DIR, key);
    const stat = fs.statSync(abs);
    return {
      key,
      size: stat.size,
      last_modified: stat.mtime.toISOString(),
    };
  });

  // sort newest first
  withMeta.sort((a, b) => (b.last_modified || "").localeCompare(a.last_modified || ""));
  res.json({ files: withMeta });
});

// UPLOAD (files / folders)
// Frontend do dërgojë shumë files me name="files"
// Për folder, browser dërgon webkitRelativePath → e ruajmë strukturën
app.post("/api/upload", upload.array("files", 200), (req, res) => {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ error: "No files uploaded" });

  let saved = 0;

  for (const f of files) {
    // webkitRelativePath vjen nga frontend
    const rel = safeRel(req.body[`rel_${f.originalname}_${f.size}`] || f.originalname);

    const destAbs = path.join(CLOUD_DIR, rel);
    fs.mkdirSync(path.dirname(destAbs), { recursive: true });
    fs.writeFileSync(destAbs, f.buffer);
    saved++;
  }

  res.json({ message: "upload_completed", saved });
});

// DOWNLOAD
app.get("/api/download", (req, res) => {
  const key = safeRel((req.query.key || "").toString());
  if (!key) return res.status(400).send("key required");

  const abs = path.join(CLOUD_DIR, key);
  if (!fs.existsSync(abs)) return res.status(404).send("not found");

  res.download(abs, path.basename(abs));
});

app.listen(PORT, () => console.log(`Backend running on http://127.0.0.1:${PORT}`));