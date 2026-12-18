import os
import uuid
import tempfile
from typing import List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from aws_services import (
    create_presigned_upload_url,
    create_presigned_read_url,
    download_file_from_s3,
    upload_file_to_s3,
    save_json_to_s3,
    read_json_from_s3,
    run_transcribe_job,
    S3_BUCKET,
    AWS_REGION,
)
from frame_extractor import extract_frame_at_timestamp
from agent import analyze_visual_cue_with_gemini, build_trilingual_recipe, LLM_PROVIDER

app = FastAPI(title="Andaaz Se API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PresignRequest(BaseModel):
    filename: str
    content_type: str
    job_id: Optional[str] = None
    folder: str = "uploads"


class SnapPhotoRef(BaseModel):
    s3_key: str
    timestamp_sec: float


class ProcessRequest(BaseModel):
    job_id: str
    media_s3_key: str
    is_video: bool = False
    language_mode: str = "auto"
    base_weight_grams: int = 1000
    snap_photos: List[SnapPhotoRef] = []


@app.get("/health")
def health():
    return {
        "status": "ok",
        "aws_region": AWS_REGION,
        "s3_bucket": S3_BUCKET,
        "llm_provider": LLM_PROVIDER,
    }


@app.post("/presign")
def presign_upload(req: PresignRequest):
    job_id = req.job_id or uuid.uuid4().hex[:10]
    object_key = f"{req.folder}/{job_id}/{req.filename}"
    upload_url = create_presigned_upload_url(object_key, req.content_type)
    return {"job_id": job_id, "s3_key": object_key, "upload_url": upload_url}


@app.post("/process")
def process_recipe(req: ProcessRequest):
    try:
        # 1. Amazon Transcribe (Hindi / Hinglish / English + word timestamps)
        tr = run_transcribe_job(req.job_id, req.media_s3_key, req.language_mode)
        segments = tr["segments"]

        # 2. Analyze Live Snap Photos OR Auto-Extract Video Frames at vague cues
        visual_notes = []
        with tempfile.TemporaryDirectory() as tmpdir:
            if req.snap_photos:
                for idx, snap in enumerate(req.snap_photos):
                    local_img = os.path.join(tmpdir, f"snap_{idx}.jpg")
                    download_file_from_s3(snap.s3_key, local_img)
                    nearby_text = " ".join(
                        s["text"] for s in segments if abs(s["start_sec"] - snap.timestamp_sec) <= 5
                    ) or "visual cooking cue"
                    analysis = analyze_visual_cue_with_gemini(local_img, nearby_text)
                    visual_notes.append({
                        "timestamp_sec": snap.timestamp_sec,
                        "spoken_phrase": nearby_text,
                        "image_url": create_presigned_read_url(snap.s3_key),
                        **analysis,
                    })

            elif req.is_video:
                video_path = os.path.join(tmpdir, "input_video.mp4")
                download_file_from_s3(req.media_s3_key, video_path)
                vague_words = ["thoda", "itna", "mutthi", "chutki", "aise", "yeh dekho"]
                for idx, seg in enumerate(segments):
                    if any(w in seg["text"].lower() for w in vague_words):
                        frame_path = os.path.join(tmpdir, f"frame_{idx}.jpg")
                        extract_frame_at_timestamp(video_path, seg["start_sec"], frame_path)
                        frame_key = f"frames/{req.job_id}/frame_{idx}.jpg"
                        upload_file_to_s3(frame_path, frame_key, "image/jpeg")
                        analysis = analyze_visual_cue_with_gemini(frame_path, seg["text"])
                        visual_notes.append({
                            "timestamp_sec": seg["start_sec"],
                            "spoken_phrase": seg["text"],
                            "image_url": create_presigned_read_url(frame_key),
                            **analysis,
                        })

        # 3. Strands Agents -> Trilingual Recipe JSON
        recipe = build_trilingual_recipe(
            recipe_id=req.job_id,
            transcript_segments=segments,
            visual_notes=visual_notes,
            base_weight_grams=req.base_weight_grams,
        )
        recipe["aws_proof"] = {
            "s3_bucket": S3_BUCKET,
            "media_s3_key": req.media_s3_key,
            "transcribe_job_name": tr["job_name"],
            "llm_provider": LLM_PROVIDER,
            "visual_frames_analyzed": len(visual_notes),
        }

        # 4. Save final JSON to S3
        recipe_key = f"recipes/{req.job_id}/recipe.json"
        save_json_to_s3(recipe, recipe_key)
        recipe["aws_proof"]["recipe_s3_key"] = recipe_key
        return recipe

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/recipe/{job_id}")
def get_recipe(job_id: str):
    try:
        return read_json_from_s3(f"recipes/{job_id}/recipe.json")
    except Exception:
        raise HTTPException(status_code=404, detail="Recipe not found in S3")