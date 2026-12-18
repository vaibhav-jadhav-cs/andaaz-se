export type LanguageCode = 'en' | 'hinglish' | 'hi';

export interface TrilingualText {
  en: string;
  hinglish: string;
  hi: string;
}

export type LocalizedValue = string | TrilingualText;

export interface Ingredient {
  id: string;
  name: LocalizedValue;
  spoken_original: string;
  timestamp_sec: number;
  exact_amount_metric: string;
  kitchen_unit: string;
  category: string;
  confidence: 'high' | 'medium' | 'low' | string;
  is_gesture_ambiguous: boolean;
  user_confirmed: boolean;
}

export interface RecipeStep {
  step_number: number;
  timestamp_start_sec: number;
  timestamp_end_sec: number;
  title: TrilingualText;
  instruction: TrilingualText;
  visual_sensory_cue: TrilingualText;
  duration_minutes: number;
  heat_level: 'low' | 'medium' | 'high' | string;
}

export interface GestureAlert {
  alert_id: string;
  timestamp_sec: number;
  spoken_phrase: string;
  reason: LocalizedValue;
  visual_note: LocalizedValue;
  suggested_options: string[];
  ingredient_id?: string;
  image_url?: string;
  resolved_option?: string;
}

export interface TranscriptSegment {
  start_sec: number;
  end_sec: number;
  text: string;
}

export interface AwsProof {
  s3_bucket: string;
  media_s3_key: string;
  transcribe_job_name: string;
  llm_provider: string;
  visual_frames_analyzed: number;
  recipe_s3_key?: string;
}

export interface Recipe {
  recipe_id: string;
  dish_name: TrilingualText;
  base_ingredient: LocalizedValue;
  base_weight_grams: number;
  servings: number;
  total_time_minutes: number;
  difficulty: string;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  gesture_alerts: GestureAlert[];
  transcript_segments?: TranscriptSegment[];
  aws_proof?: AwsProof;
}

export interface SnapPhotoItem {
  id: string;
  blob: Blob;
  previewUrl: string;
  timestamp_sec: number;
  filename: string;
}

export interface SnapPhotoRef {
  s3_key: string;
  timestamp_sec: number;
}

export interface PresignResponse {
  job_id: string;
  s3_key: string;
  upload_url: string;
}

export interface ProcessRequest {
  job_id: string;
  media_s3_key: string;
  is_video: boolean;
  language_mode: 'auto' | 'hi' | 'en';
  base_weight_grams: number;
  snap_photos: SnapPhotoRef[];
}

export interface HealthResponse {
  status: string;
  aws_region: string;
  s3_bucket: string;
  llm_provider: string;
}
