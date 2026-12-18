import os
import json
import time
import boto3
import requests
from dotenv import load_dotenv

load_dotenv()

AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-2")
S3_BUCKET = os.getenv("S3_BUCKET_NAME")

s3 = boto3.client("s3", region_name=AWS_REGION)
transcribe = boto3.client("transcribe", region_name=AWS_REGION)


def create_presigned_upload_url(object_key: str, content_type: str, expires_in: int = 900) -> str:
    return s3.generate_presigned_url(
        "put_object",
        Params={"Bucket": S3_BUCKET, "Key": object_key, "ContentType": content_type},
        ExpiresIn=expires_in,
    )


def create_presigned_read_url(object_key: str, expires_in: int = 3600) -> str:
    return s3.generate_presigned_url(
        "get_object",
        Params={"Bucket": S3_BUCKET, "Key": object_key},
        ExpiresIn=expires_in,
    )


def upload_file_to_s3(local_path: str, object_key: str, content_type: str = "application/octet-stream") -> str:
    s3.upload_file(local_path, S3_BUCKET, object_key, ExtraArgs={"ContentType": content_type})
    return f"s3://{S3_BUCKET}/{object_key}"


def download_file_from_s3(object_key: str, local_path: str) -> str:
    s3.download_file(S3_BUCKET, object_key, local_path)
    return local_path


def save_json_to_s3(data: dict, object_key: str) -> str:
    s3.put_object(
        Bucket=S3_BUCKET,
        Key=object_key,
        Body=json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8"),
        ContentType="application/json",
    )
    return object_key


def read_json_from_s3(object_key: str) -> dict:
    resp = s3.get_object(Bucket=S3_BUCKET, Key=object_key)
    return json.loads(resp["Body"].read().decode("utf-8"))


def run_transcribe_job(job_id: str, s3_key: str, language_mode: str = "auto") -> dict:
    """Starts an Amazon Transcribe job and returns parsed segments with timestamps."""
    job_name = f"andaaz-se-{job_id}-{int(time.time())}"
    media_uri = f"s3://{S3_BUCKET}/{s3_key}"

    params = {
        "TranscriptionJobName": job_name,
        "Media": {"MediaFileUri": media_uri},
    }
    if language_mode == "hi":
        params["LanguageCode"] = "hi-IN"
    elif language_mode == "en":
        params["LanguageCode"] = "en-IN"
    else:
        params["IdentifyMultipleLanguages"] = True
        params["LanguageOptions"] = ["hi-IN", "en-IN"]

    transcribe.start_transcription_job(**params)

    # Poll until complete
    while True:
        status = transcribe.get_transcription_job(TranscriptionJobName=job_name)
        job_status = status["TranscriptionJob"]["TranscriptionJobStatus"]
        if job_status in ("COMPLETED", "FAILED"):
            break
        time.sleep(3)

    if job_status == "FAILED":
        reason = status["TranscriptionJob"].get("FailureReason", "Unknown error")
        raise RuntimeError(f"Amazon Transcribe failed: {reason}")

    transcript_url = status["TranscriptionJob"]["Transcript"]["TranscriptFileUri"]
    raw = requests.get(transcript_url, timeout=30).json()

    full_text = raw["results"]["transcripts"][0]["transcript"] if raw["results"]["transcripts"] else ""
    items = raw["results"].get("items", [])

    # Group words into ~6-second segments for clean timestamp alignment
    segments = []
    current_words = []
    seg_start = None
    seg_end = None

    for item in items:
        if item["type"] == "pronunciation":
            start = float(item["start_time"])
            end = float(item["end_time"])
            if seg_start is None:
                seg_start = start
            seg_end = end
            current_words.append(item["alternatives"][0]["content"])
            if seg_end - seg_start >= 6.0:
                segments.append({
                    "start_sec": round(seg_start, 1),
                    "end_sec": round(seg_end, 1),
                    "text": " ".join(current_words),
                })
                current_words = []
                seg_start = None
        elif item["type"] == "punctuation" and current_words:
            current_words[-1] += item["alternatives"][0]["content"]

    if current_words and seg_start is not None:
        segments.append({
            "start_sec": round(seg_start, 1),
            "end_sec": round(seg_end, 1),
            "text": " ".join(current_words),
        })

    return {"job_name": job_name, "full_text": full_text, "segments": segments}