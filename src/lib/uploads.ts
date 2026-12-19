import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";

/**
 * Document storage for admission uploads.
 * - Production/Vercel: private Vercel Blob objects when
 *   BLOB_READ_WRITE_TOKEN is set (store the returned blob URL in fileUrl).
 * - Local development: files land OUTSIDE the web root in ./uploads
 *   (gitignored) under random names; fileUrl stores the relative path so
 *   a future authorized staff route can stream them.
 * Sensitive documents are never written to a public directory.
 */
export interface StoredApplicationFile {
  fileName: string;
  fileUrl: string;
  mimeType: string;
  sizeBytes: number;
}

const MIME_TO_EXTENSION: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

function sanitizeFileName(originalName: string): string {
  const base = originalName.split(/[\\/]/).pop() ?? "document";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
  return cleaned || "document";
}

/**
 * Verify file magic bytes match the declared MIME type — the client-provided
 * type alone is spoofable. PDFs start with %PDF-, JPEGs with FF D8 FF,
 * PNGs with the 8-byte signature.
 */
export async function hasValidDocumentSignature(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const startsWith = (bytes: number[]) => bytes.every((b, i) => head[i] === b);

  switch (file.type) {
    case "application/pdf":
      return startsWith([0x25, 0x50, 0x44, 0x46]); // %PDF
    case "image/jpeg":
      return startsWith([0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    default:
      return false;
  }
}

export async function saveApplicationDocuments(
  applicationId: string,
  files: File[],
): Promise<StoredApplicationFile[]> {
  const useBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
  const stored: StoredApplicationFile[] = [];

  for (const file of files) {
    const extension = MIME_TO_EXTENSION[file.type] ?? ".bin";
    const storedName = `${randomUUID()}${extension}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    let fileUrl: string;
    if (useBlob) {
      const blob = await put(`applications/${applicationId}/${storedName}`, bytes, {
        access: "private",
        addRandomSuffix: false,
        contentType: file.type,
      });
      fileUrl = blob.url;
    } else {
      const dir = path.join(process.cwd(), "uploads", "applications", applicationId);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, storedName), bytes);
      fileUrl = `uploads/applications/${applicationId}/${storedName}`;
    }

    stored.push({
      fileName: sanitizeFileName(file.name),
      fileUrl,
      mimeType: file.type,
      sizeBytes: file.size,
    });
  }
  return stored;
}
