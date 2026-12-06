export interface ChoiceQ {
  kind: 'choice';
  no: number;
  itemId: string;
  direction: 'timeToEvent' | 'eventToTime';
  prompt: string;
  options: string[];
  answer: number;
}

export interface MatchPair {
  itemId: string;
  event: string;
  time: string;
}

export interface MatchQ {
  kind: 'match';
  no: number;
  pairs: MatchPair[];
  left: string[];
  right: string[];
}

export interface OrderQ {
  kind: 'order';
  no: number;
  initial: string[];
  correct: string[];
}

export type Question = ChoiceQ | MatchQ | OrderQ;

export interface Paper {
  seed: number;
  questions: Question[];
}

export type Answer = number | Record<string, string> | string[] | null;

export interface QuestionResult {
  question: Question;
  got: number;
  max: number;
  correct: boolean;
  answer: Answer;
  detail?: Record<string, string>;
}

export interface GradeResult {
  total: number;
  questions: QuestionResult[];
  breakdown: { choice: number; match: number; order: number };
  counts: { choice: [number, number]; match: [number, number]; order: [number, number] };
  wrongItemIds: { itemId: string; kind: Question['kind'] }[];
}
