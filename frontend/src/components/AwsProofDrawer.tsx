import { useState } from 'react';
import { ChevronDown, ChevronUp, Cloud, Cpu, Database, FileAudio, Eye } from 'lucide-react';
import type { AwsProof } from '../types';

interface AwsProofDrawerProps {
  proof?: AwsProof;
}

export function AwsProofDrawer({ proof }: AwsProofDrawerProps) {
  const [open, setOpen] = useState(false);

  if (!proof) return null;

  const rows = [
    { label: 's3_bucket', value: proof.s3_bucket, icon: Database },
    { label: 'media_s3_key', value: proof.media_s3_key, icon: FileAudio },
    { label: 'transcribe_job_name', value: proof.transcribe_job_name, icon: Cloud },
    { label: 'llm_provider', value: proof.llm_provider, icon: Cpu },
    {
      label: 'visual_frames_analyzed',
      value: String(proof.visual_frames_analyzed),
      icon: Eye,
    },
  ];

  if (proof.recipe_s3_key) {
    rows.push({ label: 'recipe_s3_key', value: proof.recipe_s3_key, icon: Database });
  }

  return (
    <footer className="mt-10 border-t border-[#E7DDD0] pt-5 pb-8">
      <div className="overflow-hidden rounded-2xl border border-[#E7DDD0] bg-[#F7F1E8]/70">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-[#6B574D] transition hover:text-[#2A1D17]"
        >
          <span className="inline-flex items-center gap-2">
            <Cloud className="h-4 w-4 text-[#C85A32]" />
            Proof of AWS Pipeline Telemetry
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
            {open ? 'Hide' : 'Inspect'}
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {open && (
          <div className="grid grid-cols-1 gap-2 border-t border-[#E7DDD0] bg-[#FDFBF7] p-4 sm:grid-cols-2">
            {rows.map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="flex items-start gap-2.5 rounded-xl border border-[#EFE6D8] bg-[#F7F1E8]/50 px-3 py-2"
              >
                <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C85A32]" />
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B574D]">
                    {label}
                  </div>
                  <div className="truncate font-mono text-xs font-medium text-[#2A1D17]" title={value}>
                    {value || '—'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </footer>
  );
}
