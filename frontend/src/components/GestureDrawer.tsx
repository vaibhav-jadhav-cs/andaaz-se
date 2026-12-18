import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Hand,
} from 'lucide-react';
import type { GestureAlert, LanguageCode } from '../types';
import { formatTimestamp, resolveText } from '../utils/scaling';

interface GestureDrawerProps {
  alerts: GestureAlert[];
  language: LanguageCode;
  onResolveAlert: (alertId: string, chosenOption: string) => void;
  onSeekTimestamp: (sec: number) => void;
}

const DEFAULT_CHIPS = ['1 tbsp (15g)', '2 tbsp (30g)', '3 tbsp (45g)'];

export function GestureDrawer({
  alerts,
  language,
  onResolveAlert,
  onSeekTimestamp,
}: GestureDrawerProps) {
  const [isOpen, setIsOpen] = useState(true);

  if (!alerts || alerts.length === 0) return null;

  const resolvedCount = alerts.filter((a) => Boolean(a.resolved_option)).length;
  const unresolvedCount = alerts.length - resolvedCount;

  return (
    <section className="overflow-hidden rounded-3xl border border-[#D99B26]/45 bg-gradient-to-br from-[#FFFBF2] to-[#F9F1E2] shadow-sm">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left sm:px-6"
      >
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              unresolvedCount > 0
                ? 'bg-[#D99B26]/20 text-[#94630B]'
                : 'bg-[#4F6D4A]/15 text-[#4F6D4A]'
            }`}
          >
            {unresolvedCount > 0 ? (
              <Hand className="h-5 w-5" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-editorial text-lg font-bold text-[#2A1D17]">
                Missing Gesture Resolution
              </h2>
              {unresolvedCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D99B26]/20 px-2.5 py-0.5 text-xs font-semibold text-[#8A5D0B]">
                  <AlertTriangle className="h-3 w-3" />
                  {unresolvedCount} needs quick check
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#4F6D4A]/15 px-2.5 py-0.5 text-xs font-semibold text-[#4F6D4A]">
                  All {alerts.length} confirmed
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B574D]">
              Confirm vague &ldquo;thoda sa&rdquo; / &ldquo;itna sa&rdquo; moments to lock exact
              amounts
            </p>
          </div>
        </div>

        <span className="rounded-lg p-1 text-[#6B574D] hover:bg-[#2A1D17]/5">
          {isOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </span>
      </button>

      {isOpen && (
        <div className="space-y-3 border-t border-[#E8D9BE] px-5 py-4 sm:px-6">
          {alerts.map((alert) => {
            const options =
              alert.suggested_options && alert.suggested_options.length > 0
                ? alert.suggested_options
                : DEFAULT_CHIPS;
            const isResolved = Boolean(alert.resolved_option);

            return (
              <div
                key={alert.alert_id}
                className={`rounded-2xl border p-4 transition ${
                  isResolved
                    ? 'border-[#4F6D4A]/30 bg-[#FDFBF7]/90'
                    : 'border-[#E6CFA6] bg-[#FDFBF7]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSeekTimestamp(alert.timestamp_sec)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#C85A32]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#C85A32] hover:bg-[#C85A32]/20"
                      >
                        <Clock className="h-3 w-3" />
                        {formatTimestamp(alert.timestamp_sec)}
                      </button>
                      <span className="text-sm font-semibold text-[#2A1D17]">
                        &ldquo;{alert.spoken_phrase}&rdquo;
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-[#6B574D]">
                      {resolveText(alert.reason, language)}
                    </p>

                    <div className="flex items-start gap-1.5 rounded-xl bg-[#F7F1E8] px-3 py-2 text-xs text-[#2A1D17]">
                      <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C85A32]" />
                      <span>{resolveText(alert.visual_note, language)}</span>
                    </div>
                  </div>

                  {alert.image_url && (
                    <img
                      src={alert.image_url}
                      alt={`Extracted frame for ${alert.spoken_phrase}`}
                      className="h-20 w-28 shrink-0 rounded-xl border border-[#E7DDD0] object-cover"
                    />
                  )}
                </div>

                {/* Quick-Confirm Chips */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B574D]">
                    {isResolved ? 'Confirmed:' : 'Quick confirm:'}
                  </span>
                  {options.map((option) => {
                    const selected = alert.resolved_option === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => onResolveAlert(alert.alert_id, option)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'bg-[#4F6D4A] text-[#FDFBF7] shadow-sm'
                            : 'border border-[#DECDB6] bg-[#F7F1E8] text-[#2A1D17] hover:border-[#C85A32] hover:bg-[#C85A32]/10'
                        }`}
                      >
                        {selected && <CheckCircle2 className="h-3.5 w-3.5" />}
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
