import { ProjectAnalysis, SessionReport, VivaTurn } from '../types/viva';

export function formatReportMarkdown(
  analysis: ProjectAnalysis,
  report: SessionReport,
  turns: VivaTurn[]
): string {
  const lines: string[] = [];

  lines.push(`# ISC Class 12 Viva Prep Report`);
  lines.push(`**Subject:** ${analysis.subject}`);
  lines.push(`**Project Topic:** ${analysis.topic}`);
  lines.push(`**Generated:** ${new Date(report.generatedAt).toLocaleString()}`);
  lines.push('');
  lines.push(`## Overall Readiness: ${report.readiness}`);
  lines.push(
    `**Total Score:** ${report.totalScore} / ${report.maxScore} (${report.percentage}%)`
  );
  lines.push(report.summaryNote);
  lines.push('');

  lines.push(`## Weak Syllabus Topics (Ranked)`);
  if (report.weakTopics.length === 0) {
    lines.push('- No major weak topics flagged.');
  } else {
    report.weakTopics.forEach((wt, i) => {
      lines.push(
        `${wt.rank || i + 1}. **${wt.topic}** (${wt.classLevel}) — Revise: ${wt.whatToRevise}`
      );
    });
  }
  lines.push('');

  lines.push(`## 5 Questions Most Likely in Your Real Viva`);
  report.likelyRealQuestions.forEach((q, idx) => {
    lines.push(`### ${idx + 1}. ${q.question}`);
    lines.push(`*Why an examiner asks this:* ${q.whyAsked}`);
    lines.push(`*Model 30–45s answer:* ${q.modelAnswer}`);
    lines.push('');
  });

  lines.push(`## Top 3 Speaking Habits to Fix`);
  report.worstSpeakingHabits.forEach((habit, idx) => {
    lines.push(`${idx + 1}. ${habit}`);
  });
  lines.push('');

  lines.push(`## Session Q&A Log`);
  turns.forEach((t) => {
    lines.push(
      `### Q${t.questionNumber} [${t.syllabusTag}] — ${t.feedback ? `${t.feedback.verdict} (${t.feedback.score}/5)` : t.answerOutcome}`
    );
    lines.push(`**Examiner:** ${t.question}`);
    lines.push(
      `**Your Answer:** ${t.userTranscript || `[${t.answerOutcome}]`}`
    );
    if (t.feedback) {
      lines.push(`- **Got right:** ${t.feedback.gotRight}`);
      lines.push(`- **Wrong / missing:** ${t.feedback.wrongOrMissing}`);
      lines.push(`- **Model answer:** ${t.feedback.modelAnswer}`);
      if (t.feedback.deliveryNote) {
        lines.push(`- **Delivery note:** ${t.feedback.deliveryNote}`);
      }
    }
    lines.push('');
  });

  return lines.join('\n');
}
