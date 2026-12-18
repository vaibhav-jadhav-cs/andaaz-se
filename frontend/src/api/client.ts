import type { HealthResponse, PresignResponse, ProcessRequest, Recipe } from '../types';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

async function parseJsonOrThrow<T>(res: Response, label: string): Promise<T> {
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(`${label} failed: ${detail}`);
  }
  return res.json() as Promise<T>;
}

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE_URL}/health`);
  return parseJsonOrThrow<HealthResponse>(res, 'Health check');
}

export async function presignUpload(params: {
  filename: string;
  content_type: string;
  job_id?: string;
  folder?: string;
}): Promise<PresignResponse> {
  const res = await fetch(`${API_BASE_URL}/presign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: params.filename,
      content_type: params.content_type,
      job_id: params.job_id ?? null,
      folder: params.folder ?? 'uploads',
    }),
  });
  return parseJsonOrThrow<PresignResponse>(res, 'Presign upload');
}

export async function uploadFileToS3(
  uploadUrl: string,
  file: Blob,
  contentType: string
): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
    },
    body: file,
  });
  if (!res.ok) {
    throw new Error(`S3 upload failed (${res.status} ${res.statusText})`);
  }
}

export async function processRecipe(payload: ProcessRequest): Promise<Recipe> {
  const res = await fetch(`${API_BASE_URL}/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<Recipe>(res, 'Recipe processing');
}

export async function getRecipeById(jobId: string): Promise<Recipe> {
  const res = await fetch(`${API_BASE_URL}/recipe/${encodeURIComponent(jobId)}`);
  return parseJsonOrThrow<Recipe>(res, 'Fetch recipe');
}
