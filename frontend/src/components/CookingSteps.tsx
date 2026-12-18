import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Eye,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import type { LanguageCode, RecipeStep } from '../types';
import { formatCountdown, formatTimestamp, resolveText } from '../utils/scaling';

interface CookingStepsProps {
  steps: RecipeStep[];
  language: LanguageCode;
  onSeekTimestamp: (sec: number) => void;
}

interface StepTimerProps {
  durationMinutes: number;
  stepTitle: string;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Audio playback optional
  }
}

function InlineStepTimer({ durationMinutes }: StepTimerProps) {
  const totalSeconds = Math.max(1, Math.round(durationMinutes * 60));
  const [remaining, setRemaining] = useState(totalSeconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    setRemaining(totalSeconds);
    setRunning(false);
  }, [totalSeconds]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playGentleChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const progressPct = Math.round(((totalSeconds - remaining) / totalSeconds) * 100);
  const isFinished = remaining === 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7DDD0] bg-[#F7F1E8]/70 px-3.5 py-2.5">
      <div className="flex items-center gap-2.5">
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
            isFinished
              ? 'bg-[#4F6D4A] text-[#FDFBF7]'
              : running
              ? 'bg-[#C85A32] text-[#FDFBF7]'
              : 'bg-[#E7DDD0] text-[#2A1D17]'
          }`}
        >
          <Timer className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-[#2A1D17]">
              {formatCountdown(remaining)}
            </span>
            <span className="text-[11px] font-medium text-[#6B574D]">
              / {durationMinutes} min
            </span>
          </div>
          <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-[#E2D6C6]">
            <div
              className={`h-full transition-all duration-300 ${
                isFinished ? 'bg-[#4F6D4A]' : 'bg-[#C85A32]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {!isFinished && (
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#2A1D17] px-3 py-1.5 text-xs font-semibold text-[#FDFBF7] transition hover:bg-[#3E2C23]"
          >
            {running ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Start
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setRemaining(totalSeconds);
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-[#DECDB6] bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-semibold text-[#6B574D] hover:text-[#2A1D17]"
          aria-label="Reset step timer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {isFinished ? 'Reset' : ''}
        </button>
      </div>
    </div>
  );
}

function heatBadgeStyle(heat: string): string {
  const h = heat.toLowerCase();
  if (h === 'high') return 'bg-[#C85A32]/15 text-[#A84622] border-[#C85A32]/30';
  if (h === 'medium') return 'bg-[#D99B26]/15 text-[#8A5D0B] border-[#D99B26]/30';
  return 'bg-[#4F6D4A]/15 text-[#3B5537] border-[#4F6D4A]/30';
}

export function CookingSteps({ steps, language, onSeekTimestamp }: CookingStepsProps) {
  const [completed, setCompleted] = useState<Record<number, boolean>>({});

  const toggleStep = (stepNumber: number) => {
    setCompleted((prev) => ({ ...prev, [stepNumber]: !prev[stepNumber] }));
  };

  const completedCount = steps.filter((s) => completed[s.step_number]).length;
  const pct = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#C85A32]">
            Interactive Cooking Card
          </span>
          <h2 className="font-editorial text-2xl font-bold text-[#2A1D17]">
            Step-by-Step Method
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-[#6B574D]">
            {completedCount}/{steps.length} done
          </span>
          <div className="h-2 w-24 overflow-hidden rounded-full bg-[#E7DDD0]">
            <div
              className="h-full bg-[#4F6D4A] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {steps.map((step) => {
          const isDone = Boolean(completed[step.step_number]);
          const sensoryCue = resolveText(step.visual_sensory_cue, language);
          const stepTitle = resolveText(step.title, language);

          return (
            <article
              key={step.step_number}
              className={`rounded-3xl border p-5 shadow-sm transition-all sm:p-6 ${
                isDone
                  ? 'border-[#4F6D4A]/40 bg-[#F7F9F5]'
                  : 'border-[#E7DDD0] bg-[#FDFBF7]'
              }`}
            >
              <div className="flex items-start gap-3.5">
                {/* Step Checkbox */}
                <button
                  type="button"
                  onClick={() => toggleStep(step.step_number)}
                  aria-label={`Mark step ${step.step_number} complete`}
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 transition ${
                    isDone
                      ? 'border-[#4F6D4A] bg-[#4F6D4A] text-[#FDFBF7]'
                      : 'border-[#CBBBA8] bg-[#FDFBF7] text-transparent hover:border-[#C85A32]'
                  }`}
                >
                  <Check className="h-4 w-4 stroke-[2.75]" />
                </button>

                <div className="min-w-0 flex-1 space-y-3">
                  {/* Header row: Step badge, title, timestamp, heat */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#C85A32]">
                        Step {step.step_number}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${heatBadgeStyle(
                          step.heat_level
                        )}`}
                      >
                        <Flame className="h-3 w-3" />
                        {step.heat_level} heat
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSeekTimestamp(step.timestamp_start_sec)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E2D6C6] bg-[#F7F1E8] px-2.5 py-1 font-mono text-xs font-semibold text-[#C85A32] transition hover:border-[#C85A32] hover:bg-[#C85A32]/10"
                      title="Seek player to this step"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {formatTimestamp(step.timestamp_start_sec)} –{' '}
                      {formatTimestamp(step.timestamp_end_sec)}
                    </button>
                  </div>

                  <h3
                    className={`font-editorial text-lg font-bold sm:text-xl ${
                      isDone ? 'text-[#6B574D] line-through' : 'text-[#2A1D17]'
                    }`}
                  >
                    {stepTitle}
                  </h3>

                  <p
                    className={`text-sm leading-relaxed sm:text-[15px] ${
                      isDone ? 'text-[#6B574D]' : 'text-[#3B2B23]'
                    }`}
                  >
                    {resolveText(step.instruction, language)}
                  </p>

                  {/* Highlighted "Look / Smell For" Sensory Cue */}
                  {sensoryCue && (
                    <div className="rounded-2xl border border-[#C85A32]/25 bg-gradient-to-r from-[#C85A32]/10 via-[#D99B26]/10 to-transparent px-4 py-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C85A32]">
                        <Eye className="h-3.5 w-3.5" />
                        Look / Smell For
                      </div>
                      <p className="mt-1 text-xs font-medium leading-relaxed text-[#2A1D17] sm:text-sm">
                        {sensoryCue}
                      </p>
                    </div>
                  )}

                  {/* Inline Countdown Timer */}
                  {step.duration_minutes > 0 && (
                    <InlineStepTimer
                      durationMinutes={step.duration_minutes}
                      stepTitle={stepTitle}
                    />
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
