"use client";
import { createClient } from "@/lib/supabase/client";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_BYTES = 10 * 1024 * 1024;

/** Uploads a signed-form scan straight to private storage (RLS: assigned coach only). */
export async function uploadClientFile(clientId: string, folder: "consent" | "screening", file: File): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Use a photo (JPG, PNG, WebP) or a PDF.");
  if (file.size > MAX_BYTES) throw new Error("The file is larger than 10 MB.");
  const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
  const path = `${clientId}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from("client-files").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("The file could not be uploaded. Please try again.");
  return path;
}
