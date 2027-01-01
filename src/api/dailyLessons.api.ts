import http from "./http";

interface ApiResponse<T> {
  data: T;
}

export interface DailyLessonDropOffStage {
  last_stage: string;
  drop_off_count: number;
}

export interface DailyLessonDifficultyByDay {
  day_number: number;
  total_attempts: number;
  correct_attempts: number;
  accuracy_percent: number;
}

export interface DailyLessonDifficultyByType {
  question_type: string;
  total_attempts: number;
  correct_attempts: number;
  accuracy_percent: number;
}

export interface DailyLessonHardestItem {
  day_number: number;
  question_type: string;
  item_text: string;
  total_attempts: number;
  wrong_attempts: number;
  miss_rate_percent: number;
}

export interface DailyLessonAnalytics {
  daily_active_learners: number;
  started_vs_finished: {
    started_count: number;
    finished_count: number;
    completion_rate: number;
  };
  drop_off_by_stage: DailyLessonDropOffStage[];
  return_rate: {
    d1_eligible: number;
    d1_returned: number;
    d1_percent: number;
    d7_eligible: number;
    d7_returned: number;
    d7_percent: number;
  };
  difficulty_by_day: DailyLessonDifficultyByDay[];
  difficulty_by_type: DailyLessonDifficultyByType[];
  hardest_content: DailyLessonHardestItem[];
  talk_completion: {
    talk_started_sessions: number;
    talk_completed_sessions: number;
    session_completion_rate: number;
    lines_confirmed: number;
    lines_total: number;
    lines_completion_rate: number;
  };
  time_spent: {
    sessions_counted: number;
    avg_minutes: number;
    median_minutes: number;
  };
  replays: {
    total_sessions: number;
    total_replays: number;
    same_day_replays: number;
    earlier_day_replays: number;
    unique_replayers: number;
    replay_share_percent: number;
  };
}

export async function getDailyLessonAnalytics(params?: {
  from?: string;
  to?: string;
}): Promise<DailyLessonAnalytics> {
  const response = await http.get<ApiResponse<DailyLessonAnalytics>>(
    "/admin/daily-lessons/analytics",
    { params },
  );
  return response.data.data;
}

export interface DailyLessonLearner {
  user_id: number;
  full_name: string;
  email: string | null;
  phone_number: string | null;
  current_day: number;
  last_day: number;
  last_done_date: string | null;
  streak_count: number;
}

export interface DailyLessonLearnersResponse {
  items: DailyLessonLearner[];
  total: number;
  page: number;
  limit: number;
}

export async function getDailyLessonLearners(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<DailyLessonLearnersResponse> {
  const response = await http.get<ApiResponse<DailyLessonLearnersResponse>>(
    "/admin/daily-lessons/learners",
    { params },
  );
  return response.data.data;
}
