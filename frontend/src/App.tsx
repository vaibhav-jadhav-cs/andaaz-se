import { useMemo, useState } from 'react';
import { Award, Clock, RotateCcw, Sparkles, Utensils } from 'lucide-react';
import { AwsProofDrawer } from './components/AwsProofDrawer';
import { BatchScaler } from './components/BatchScaler';
import { CookingSteps } from './components/CookingSteps';
import { GestureDrawer } from './components/GestureDrawer';
import { InputHub } from './components/InputHub';
import { MediaPlayerBar } from './components/MediaPlayerBar';
import { TopBar } from './components/TopBar';
import { SAMPLE_GAJAR_HALWA_RECIPE } from './data/sampleRecipe';
import type { LanguageCode, Recipe } from './types';
import { parseGestureOption, resolveText } from './utils/scaling';

export function App() {
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [mediaInfo, setMediaInfo] = useState<{
    url: string | null;
    type: 'audio' | 'video' | 'demo';
  }>({ url: null, type: 'demo' });
  const [targetWeightGrams, setTargetWeightGrams] = useState<number>(1000);
  const [seekRequest, setSeekRequest] = useState<{
    timestampSec: number;
    nonce: number;
  } | null>(null);

  const handleLoadSample = () => {
    // Deep clone so user interactions (gesture resolutions) start fresh
    const freshCopy: Recipe = JSON.parse(JSON.stringify(SAMPLE_GAJAR_HALWA_RECIPE));
    setRecipe(freshCopy);
    setTargetWeightGrams(freshCopy.base_weight_grams || 1000);
    setMediaInfo({ url: null, type: 'demo' });
    setSeekRequest(null);
  };

  const handleRecipeReady = (
    newRecipe: Recipe,
    media: { url: string | null; type: 'audio' | 'video' | 'demo' }
  ) => {
    setRecipe(newRecipe);
    setTargetWeightGrams(newRecipe.base_weight_grams || 1000);
    setMediaInfo(media);
    setSeekRequest(null);
  };

  const handleResetToCapture = () => {
    setRecipe(null);
    setSeekRequest(null);
  };

  const handleSeekTimestamp = (sec: number) => {
    setSeekRequest({ timestampSec: sec, nonce: Date.now() });
  };

  const handleResolveGesture = (alertId: string, chosenOption: string) => {
    setRecipe((prev) => {
      if (!prev) return prev;
      const targetAlert = prev.gesture_alerts.find((a) => a.alert_id === alertId);
      const parsed = parseGestureOption(chosenOption);

      const updatedAlerts = prev.gesture_alerts.map((a) =>
        a.alert_id === alertId ? { ...a, resolved_option: chosenOption } : a
      );

      // Link to ingredient by explicit ingredient_id or nearest timestamp within 5s
      const updatedIngredients = prev.ingredients.map((ing) => {
        const matchesId = targetAlert?.ingredient_id && ing.id === targetAlert.ingredient_id;
        const matchesTime =
          targetAlert &&
          !targetAlert.ingredient_id &&
          ing.is_gesture_ambiguous &&
          Math.abs(ing.timestamp_sec - targetAlert.timestamp_sec) <= 5;

        if (matchesId || matchesTime) {
          return {
            ...ing,
            exact_amount_metric: parsed.metric,
            kitchen_unit: parsed.unit,
            user_confirmed: true,
            confidence: 'high',
          };
        }
        return ing;
      });

      return {
        ...prev,
        gesture_alerts: updatedAlerts,
        ingredients: updatedIngredients,
      };
    });
  };

  const maxStepEndSec = useMemo(() => {
    if (!recipe || !recipe.steps.length) return 140;
    return Math.max(...recipe.steps.map((s) => s.timestamp_end_sec || 0), 120);
  }, [recipe]);

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#2A1D17]">
      <TopBar
        language={language}
        onLanguageChange={setLanguage}
        hasRecipe={Boolean(recipe)}
        onLoadSample={handleLoadSample}
        onResetToCapture={handleResetToCapture}
      />

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {!recipe ? (
          <InputHub
            onRecipeReady={handleRecipeReady}
            onLoadSample={handleLoadSample}
            defaultBaseWeight={1000}
          />
        ) : (
          <div className="space-y-6">
            {/* Editorial Recipe Header Card */}
            <header className="relative overflow-hidden rounded-3xl border border-[#E7DDD0] bg-gradient-to-br from-[#FDFBF7] via-[#FAF3E8] to-[#F3E4D2] p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C85A32]/25 bg-[#C85A32]/10 px-3 py-1 text-xs font-semibold text-[#C85A32]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {mediaInfo.type === 'demo' ? 'Sample Kitchen Notebook' : 'Translated Recipe Card'}
                </span>

                <button
                  type="button"
                  onClick={handleResetToCapture}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DECDB6] bg-[#FDFBF7]/90 px-3 py-1.5 text-xs font-semibold text-[#2A1D17] transition hover:border-[#C85A32]"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#C85A32]" />
                  Record Another
                </button>
              </div>

              <h1 className="mt-4 font-editorial text-3xl font-bold leading-tight text-[#2A1D17] sm:text-4xl">
                {resolveText(recipe.dish_name, language)}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs font-semibold text-[#6B574D]">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDFBF7]/90 px-3 py-1.5 text-[#2A1D17]">
                  <Clock className="h-3.5 w-3.5 text-[#C85A32]" />
                  {recipe.total_time_minutes} mins
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDFBF7]/90 px-3 py-1.5 text-[#2A1D17]">
                  <Award className="h-3.5 w-3.5 text-[#C85A32]" />
                  {recipe.difficulty}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDFBF7]/90 px-3 py-1.5 text-[#2A1D17]">
                  <Utensils className="h-3.5 w-3.5 text-[#C85A32]" />
                  Base: {resolveText(recipe.base_ingredient, language)} ({recipe.base_weight_grams}g)
                </span>
              </div>
            </header>

            {/* Synced Audio / Video / Demo Player */}
            <MediaPlayerBar
              mediaUrl={mediaInfo.url}
              mediaType={mediaInfo.type}
              seekRequest={seekRequest}
              maxDemoDurationSec={maxStepEndSec}
            />

            {/* Missing Gesture Resolution Drawer */}
            <GestureDrawer
              alerts={recipe.gesture_alerts}
              language={language}
              onResolveAlert={handleResolveGesture}
              onSeekTimestamp={handleSeekTimestamp}
            />

            {/* Dynamic Batch Scaler + Ingredients */}
            <BatchScaler
              baseIngredient={recipe.base_ingredient}
              baseWeightGrams={recipe.base_weight_grams || 1000}
              targetWeightGrams={targetWeightGrams}
              onTargetWeightChange={setTargetWeightGrams}
              servings={recipe.servings || 4}
              ingredients={recipe.ingredients}
              language={language}
              onSeekTimestamp={handleSeekTimestamp}
            />

            {/* Interactive Cooking Card */}
            <CookingSteps
              steps={recipe.steps}
              language={language}
              onSeekTimestamp={handleSeekTimestamp}
            />

            {/* Collapsible Proof of AWS Drawer */}
            <AwsProofDrawer proof={recipe.aws_proof} />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
