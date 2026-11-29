// Entrevista guiada por voz (Titan CS-1031: CS-1046..1051, CS-1062).
// Mirrors the backend contract of /interview/* (agente B). Field names are the JSON keys.

import type { SuggestionSession } from './aiResume'

export type InterviewConsent = {
  accepted: boolean
  term_version: string
  accepted_at: string | null
}

export type InterviewTurn = {
  question_id: string
  block_id: string
  block_title: string
  /** "followup" = the agent asks for a bit more about the same question */
  kind: 'question' | 'followup'
  /** Text the agent speaks and the screen shows */
  text: string
  /** true = the person may skip it */
  optional: boolean
  followups_done: number
}

export type InterviewProgress = {
  answered: number
  total: number
  block_index: number
  block_count: number
}

export type InterviewPersona = {
  agent_name: string
  greeting?: string
  closing?: string
  tone?: string
  voice?: string
  speech_rate?: number
}

export type InterviewSession = {
  id: number
  status: 'in_progress' | 'completed' | 'abandoned'
  script_version: number
  persona: InterviewPersona
  /** null when every question was asked (the front then calls finish) */
  turn: InterviewTurn | null
  progress: InterviewProgress
  last_evaluation: { sufficient: boolean; reason: string } | null
  done: boolean
  /** Set when a limit ended the questions early (CS-1044): the front finishes and explains. */
  ended_by: InterviewEndedBy | null
}

export type InterviewEndedBy = 'time_limit' | 'turn_limit'

/** GET /interview/limits (public, CS-1044/1063). 0 in a limit = no limit. */
export type InterviewLimits = {
  max_answer_seconds: number
  max_upload_mb: number
  max_sessions_per_day: number
  max_total_minutes: number
  max_turns: number
  max_followups_total: number
  /** 0 = the answer audio is never kept (only the text) */
  audio_retention_hours: number
  /** The answers' text is erased after this many days without activity (0 = until the person erases it) */
  transcript_retention_days: number
}

/** DELETE /interview/sessions/me (CS-1064) */
export type DeleteInterviewAnswersResult = {
  deleted_sessions: number
  discarded_suggestions: number
}

export type InterviewFinish = {
  session: InterviewSession
  suggestions_created: number
  review_path: string
  /** Optional (adendo do agente D): the created suggestions, same shape as POST /profiles/me/ai/sugestoes */
  suggestions?: SuggestionSession
}

export type AnswerSource = 'voice' | 'text'
