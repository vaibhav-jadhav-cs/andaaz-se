import { BookOpen, Sparkles } from 'lucide-react';
import type { LanguageCode } from '../types';

interface TopBarProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  hasRecipe: boolean;
  onLoadSample: () => void;
  onResetToCapture: () => void;
}

const LANGUAGE_OPTIONS: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hinglish', label: 'Hinglish' },
  { code: 'hi', label: 'हिंदी' },
];

export function TopBar({
  language,
  onLanguageChange,
  hasRecipe,
  onLoadSample,
  onResetToCapture,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E7DDD0] bg-[#FDFBF7]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onResetToCapture}
            className="group flex items-center gap-2.5 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C85A32] text-[#FDFBF7] shadow-sm transition-transform group-hover:scale-105">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-editorial text-xl font-bold tracking-tight text-[#2A1D17]">
                  Andaaz Se
                </span>
                <span className="hidden text-xs font-medium uppercase tracking-widest text-[#C85A32] sm:inline">
                  Kitchen Notebook
                </span>
              </div>
              <p className="text-xs text-[#6B574D]">
                Oral traditions translated to exact kitchen measures
              </p>
            </div>
          </button>

          {hasRecipe && (
            <button
              type="button"
              onClick={onResetToCapture}
              className="rounded-lg border border-[#E2D6C6] bg-[#F7F1E8] px-2.5 py-1.5 text-xs font-semibold text-[#2A1D17] transition hover:border-[#C85A32]/50 sm:hidden"
            >
              + New
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2.5 sm:justify-end">
          {/* Segmented Trilingual Toggle */}
          <div
            role="group"
            aria-label="Recipe language"
            className="inline-flex flex-1 rounded-xl border border-[#E2D6C6] bg-[#F7F1E8] p-1 sm:flex-initial"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = language === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onLanguageChange(opt.code)}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:flex-initial sm:px-3.5 ${
                    active
                      ? 'bg-[#C85A32] text-[#FDFBF7] shadow-sm'
                      : 'text-[#6B574D] hover:text-[#2A1D17]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {!hasRecipe ? (
            <button
              type="button"
              onClick={onLoadSample}
              className="hidden items-center gap-1.5 rounded-xl border border-[#C85A32]/30 bg-[#C85A32]/10 px-3 py-2 text-xs font-semibold text-[#C85A32] transition hover:bg-[#C85A32]/15 sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Sample Recipe
            </button>
          ) : (
            <button
              type="button"
              onClick={onResetToCapture}
              className="hidden items-center gap-1.5 rounded-xl border border-[#E2D6C6] bg-[#F7F1E8] px-3 py-2 text-xs font-semibold text-[#2A1D17] transition hover:border-[#C85A32]/50 sm:inline-flex"
            >
              + New Capture
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
