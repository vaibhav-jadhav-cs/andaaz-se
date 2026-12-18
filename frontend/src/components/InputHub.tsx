import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Film,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  AlertCircle,
} from 'lucide-react';
import { presignUpload, processRecipe, uploadFileToS3 } from '../api/client';
import type { Recipe, SnapPhotoItem, SnapPhotoRef } from '../types';
import { formatTimestamp } from '../utils/scaling';

type InputTab = 'live' | 'video';

interface InputHubProps {
  onRecipeReady: (
    recipe: Recipe,
    media: { url: string | null; type: 'audio' | 'video' | 'demo' }
  ) => void;
  onLoadSample: () => void;
  defaultBaseWeight?: number;
}

export function InputHub({
  onRecipeReady,
  onLoadSample,
  defaultBaseWeight = 1000,
}: InputHubProps) {
  const [activeTab, setActiveTab] = useState<InputTab>('live');
  const [languageMode, setLanguageMode] = useState<'auto' | 'hi' | 'en'>('auto');
  const [baseWeight, setBaseWeight] = useState<number>(defaultBaseWeight);

  // Live Kitchen Mode state
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [snaps, setSnaps] = useState<SnapPhotoItem[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);

  // Video Upload Mode state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const recordStartMsRef = useRef<number>(0);

  const videoStreamRef = useRef<MediaStream | null>(null);
  const cameraVideoElRef = useRef<HTMLVideoElement | null>(null);
  const filePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSnapTimestampRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) window.clearInterval(timerIntervalRef.current);
      audioStreamRef.current?.getTracks().forEach((t) => t.stop());
      videoStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const currentRecordedSeconds = () => {
    if (!isRecording) return elapsedSec;
    return Math.round(((Date.now() - recordStartMsRef.current) / 1000) * 10) / 10;
  };

  const startRecording = async () => {
    setErrorMessage(null);
    setAudioBlob(null);
    if (audioPreviewUrl) {
      URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(null);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const supportedType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        setAudioPreviewUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
        audioStreamRef.current = null;
      };

      recorder.start(500);
      mediaRecorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      setElapsedSec(0);
      setIsRecording(true);

      timerIntervalRef.current = window.setInterval(() => {
        const secs = (Date.now() - recordStartMsRef.current) / 1000;
        setElapsedSec(secs);
      }, 200);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Microphone access failed: ${err.message}`
          : 'Could not access microphone. Please allow mic permissions.'
      );
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    stopCameraPreview();
  };

  const toggleCameraPreview = async () => {
    if (cameraOpen) {
      stopCameraPreview();
      return;
    }
    setErrorMessage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      videoStreamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (cameraVideoElRef.current) {
          cameraVideoElRef.current.srcObject = stream;
          cameraVideoElRef.current.play().catch(() => {});
        }
      });
    } catch {
      // Fallback to native camera/file picker if webcam unavailable
      pendingSnapTimestampRef.current = currentRecordedSeconds();
      filePhotoInputRef.current?.click();
    }
  };

  const stopCameraPreview = () => {
    videoStreamRef.current?.getTracks().forEach((t) => t.stop());
    videoStreamRef.current = null;
    setCameraOpen(false);
  };

  const handleSnapVisualCue = () => {
    const timestampSec = currentRecordedSeconds();
    if (cameraOpen && cameraVideoElRef.current && cameraVideoElRef.current.videoWidth > 0) {
      const video = cameraVideoElRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) return;
            const id = `snap-${Date.now()}-${snaps.length + 1}`;
            const item: SnapPhotoItem = {
              id,
              blob,
              previewUrl: URL.createObjectURL(blob),
              timestamp_sec: timestampSec,
              filename: `${id}.jpg`,
            };
            setSnaps((prev) => [...prev, item]);
          },
          'image/jpeg',
          0.86
        );
      }
    } else {
      pendingSnapTimestampRef.current = timestampSec;
      filePhotoInputRef.current?.click();
    }
  };

  const handleFilePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = `snap-${Date.now()}-${snaps.length + 1}`;
    const item: SnapPhotoItem = {
      id,
      blob: file,
      previewUrl: URL.createObjectURL(file),
      timestamp_sec: pendingSnapTimestampRef.current,
      filename: file.name || `${id}.jpg`,
    };
    setSnaps((prev) => [...prev, item]);
    e.target.value = '';
  };

  const removeSnap = (id: string) => {
    setSnaps((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((s) => s.id !== id);
    });
  };

  const submitLiveKitchen = async () => {
    if (!audioBlob) return;
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const audioType = audioBlob.type || 'audio/webm';
      const ext = audioType.includes('mp4') ? 'm4a' : audioType.includes('ogg') ? 'ogg' : 'webm';

      setStatusMessage('Requesting secure S3 upload slot for kitchen audio...');
      const audioPresign = await presignUpload({
        filename: `kitchen-session.${ext}`,
        content_type: audioType,
        folder: 'uploads',
      });

      setStatusMessage('Uploading audio recording to S3...');
      await uploadFileToS3(audioPresign.upload_url, audioBlob, audioType);

      const uploadedSnaps: SnapPhotoRef[] = [];
      for (let i = 0; i < snaps.length; i += 1) {
        const snap = snaps[i];
        setStatusMessage(`Uploading visual cue ${i + 1} of ${snaps.length} to S3...`);
        const snapPresign = await presignUpload({
          filename: snap.filename.endsWith('.jpg') ? snap.filename : `snap_${i + 1}.jpg`,
          content_type: 'image/jpeg',
          job_id: audioPresign.job_id,
          folder: 'snaps',
        });
        await uploadFileToS3(snapPresign.upload_url, snap.blob, 'image/jpeg');
        uploadedSnaps.push({
          s3_key: snapPresign.s3_key,
          timestamp_sec: snap.timestamp_sec,
        });
      }

      setStatusMessage(
        'Transcribing speech (Amazon Transcribe) & resolving "andaaz se" gestures...'
      );
      const recipe = await processRecipe({
        job_id: audioPresign.job_id,
        media_s3_key: audioPresign.s3_key,
        is_video: false,
        language_mode: languageMode,
        base_weight_grams: baseWeight,
        snap_photos: uploadedSnaps,
      });

      onRecipeReady(recipe, {
        url: audioPreviewUrl,
        type: 'audio',
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to process live recording. Check backend connection.'
      );
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
  };

  const submitVideoUpload = async () => {
    if (!videoFile) return;
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const contentType = videoFile.type || 'video/mp4';
      setStatusMessage('Requesting S3 presigned URL for cooking video...');
      const presign = await presignUpload({
        filename: videoFile.name,
        content_type: contentType,
        folder: 'uploads',
      });

      setStatusMessage('Uploading video directly to S3...');
      await uploadFileToS3(presign.upload_url, videoFile, contentType);

      setStatusMessage(
        'Running Amazon Transcribe, extracting vague-cue frames & building trilingual recipe...'
      );
      const recipe = await processRecipe({
        job_id: presign.job_id,
        media_s3_key: presign.s3_key,
        is_video: true,
        language_mode: languageMode,
        base_weight_grams: baseWeight,
        snap_photos: [],
      });

      onRecipeReady(recipe, {
        url: videoPreviewUrl,
        type: 'video',
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to process video upload. Check backend connection.'
      );
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      {/* Editorial Hero + Instant Demo Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[#E7DDD0] bg-gradient-to-br from-[#FDFBF7] via-[#FBF5EC] to-[#F4E7D7] p-6 shadow-sm sm:p-8">
        <div className="max-w-xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C85A32]/25 bg-[#C85A32]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#C85A32]">
            <Sparkles className="h-3.5 w-3.5" />
            Heirloom Kitchen Translator
          </span>
          <h1 className="font-editorial text-3xl font-bold leading-tight text-[#2A1D17] sm:text-4xl">
            Turn <em>&ldquo;thoda sa&rdquo;</em> &amp; <em>&ldquo;itna sa&rdquo;</em> into exact,
            repeatable recipes.
          </h1>
          <p className="text-sm leading-relaxed text-[#6B574D] sm:text-base">
            Record Dadi cooking live with quick photo cues, or upload a kitchen video. Andaaz Se
            syncs speech, hand-gesture frames, and sensory cues across English, Hinglish, and हिंदी.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C85A32] px-5 py-3.5 text-sm font-semibold text-[#FDFBF7] shadow-md shadow-[#C85A32]/20 transition hover:bg-[#A84622] active:scale-[0.99]"
          >
            <Sparkles className="h-4 w-4" />
            Load Sample: Dadi&apos;s Gajar ka Halwa
          </button>
          <span className="text-xs font-medium text-[#6B574D]">
            Instant preview — no backend or microphone needed
          </span>
        </div>
      </div>

      {/* Dual Input Mode Card */}
      <div className="overflow-hidden rounded-3xl border border-[#E7DDD0] bg-[#FDFBF7] shadow-sm">
        {/* Mode Tabs */}
        <div className="grid grid-cols-2 border-b border-[#E7DDD0] bg-[#F7F1E8]/70">
          <button
            type="button"
            onClick={() => setActiveTab('live')}
            disabled={isProcessing || isRecording}
            className={`flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-semibold transition ${
              activeTab === 'live'
                ? 'border-b-2 border-[#C85A32] bg-[#FDFBF7] text-[#C85A32]'
                : 'text-[#6B574D] hover:text-[#2A1D17]'
            }`}
          >
            <Mic className="h-4 w-4" />
            Live Kitchen Mode
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('video')}
            disabled={isProcessing || isRecording}
            className={`flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-semibold transition ${
              activeTab === 'video'
                ? 'border-b-2 border-[#C85A32] bg-[#FDFBF7] text-[#C85A32]'
                : 'text-[#6B574D] hover:text-[#2A1D17]'
            }`}
          >
            <Film className="h-4 w-4" />
            Video Upload Mode
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-7">
          {/* Common capture metadata */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EFE6D8] bg-[#F7F1E8]/60 p-3.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B574D]">
                Spoken Language Hint
              </span>
              <select
                value={languageMode}
                onChange={(e) => setLanguageMode(e.target.value as 'auto' | 'hi' | 'en')}
                disabled={isProcessing || isRecording}
                className="rounded-xl border border-[#E2D6C6] bg-[#FDFBF7] px-3 py-2 text-sm font-medium text-[#2A1D17] focus:border-[#C85A32] focus:outline-none"
              >
                <option value="auto">Auto-detect (Hindi + English)</option>
                <option value="hi">Hindi (hi-IN)</option>
                <option value="en">Indian English (en-IN)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B574D]">
                Base Batch Weight (g)
              </span>
              <input
                type="number"
                min={250}
                max={5000}
                step={50}
                value={baseWeight}
                onChange={(e) => setBaseWeight(Math.max(250, Math.min(5000, Number(e.target.value) || 1000)))}
                disabled={isProcessing || isRecording}
                className="rounded-xl border border-[#E2D6C6] bg-[#FDFBF7] px-3 py-2 font-mono text-sm font-medium text-[#2A1D17] focus:border-[#C85A32] focus:outline-none"
              />
            </label>
          </div>

          {activeTab === 'live' ? (
            <div className="space-y-5">
              {/* Live Recorder Console */}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8C8B4] bg-[#F7F1E8]/50 px-4 py-6 text-center">
                <div className="flex items-center gap-3">
                  {isRecording ? (
                    <span className="relative flex h-3.5 w-3.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C85A32] opacity-75" />
                      <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-[#C85A32]" />
                    </span>
                  ) : (
                    <span className="h-3 w-3 rounded-full bg-[#C9B9A6]" />
                  )}
                  <span className="font-mono text-3xl font-semibold tracking-tight text-[#2A1D17]">
                    {formatTimestamp(elapsedSec)}
                  </span>
                </div>

                {/* Animated audio bars when recording */}
                <div className="mt-3 flex h-7 items-center gap-1" aria-hidden="true">
                  {[0.4, 0.85, 0.55, 1, 0.7, 0.9, 0.5, 0.75, 0.45].map((height, idx) => (
                    <span
                      key={idx}
                      className={`w-1 rounded-full transition-all ${
                        isRecording
                          ? 'animate-pulse bg-[#C85A32]'
                          : 'bg-[#D8C8B4]'
                      }`}
                      style={{
                        height: isRecording ? `${Math.round(height * 24)}px` : '6px',
                        animationDelay: `${idx * 90}ms`,
                      }}
                    />
                  ))}
                </div>

                <p className="mt-2 text-xs text-[#6B574D]">
                  {isRecording
                    ? 'Listening live — tap "Snap Visual Cue" whenever hands measure or texture changes.'
                    : audioBlob
                    ? 'Recording captured. Review snapped cues or transcribe now.'
                    : 'Tap Start Recording while your cook narrates the recipe.'}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      disabled={isProcessing}
                      className="inline-flex items-center gap-2 rounded-2xl bg-[#2A1D17] px-5 py-3 text-sm font-semibold text-[#FDFBF7] shadow-sm transition hover:bg-[#3F2D25] disabled:opacity-50"
                    >
                      <Mic className="h-4 w-4 text-[#C85A32]" />
                      {audioBlob ? 'Re-record Kitchen Audio' : 'Start Recording'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="inline-flex items-center gap-2 rounded-2xl bg-[#2A1D17] px-5 py-3 text-sm font-semibold text-[#FDFBF7] shadow-sm transition hover:bg-[#3F2D25]"
                      >
                        <Square className="h-4 w-4 fill-current text-[#C85A32]" />
                        Stop Recording
                      </button>

                      <button
                        type="button"
                        onClick={handleSnapVisualCue}
                        className="inline-flex items-center gap-2 rounded-2xl bg-[#C85A32] px-5 py-3 text-sm font-semibold text-[#FDFBF7] shadow-md shadow-[#C85A32]/25 transition hover:bg-[#A84622]"
                      >
                        <Camera className="h-4 w-4" />
                        Snap Visual Cue ({formatTimestamp(elapsedSec)})
                      </button>
                    </>
                  )}

                  {isRecording && (
                    <button
                      type="button"
                      onClick={toggleCameraPreview}
                      className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E2D6C6] bg-[#FDFBF7] px-3.5 py-3 text-xs font-semibold text-[#2A1D17] hover:border-[#C85A32]"
                    >
                      <Video className="h-4 w-4 text-[#C85A32]" />
                      {cameraOpen ? 'Hide Viewfinder' : 'Live Viewfinder'}
                    </button>
                  )}
                </div>

                {/* Hidden photo input fallback for camera / mobile capture */}
                <input
                  ref={filePhotoInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFilePhotoSelected}
                  className="hidden"
                />
              </div>

              {/* Optional live viewfinder when cameraOpen */}
              {cameraOpen && (
                <div className="overflow-hidden rounded-2xl border border-[#E7DDD0] bg-[#2A1D17]">
                  <video
                    ref={cameraVideoElRef}
                    playsInline
                    muted
                    className="max-h-64 w-full object-cover"
                  />
                  <div className="flex items-center justify-between bg-[#2A1D17] px-4 py-2 text-xs text-[#FDFBF7]">
                    <span>Live viewfinder active — Snap Visual Cue captures exact frame</span>
                    <button
                      type="button"
                      onClick={handleSnapVisualCue}
                      className="rounded-lg bg-[#C85A32] px-3 py-1 font-semibold text-[#FDFBF7]"
                    >
                      Capture Frame
                    </button>
                  </div>
                </div>
              )}

              {/* Snapped Visual Cues Grid */}
              {snaps.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#6B574D]">
                      Snapped Visual Cues ({snaps.length})
                    </span>
                    <span className="text-xs text-[#6B574D]">
                      Timestamped for Gemini Vision
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {snaps.map((snap) => (
                      <div
                        key={snap.id}
                        className="group relative overflow-hidden rounded-xl border border-[#E7DDD0] bg-[#F7F1E8]"
                      >
                        <img
                          src={snap.previewUrl}
                          alt={`Visual cue at ${formatTimestamp(snap.timestamp_sec)}`}
                          className="h-24 w-full object-cover"
                        />
                        <div className="flex items-center justify-between px-2.5 py-1.5 text-xs">
                          <span className="font-mono font-semibold text-[#C85A32]">
                            @{formatTimestamp(snap.timestamp_sec)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeSnap(snap.id)}
                            disabled={isProcessing}
                            className="text-[#6B574D] hover:text-[#C85A32]"
                            aria-label="Remove visual cue"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Audio Preview + Submit */}
              {audioBlob && !isRecording && (
                <div className="space-y-3 rounded-2xl border border-[#4F6D4A]/30 bg-[#4F6D4A]/5 p-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F6D4A]">
                      <CheckCircle2 className="h-4 w-4" />
                      Kitchen Audio Ready ({formatTimestamp(elapsedSec)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        pendingSnapTimestampRef.current = elapsedSec;
                        filePhotoInputRef.current?.click();
                      }}
                      disabled={isProcessing}
                      className="text-xs font-semibold text-[#C85A32] hover:underline"
                    >
                      + Attach Photo Cue
                    </button>
                  </div>

                  {audioPreviewUrl && (
                    <audio controls src={audioPreviewUrl} className="w-full" />
                  )}

                  <button
                    type="button"
                    onClick={submitLiveKitchen}
                    disabled={isProcessing}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C85A32] px-5 py-3.5 text-sm font-semibold text-[#FDFBF7] shadow-sm transition hover:bg-[#A84622] disabled:opacity-60"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Processing Recipe...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        Upload to S3 &amp; Generate Trilingual Recipe
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Video Upload Mode */
            <div className="space-y-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D8C8B4] bg-[#F7F1E8]/50 px-6 py-8 text-center transition hover:border-[#C85A32]">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C85A32]/10 text-[#C85A32]">
                  <Film className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#2A1D17]">
                  {videoFile ? videoFile.name : 'Choose an .mp4 or .webm cooking video'}
                </p>
                <p className="mt-1 text-xs text-[#6B574D]">
                  {videoFile
                    ? `${(videoFile.size / (1024 * 1024)).toFixed(1)} MB • Backend auto-extracts frames at "thoda sa" / "itna sa" cues`
                    : 'Uploaded directly to S3 via presigned URL'}
                </p>
                <input
                  type="file"
                  accept="video/mp4,video/webm,.mp4,.webm"
                  onChange={handleVideoFileChange}
                  disabled={isProcessing}
                  className="hidden"
                />
              </label>

              {videoPreviewUrl && (
                <div className="overflow-hidden rounded-2xl border border-[#E7DDD0] bg-[#2A1D17]">
                  <video
                    controls
                    src={videoPreviewUrl}
                    className="max-h-64 w-full"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={submitVideoUpload}
                disabled={!videoFile || isProcessing}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C85A32] px-5 py-3.5 text-sm font-semibold text-[#FDFBF7] shadow-sm transition hover:bg-[#A84622] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing Video...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Upload Video to S3 &amp; Analyze Recipe
                  </>
                )}
              </button>
            </div>
          )}

          {/* Processing Status / Errors */}
          {statusMessage && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#D99B26]/40 bg-[#D99B26]/10 px-4 py-3 text-xs font-medium text-[#2A1D17]">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#C85A32]" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Backend Processing Issue</p>
                <p className="mt-0.5 text-red-800">{errorMessage}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
