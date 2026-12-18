import { CheckCircle2, Clock, HelpCircle, Scale, Users } from 'lucide-react';
import type { Ingredient, LanguageCode, LocalizedValue } from '../types';
import {
  formatTimestamp,
  resolveText,
  scaleKitchenUnit,
  scaleMetricAmount,
} from '../utils/scaling';

interface BatchScalerProps {
  baseIngredient: LocalizedValue;
  baseWeightGrams: number;
  targetWeightGrams: number;
  onTargetWeightChange: (grams: number) => void;
  servings: number;
  ingredients: Ingredient[];
  language: LanguageCode;
  onSeekTimestamp: (sec: number) => void;
}

const PRESET_WEIGHTS = [250, 500, 1000, 2500, 5000];

export function BatchScaler({
  baseIngredient,
  baseWeightGrams,
  targetWeightGrams,
  onTargetWeightChange,
  servings,
  ingredients,
  language,
  onSeekTimestamp,
}: BatchScalerProps) {
  const ratio = baseWeightGrams > 0 ? targetWeightGrams / baseWeightGrams : 1;
  const scaledServings = Math.max(1, Math.round(servings * ratio));

  return (
    <section className="rounded-3xl border border-[#E7DDD0] bg-[#FDFBF7] p-5 shadow-sm sm:p-6">
      {/* Scaler Header */}
      <div className="flex flex-col gap-4 border-b border-[#EFE6D8] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C85A32]">
            <Scale className="h-4 w-4" />
            Dynamic Batch Scaler
          </div>
          <h2 className="font-editorial text-xl font-bold text-[#2A1D17]">
            Ingredients for {targetWeightGrams}g{' '}
            <span className="font-normal text-[#6B574D]">
              ({resolveText(baseIngredient, language)})
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#F7F1E8] px-3 py-1.5 text-xs font-semibold text-[#2A1D17]">
            <Users className="h-3.5 w-3.5 text-[#C85A32]" />
            ~{scaledServings} servings
          </div>
          <div className="rounded-xl bg-[#C85A32]/10 px-3 py-1.5 font-mono text-xs font-semibold text-[#C85A32]">
            {ratio.toFixed(2).replace(/\.00$/, '')}x batch
          </div>
        </div>
      </div>

      {/* Slider + Direct Numeric Input */}
      <div className="mt-4 space-y-3 rounded-2xl border border-[#EFE6D8] bg-[#F7F1E8]/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#6B574D]">
            Adjust base weight (250g – 5000g)
          </span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={250}
              max={5000}
              step={50}
              value={targetWeightGrams}
              onChange={(e) => {
                const raw = Number(e.target.value);
                if (!Number.isNaN(raw)) {
                  onTargetWeightChange(Math.max(250, Math.min(5000, raw)));
                }
              }}
              aria-label="Target batch weight in grams"
              className="w-24 rounded-xl border border-[#E2D6C6] bg-[#FDFBF7] px-2.5 py-1.5 text-right font-mono text-sm font-semibold text-[#2A1D17] focus:border-[#C85A32] focus:outline-none"
            />
            <span className="font-mono text-xs font-semibold text-[#6B574D]">g</span>
          </div>
        </div>

        <input
          type="range"
          min={250}
          max={5000}
          step={50}
          value={targetWeightGrams}
          onChange={(e) => onTargetWeightChange(Number(e.target.value))}
          className="kitchen-slider w-full"
          aria-label="Batch weight slider"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {PRESET_WEIGHTS.map((preset) => {
            const active = targetWeightGrams === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onTargetWeightChange(preset)}
                className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition ${
                  active
                    ? 'bg-[#C85A32] text-[#FDFBF7]'
                    : 'border border-[#E2D6C6] bg-[#FDFBF7] text-[#6B574D] hover:border-[#C85A32]/50 hover:text-[#2A1D17]'
                }`}
              >
                {preset >= 1000 ? `${preset / 1000}kg` : `${preset}g`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scaled Ingredient List */}
      <ul className="mt-5 divide-y divide-[#EFE6D8]">
        {ingredients.map((ing) => {
          const scaledMetric = scaleMetricAmount(
            ing.exact_amount_metric,
            baseWeightGrams,
            targetWeightGrams
          );
          const scaledUnit = scaleKitchenUnit(
            ing.kitchen_unit,
            baseWeightGrams,
            targetWeightGrams
          );

          return (
            <li
              key={ing.id}
              className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#2A1D17]">
                    {resolveText(ing.name, language)}
                  </span>
                  <span className="rounded-md bg-[#F7F1E8] px-2 py-0.5 text-[11px] font-medium text-[#6B574D]">
                    {ing.category}
                  </span>
                  {ing.is_gesture_ambiguous && !ing.user_confirmed && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#D99B26]/15 px-2 py-0.5 text-[11px] font-semibold text-[#8A5D0B]">
                      <HelpCircle className="h-3 w-3" />
                      Gesture estimate
                    </span>
                  )}
                  {ing.is_gesture_ambiguous && ing.user_confirmed && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#4F6D4A]/15 px-2 py-0.5 text-[11px] font-semibold text-[#4F6D4A]">
                      <CheckCircle2 className="h-3 w-3" />
                      Confirmed
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B574D]">
                  <span className="italic">&ldquo;{ing.spoken_original}&rdquo;</span>
                  <button
                    type="button"
                    onClick={() => onSeekTimestamp(ing.timestamp_sec)}
                    className="inline-flex items-center gap-1 rounded-md bg-[#F7F1E8] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#C85A32] hover:bg-[#C85A32]/15"
                    title="Jump audio/video to ingredient mention"
                  >
                    <Clock className="h-3 w-3" />
                    {formatTimestamp(ing.timestamp_sec)}
                  </button>
                </div>
              </div>

              <div className="flex shrink-0 items-baseline justify-between gap-3 rounded-xl bg-[#F7F1E8]/80 px-3 py-2 sm:flex-col sm:items-end sm:gap-0.5 sm:bg-transparent sm:p-0">
                <span className="font-mono text-base font-bold text-[#C85A32]">
                  {scaledMetric}
                </span>
                <span className="text-xs font-medium text-[#6B574D]">{scaledUnit}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
