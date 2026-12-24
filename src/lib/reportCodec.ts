import type { AiCritiqueRuleCategory, AiCritiqueVerdict, Question, QuestionReport } from '@/types';

const ENVELOPE_PREFIX = '::HMU_CRITIQUE_V1::';

interface StoredCritiqueEnvelope {
  reason: string;
  question_stem?: string;
  sub_question_id?: string;
  ai_verdict?: AiCritiqueVerdict;
  critique_accepted?: boolean;
  rule_category?: AiCritiqueRuleCategory;
  ai_headline?: string;
  ai_analysis?: string;
  ai_reference?: string;
  changes_summary?: string;
  proposed_question?: Question | null;
  lesson_learned_rule?: string;
  applied_fix?: boolean;
}

/**
 * Encodes structured AI Peer-Review metadata cleanly into the existing `reason` TEXT column
 * of `public.question_reports` so zero Supabase SQL migrations are required while keeping
 * full backward compatibility with legacy plain-text reports.
 */
export function encodeReportReasonForCloud(report: QuestionReport): string {
  const hasMetadata = Boolean(
    report.ai_verdict ||
      report.ai_analysis ||
      report.proposed_question ||
      report.lesson_learned_rule ||
      report.question_stem ||
      report.sub_question_id ||
      report.applied_fix
  );
  if (!hasMetadata) {
    return report.reason.trim();
  }
  const envelope: StoredCritiqueEnvelope = {
    reason: report.reason.trim(),
    question_stem: report.question_stem,
    sub_question_id: report.sub_question_id,
    ai_verdict: report.ai_verdict,
    critique_accepted: report.critique_accepted,
    rule_category: report.rule_category,
    ai_headline: report.ai_headline,
    ai_analysis: report.ai_analysis,
    ai_reference: report.ai_reference,
    changes_summary: report.changes_summary,
    proposed_question: report.proposed_question ?? null,
    lesson_learned_rule: report.lesson_learned_rule,
    applied_fix: Boolean(report.applied_fix),
  };
  return `${ENVELOPE_PREFIX}${JSON.stringify(envelope)}`;
}

export function decodeReportRowFromCloud(row: {
  id: string;
  question_id: string;
  lesson_stt: string;
  reason: string;
  status: string;
  reporter_email?: string | null;
  created_at?: string | null;
  resolved_at?: string | null;
}): QuestionReport {
  const rawReason = String(row.reason || '');
  const base: QuestionReport = {
    id: String(row.id),
    question_id: String(row.question_id),
    lesson_stt: String(row.lesson_stt),
    reason: rawReason,
    status: row.status === 'resolved' ? 'resolved' : 'open',
    reporter_email: row.reporter_email || undefined,
    created_at: row.created_at || new Date().toISOString(),
    resolved_at: row.resolved_at || undefined,
  };

  if (!rawReason.startsWith(ENVELOPE_PREFIX)) {
    return base;
  }

  try {
    const parsed = JSON.parse(rawReason.slice(ENVELOPE_PREFIX.length)) as StoredCritiqueEnvelope;
    return {
      ...base,
      reason: String(parsed.reason || '').trim() || rawReason,
      question_stem: parsed.question_stem,
      sub_question_id: parsed.sub_question_id,
      ai_verdict: parsed.ai_verdict,
      critique_accepted: parsed.critique_accepted,
      rule_category: parsed.rule_category,
      ai_headline: parsed.ai_headline,
      ai_analysis: parsed.ai_analysis,
      ai_reference: parsed.ai_reference,
      changes_summary: parsed.changes_summary,
      proposed_question: parsed.proposed_question ?? null,
      lesson_learned_rule: parsed.lesson_learned_rule,
      applied_fix: Boolean(parsed.applied_fix),
    };
  } catch {
    return base;
  }
}
