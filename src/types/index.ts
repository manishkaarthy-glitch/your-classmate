export type ItemType = 'numerical' | 'two_mark' | 'five_mark' | 'formula' | 'mcq';
export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type ExamType = 'quarterly' | 'half_yearly' | 'public';
export type VideoCategory = 'intro' | 'concept' | 'recorded_live' | 'course';
export type SessionCategory = 'roadmap' | 'numericals_live' | 'daily_doubt_meet' | 'revision_sprint';

export interface Chapter {
  id: string;
  volume: 1 | 2;
  chapterNo: number;
  title: string;
  weightageMarks: number;
  difficulty: Difficulty;
  summary: string;
  keyTopics: string[];
}

export interface NumericalStep {
  label: string;
  content: string;
  latex?: string;
}

export interface StudyItem {
  id: string;
  chapterId: string;
  type: ItemType;
  title: string;
  question: string;
  formulaLatex?: string;
  steps?: NumericalStep[];
  answerText?: string;
  finalAnswer?: string;
  siUnit?: string;
  trapWarning?: string;
  markingScheme?: string[];
  tags: string[];
  sourceRef: string;
  // For MCQ items
  options?: string[];
  correctIndex?: number;
}

export interface PyqPaper {
  id: string;
  year: number;
  academicYear: string;
  examType: ExamType;
  medium: 'English' | 'Tamil';
  title: string;
  paperUrl?: string;
  answerKeyUrl?: string;
  note?: string;
}

export interface PyqQuestion {
  id: string;
  paperId: string;
  year: number;
  examType: ExamType;
  chapterId: string;
  marks: 1 | 2 | 3 | 5;
  questionText: string;
  solutionHint: string;
  formulaLatex?: string;
  repeatCount: number;
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  category: VideoCategory;
  chapterId?: string;
  youtubeUrl: string;
  customThumbnailUrl?: string;
  durationLabel: string;
  isFree: boolean;
  courseLabel?: string;
  teacherOnlySafe: boolean;
}

export interface LiveSession {
  id: string;
  slug: string;
  title: string;
  category: SessionCategory;
  grade: '11' | '12' | '11 & 12';
  dateLabel: string;
  timeLabel: string;
  durationMin: number;
  syllabusBullets: string[];
  meetUrl: string;
  rsvpCount: number;
  resourceLabel?: string;
}

export interface TutorResponse {
  explanation: string;
  steps: string[];
  formulaLatex?: string;
  followUpQuestion: string;
  sourceReferences: string[];
  pyqTags: string[];
  suggestEscalation: boolean;
  modelUsed: string;
  remainingToday: number;
}

export interface RagChunk {
  id: string;
  sourceType: 'textbook' | 'pyq' | 'formula';
  chapterId: string;
  title: string;
  content: string;
  sourceRef: string;
  examType?: ExamType;
  year?: number;
  marks?: number;
}
