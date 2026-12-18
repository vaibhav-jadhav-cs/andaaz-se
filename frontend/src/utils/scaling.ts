import type { LanguageCode, LocalizedValue } from '../types';

export function resolveText(value: LocalizedValue | undefined | null, lang: LanguageCode): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value[lang] || value.en || value.hinglish || value.hi || '';
}

export function formatTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function formatScaledNumber(value: number): string {
  if (value >= 100) return `${Math.round(value)}`;
  if (value >= 10) return `${Math.round(value * 10) / 10}`.replace(/\.0$/, '');
  const rounded = Math.round(value * 100) / 100;
  return `${rounded}`.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
}

/**
 * Scales metric strings like "30 g", "1000g", "750 ml", "1.5 g", or "2 tbsp (30g)"
 * proportionally from baseWeightGrams -> targetWeightGrams.
 */
export function scaleMetricAmount(
  amountStr: string,
  baseWeightGrams: number,
  targetWeightGrams: number
): string {
  if (!amountStr) return '';
  const ratio = baseWeightGrams > 0 ? targetWeightGrams / baseWeightGrams : 1;

  // Match first number + optional unit (e.g. "30 g", "750 ml", "1.5 g/ml")
  const match = amountStr.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!match) return amountStr;

  const num = parseFloat(match[1]);
  if (Number.isNaN(num)) return amountStr;

  const unit = match[2].trim();
  const scaled = num * ratio;

  // Convert >= 1000 g to kg or keep clean grams? Prompt specifies metric amounts,
  // keeping exact unit (g / ml) or clean kg note helps cooks, let's keep unit crisp.
  return unit ? `${formatScaledNumber(scaled)} ${unit}` : formatScaledNumber(scaled);
}

/**
 * Scales kitchen unit expressions like "2 tbsp", "4 cups", "1 pinch" when numeric prefix exists.
 */
export function scaleKitchenUnit(
  unitStr: string,
  baseWeightGrams: number,
  targetWeightGrams: number
): string {
  if (!unitStr) return '';
  const ratio = baseWeightGrams > 0 ? targetWeightGrams / baseWeightGrams : 1;
  if (Math.abs(ratio - 1) < 0.01) return unitStr;

  const match = unitStr.match(/^(\d+(?:\.\d+)?)\s+(.*)$/);
  if (!match) return unitStr;

  const num = parseFloat(match[1]);
  if (Number.isNaN(num)) return unitStr;

  const rest = match[2];
  const scaled = num * ratio;
  return `${formatScaledNumber(scaled)} ${rest}`;
}

/**
 * Extracts metric portion from a quick-confirm option chip like "2 tbsp (30g)" -> { unit: "2 tbsp", metric: "30 g" }
 */
export function parseGestureOption(option: string): { unit: string; metric: string } {
  const parenMatch = option.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    const unit = parenMatch[1].trim();
    const rawMetric = parenMatch[2].trim();
    const normalizedMetric = rawMetric.replace(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/, '$1 $2');
    return { unit, metric: normalizedMetric };
  }
  return { unit: option, metric: option };
}
