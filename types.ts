
export enum Screen {
  LOGIN = 'LOGIN',
  DASHBOARD = 'DASHBOARD',
  CHAPTER_LIST = 'CHAPTER_LIST',
  RECITE = 'RECITE', // Keeping for legacy or alternative mode
  INTENSIVE_TRAINING = 'INTENSIVE_TRAINING',
  CHECK_IN = 'CHECK_IN',
  PLAN = 'PLAN',
}

export interface Chapter {
  id: number;
  title: string;
  content: string[]; // Lines of the poem
  translation?: string;
}

export enum MasteryLevel {
  LOCKED = 0,
  NEW = 1,
  LEARNING = 2,
  MASTERED = 3,
}

export interface ReviewTask {
  date: string; // YYYY-MM-DD
  completed: boolean;
}

export interface UserProgress {
  chapterId: number;
  level: MasteryLevel;
  lastReviewed: string | null; // ISO Date
  nextReview: string | null; // ISO Date
  consecutiveCorrect: number;
  totalStudyTime?: number; // Minutes
  schedule: ReviewTask[]; // The 3-month plan
}

export interface Badge {
  id: string;
  name: string;
  icon: string;
  description: string;
  unlocked: boolean;
}

export interface AudioState {
  isPlaying: boolean;
  isLoading: boolean;
}
