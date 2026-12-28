(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});

  const QUICK_FEEDBACK_CHIPS = [
    'Làm tốt lắm, phát huy nhé!',
    'Nhớ thêm -s/-es với he/she/it.',
    'Kiểm tra lại thì quá khứ đơn (V2/V-ed).',
    'Chú ý viết hoa đầu câu và dấu chấm.',
    'Cần đọc chậm và rõ âm cuối hơn.',
    'Ôn lại các từ trong Hộp 1 Flashcard.'
  ];

  function gradeQuestion(question, response) {
    const maxScore = Number(question.points) || 1;
    const norm = TQ.utils.normalizeText;

    if (question.type === 'mcq') {
      const val = String((response && response.value) || '').trim();
      const ok = val !== '' && norm(val) === norm(question.answer);
      return { autoScore: ok ? maxScore : 0, maxScore: maxScore, isCorrect: ok, needsReview: false };
    }

    if (question.type === 'fill_blank') {
      const val = String((response && response.value) || '').trim();
      const accepted = (Array.isArray(question.accepted) && question.accepted.length ? question.accepted : [question.answer]);
      const ok = val !== '' && accepted.some(function (a) { return norm(val) === norm(a); });
      return { autoScore: ok ? maxScore : 0, maxScore: maxScore, isCorrect: ok, needsReview: false };
    }

    if (question.type === 'order') {
      const val = String((response && response.value) || '').trim();
      const ok = val !== '' && norm(val) === norm(question.answer);
      return { autoScore: ok ? maxScore : 0, maxScore: maxScore, isCorrect: ok, needsReview: false };
    }

    if (question.type === 'match') {
      const pairs = question.pairs || [];
      const userMap = (response && response.map) || {};
      let correct = 0;
      pairs.forEach(function (pair) {
        if (norm(userMap[pair.left]) === norm(pair.right)) correct++;
      });
      const ratio = pairs.length ? correct / pairs.length : 0;
      return {
        autoScore: Math.round(ratio * maxScore * 100) / 100,
        maxScore: maxScore,
        isCorrect: correct === pairs.length && pairs.length > 0,
        needsReview: false
      };
    }

    if (question.type === 'category_sort') {
      const items = question.items || [];
      const userMap = (response && response.map) || {};
      let correct = 0;
      items.forEach(function (it) {
        if (norm(userMap[it.text]) === norm(it.category)) correct++;
      });
      const ratio = items.length ? correct / items.length : 0;
      return {
        autoScore: Math.round(ratio * maxScore * 100) / 100,
        maxScore: maxScore,
        isCorrect: correct === items.length && items.length > 0,
        needsReview: false
      };
    }

    if (question.type === 'read_aloud') {
      const target = question.target || question.answer || question.prompt;
      const spoken = (response && response.spokenText) || '';
      const selfChecks = (response && response.selfCheck) || [];
      let autoScore = 0;
      let needsReview = true;
      if (spoken) {
        const cmp = TQ.utils.compareSpeech(target, spoken);
        autoScore = Math.round((cmp.accuracy / 100) * maxScore * 100) / 100;
        needsReview = cmp.accuracy < 80;
      } else if (selfChecks.length > 0) {
        autoScore = Math.round((selfChecks.filter(Boolean).length / 3) * maxScore * 100) / 100;
        needsReview = true;
      }
      return {
        autoScore: autoScore,
        maxScore: maxScore,
        isCorrect: autoScore >= maxScore * 0.8,
        needsReview: needsReview
      };
    }

    return { autoScore: 0, maxScore: maxScore, isCorrect: false, needsReview: true };
  }

  function computeTotals(submission, scale) {
    const targetScale = Number(scale) || 10;
    let raw = 0;
    let max = 0;
    (submission.answers || []).forEach(function (a) {
      const score = typeof a.overrideScore === 'number' ? a.overrideScore : (Number(a.autoScore) || 0);
      raw += score;
      max += Number(a.maxScore) || 1;
    });
    const scaled = max > 0 ? Math.round((raw / max) * targetScale * 10) / 10 : 0;
    return { raw: Math.round(raw * 100) / 100, max: Math.round(max * 100) / 100, scaled: scaled, scale: targetScale };
  }

  function formatZaloReport(submission) {
    const totals = computeTotals(submission, submission.scale || 10);
    const wrongCount = (submission.answers || []).filter(function (a) {
      const sc = typeof a.overrideScore === 'number' ? a.overrideScore : a.autoScore;
      return sc < a.maxScore;
    }).length;

    const lines = [
      'KẾT QUẢ BÀI TẬP: ' + (submission.title || submission.assignId),
      'Học sinh: ' + (submission.studentName || 'Chưa ghi tên'),
      'Điểm: ' + totals.scaled + '/' + totals.scale + ' (' + totals.raw + '/' + totals.max + ' điểm gốc)',
      'Số câu cần xem lại: ' + wrongCount + '/' + (submission.answers || []).length
    ];
    if (submission.teacherComment) {
      lines.push('Nhận xét của gia sư: ' + submission.teacherComment);
    }
    const perQ = (submission.answers || []).filter(function (a) { return a.teacherNote; });
    if (perQ.length > 0) {
      lines.push('Lưu ý từng câu:');
      perQ.forEach(function (a, idx) {
        lines.push('- Câu ' + (idx + 1) + ' (' + a.qid + '): ' + a.teacherNote);
      });
    }
    return lines.join('\n');
  }

  function exportSubmissionsCSV(submissions) {
    const headers = ['Ma bai nop', 'Ma de', 'Ten phieu', 'Hoc sinh', 'Ngay nop', 'Diem goc', 'Toi da', 'Thang diem', 'Nhan xet'];
    const rows = submissions.map(function (s) {
      const t = computeTotals(s, s.scale || 10);
      return [
        s.id,
        s.assignId,
        s.title || '',
        s.studentName || '',
        TQ.utils.formatDate(s.submittedAt),
        t.raw,
        t.max,
        t.scaled + '/' + t.scale,
        s.teacherComment || ''
      ];
    });
    return TQ.utils.toCSV(headers, rows);
  }

  TQ.grader = {
    QUICK_FEEDBACK_CHIPS: QUICK_FEEDBACK_CHIPS,
    gradeQuestion: gradeQuestion,
    computeTotals: computeTotals,
    formatZaloReport: formatZaloReport,
    exportSubmissionsCSV: exportSubmissionsCSV
  };
})(window);
