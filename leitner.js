(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});

  function ensurePackProgress(packId) {
    if (!TQ.state.progress) TQ.state.progress = {};
    if (!TQ.state.progress[packId]) {
      TQ.state.progress[packId] = {
        leitner: {},       // { [vocabId]: { box: 1|2|3, updatedAt, hits, misses } }
        retryQueue: [],    // [questionId, ...]
        unitLastStudy: {}, // { [unitId]: timestamp }
        stickers: {},      // { [unitId]: { vocab: bool, game: bool, speaking: bool } }
        reviewScores: {}   // { [reviewId]: bestScorePct }
      };
    }
    return TQ.state.progress[packId];
  }

  function touchUnit(packId, unitId) {
    const p = ensurePackProgress(packId);
    p.unitLastStudy[unitId] = Date.now();
    // Update streak
    const today = TQ.utils.todayKey();
    if (TQ.state.lastStudyDay !== today) {
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yKey = yesterdayDate.getFullYear() + '-' + String(yesterdayDate.getMonth() + 1).padStart(2, '0') + '-' + String(yesterdayDate.getDate()).padStart(2, '0');
      TQ.state.streak = TQ.state.lastStudyDay === yKey ? (TQ.state.streak || 0) + 1 : 1;
      TQ.state.lastStudyDay = today;
    }
    TQ.persist();
  }

  function earnSticker(packId, unitId, badge) {
    const p = ensurePackProgress(packId);
    if (!p.stickers[unitId]) p.stickers[unitId] = { vocab: false, game: false, speaking: false };
    const wasEarned = Boolean(p.stickers[unitId][badge]);
    p.stickers[unitId][badge] = true;
    touchUnit(packId, unitId);
    if (!wasEarned) {
      TQ.state.stars = (TQ.state.stars || 0) + 5;
      TQ.persist();
      TQ.utils.playSfx('star');
      TQ.utils.toast('Mở khóa huy hiệu mới (+5 ★)!', 'ok');
    }
  }

  function rateVocab(packId, unitId, vocabId, known) {
    const p = ensurePackProgress(packId);
    const cur = p.leitner[vocabId] || { box: 1, updatedAt: 0, hits: 0, misses: 0 };
    if (known) {
      cur.box = Math.min(3, cur.box + 1);
      cur.hits = (cur.hits || 0) + 1;
    } else {
      cur.box = 1;
      cur.misses = (cur.misses || 0) + 1;
    }
    cur.updatedAt = Date.now();
    p.leitner[vocabId] = cur;
    touchUnit(packId, unitId);
    return cur;
  }

  function getVocabBox(packId, vocabId) {
    const p = ensurePackProgress(packId);
    return (p.leitner[vocabId] && p.leitner[vocabId].box) || 1;
  }

  function pushRetryQuestion(packId, qid) {
    if (!qid) return;
    const p = ensurePackProgress(packId);
    if (p.retryQueue.indexOf(qid) < 0) {
      p.retryQueue.unshift(qid);
      if (p.retryQueue.length > 40) p.retryQueue.length = 40;
      TQ.persist();
    }
  }

  function clearRetryQuestion(packId, qid) {
    const p = ensurePackProgress(packId);
    p.retryQueue = p.retryQueue.filter(function (id) { return id !== qid; });
    TQ.persist();
  }

  function pushVocabToBox1(packId, vocabIds) {
    const p = ensurePackProgress(packId);
    (vocabIds || []).forEach(function (vid) {
      const cur = p.leitner[vid] || { box: 1, updatedAt: 0, hits: 0, misses: 0 };
      cur.box = 1;
      cur.misses = (cur.misses || 0) + 1;
      cur.updatedAt = Date.now();
      p.leitner[vid] = cur;
    });
    TQ.persist();
  }

  function needsReview(packId, unitId) {
    const p = ensurePackProgress(packId);
    const ts = p.unitLastStudy[unitId];
    if (!ts) return false;
    return TQ.utils.daysBetween(ts, Date.now()) >= 5;
  }

  function getUnitMasteryPct(pack, unit) {
    const p = ensurePackProgress(pack.manifest.id);
    const total = (unit.vocab || []).length;
    if (!total) {
      const st = p.stickers[unit.id] || {};
      return Math.round(((st.game ? 1 : 0) + (st.speaking ? 1 : 0)) / 2 * 100);
    }
    let score = 0;
    unit.vocab.forEach(function (v) {
      const box = (p.leitner[v.id] && p.leitner[v.id].box) || 0;
      if (box === 3) score += 1;
      else if (box === 2) score += 0.6;
      else if (p.leitner[v.id]) score += 0.25;
    });
    return Math.min(100, Math.round((score / total) * 100));
  }

  // Generate 3–5 item 90-second Spiral Review Warm-up
  function buildWarmup(pack, maxItems) {
    const limit = maxItems || 5;
    const p = ensurePackProgress(pack.manifest.id);
    const items = [];
    const usedIds = {};

    // 1. Pull from Retry Queue (previously missed questions)
    for (let i = 0; i < p.retryQueue.length && items.length < 2; i++) {
      const q = TQ.packs.findQuestion(pack, p.retryQueue[i]);
      if (q && (q.type === 'mcq' || q.type === 'fill_blank')) {
        items.push({ source: 'retry', label: 'Câu từng sai', question: q });
        usedIds[q.id] = true;
      }
    }

    // 2. Pull Box 1 ("Chưa nhớ") vocab items and turn into quick MCQ
    const allVocab = [];
    (pack.units || []).forEach(function (u) {
      (u.vocab || []).forEach(function (v) {
        allVocab.push({ v: v, unitId: u.id, unitTitle: u.shortTitle || u.title });
      });
    });

    const box1 = allVocab.filter(function (entry) {
      const rec = p.leitner[entry.v.id];
      return rec && rec.box === 1;
    });
    const shuffledBox1 = TQ.utils.shuffle(box1);
    for (let i = 0; i < shuffledBox1.length && items.length < limit - 1; i++) {
      const entry = shuffledBox1[i];
      const distractors = TQ.utils.shuffle(
        allVocab.filter(function (o) { return o.v.id !== entry.v.id && o.v.meaning !== entry.v.meaning; })
      ).slice(0, 3).map(function (o) { return o.v.meaning; });
      if (distractors.length >= 2) {
        const q = {
          id: 'warm_' + entry.v.id,
          type: 'mcq',
          prompt: 'Nghĩa của từ "' + entry.v.word + '" là gì?',
          choices: TQ.utils.shuffle([entry.v.meaning].concat(distractors)),
          answer: entry.v.meaning,
          explain: entry.v.example || (entry.v.word + ' = ' + entry.v.meaning),
          _vocabId: entry.v.id,
          _unitId: entry.unitId
        };
        items.push({ source: 'box1', label: 'Thẻ Hộp 1 • ' + entry.unitTitle, question: q });
      }
    }

    // 3. Fill remaining with questions from previously studied or early units
    const allQs = TQ.utils.shuffle(
      TQ.packs.getAllQuestions(pack).filter(function (q) {
        return !usedIds[q.id] && (q.type === 'mcq' || q.type === 'fill_blank');
      })
    );
    for (let i = 0; i < allQs.length && items.length < limit; i++) {
      items.push({ source: 'spiral', label: 'Nhắc bài cũ • ' + (allQs[i]._unitTitle || ''), question: allQs[i] });
    }

    return items.slice(0, limit);
  }

  TQ.leitner = {
    ensurePackProgress: ensurePackProgress,
    touchUnit: touchUnit,
    earnSticker: earnSticker,
    rateVocab: rateVocab,
    getVocabBox: getVocabBox,
    pushRetryQuestion: pushRetryQuestion,
    clearRetryQuestion: clearRetryQuestion,
    pushVocabToBox1: pushVocabToBox1,
    needsReview: needsReview,
    getUnitMasteryPct: getUnitMasteryPct,
    buildWarmup: buildWarmup
  };
})(window);
