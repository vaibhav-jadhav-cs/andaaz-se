import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, Video } from 'lucide-react';
import { formatTimestamp } from '../utils/scaling';

interface MediaPlayerBarProps {
  mediaUrl: string | null;
  mediaType: 'audio' | 'video' | 'demo';
  seekRequest: { timestampSec: number; nonce: number } | null;
  maxDemoDurationSec: number;
}

export function MediaPlayerBar({
  mediaUrl,
  mediaType,
  seekRequest,
  maxDemoDurationSec,
}: MediaPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(maxDemoDurationSec || 140);
  const [isPlaying, setIsPlaying] = useState(false);

  // Sync duration when demo recipe changes
  useEffect(() => {
    if (mediaType === 'demo') {
      setDuration(Math.max(maxDemoDurationSec, 140));
    }
  }, [mediaType, maxDemoDurationSec]);

  // Handle clickable timestamp seeks
  useEffect(() => {
    if (!seekRequest) return;
    const t = Math.max(0, seekRequest.timestampSec);

    if (mediaType === 'video' && videoRef.current) {
      videoRef.current.currentTime = t;
      videoRef.current.play().catch(() => {});
      setCurrentTime(t);
      setIsPlaying(true);
    } else if (mediaType === 'audio' && audioRef.current) {
      audioRef.current.currentTime = t;
      audioRef.current.play().catch(() => {});
      setCurrentTime(t);
      setIsPlaying(true);
    } else {
      // Demo timeline scrubber
      setCurrentTime(t);
      setIsPlaying(true);
    }
  }, [seekRequest, mediaType]);

  // Virtual playback timer for demo mode (when no real media file is attached)
  useEffect(() => {
    if (mediaType !== 'demo' || !isPlaying) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 1 >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [mediaType, isPlaying, duration]);

  const togglePlay = () => {
    const el = mediaType === 'video' ? videoRef.current : audioRef.current;
    if (mediaType !== 'demo' && el) {
      if (el.paused) {
        el.play().catch(() => {});
        setIsPlaying(true);
      } else {
        el.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleScrub = (val: number) => {
    setCurrentTime(val);
    const el = mediaType === 'video' ? videoRef.current : audioRef.current;
    if (el) el.currentTime = val;
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E7DDD0] bg-[#FDFBF7] shadow-sm">
      {mediaType === 'video' && mediaUrl && (
        <div className="bg-[#2A1D17]">
          <video
            ref={videoRef}
            src={mediaUrl}
            controls
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 120)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            className="max-h-72 w-full"
          />
        </div>
      )}

      {mediaType === 'audio' && mediaUrl && (
        <audio
          ref={audioRef}
          src={mediaUrl}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 120)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="hidden"
        />
      )}

      <div className="flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={togglePlay}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C85A32] text-[#FDFBF7] shadow-sm transition hover:bg-[#A84622]"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#2A1D17]">
              {mediaType === 'video' ? (
                <Video className="h-3.5 w-3.5 text-[#C85A32]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#C85A32]" />
              )}
              {mediaType === 'demo'
                ? 'Sample Kitchen Audio Timeline'
                : mediaType === 'video'
                ? 'Cooking Video Player'
                : 'Live Kitchen Audio'}
            </span>
            <span className="font-mono text-[#6B574D]">
              {formatTimestamp(currentTime)} / {formatTimestamp(duration)}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={0.5}
            value={Math.min(currentTime, duration)}
            onChange={(e) => handleScrub(Number(e.target.value))}
            className="kitchen-slider w-full"
            aria-label="Seek media timeline"
          />
        </div>
      </div>
    </div>
  );
}
