(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  const VALID_Q_TYPES = ['mcq', 'fill_blank', 'match', 'order', 'category_sort', 'read_aloud'];
  const VALID_MODULES = ['flashcards', 'games', 'speaking', 'assignments', 'reading', 'phonics', 'treasure_hunt'];

  function validatePack(pack) {
    const errors = [];
    if (!pack || typeof pack !== 'object') {
      return { valid: false, errors: ['Gói giáo trình phải là một đối tượng JSON hợp lệ.'] };
    }
    if (!pack.manifest || typeof pack.manifest !== 'object') {
      errors.push('Thiếu mục "manifest".');
    } else {
      if (!pack.manifest.id || typeof pack.manifest.id !== 'string') errors.push('manifest.id bắt buộc phải là chuỗi.');
      if (!pack.manifest.title || typeof pack.manifest.title !== 'string') errors.push('manifest.title bắt buộc phải là chuỗi.');
      if (!pack.manifest.language || !pack.manifest.language.target) errors.push('Thiếu manifest.language.target.');
      if (!Array.isArray(pack.manifest.modules)) {
        errors.push('manifest.modules phải là mảng.');
      } else {
        pack.manifest.modules.forEach(function (m) {
          if (VALID_MODULES.indexOf(m) < 0) errors.push('Module không hợp lệ: "' + m + '".');
        });
      }
    }

    if (!Array.isArray(pack.units) || pack.units.length === 0) {
      errors.push('Pack phải có ít nhất 1 Unit trong mảng "units".');
      return { valid: false, errors: errors };
    }

    const seenUnitIds = {};
    const seenItemIds = {};

    pack.units.forEach(function (u, ui) {
      const label = 'Unit #' + (ui + 1);
      if (!u.id || !u.title) {
        errors.push(label + ': thiếu id hoặc title.');
        return;
      }
      if (seenUnitIds[u.id]) errors.push(label + ': trùng unit id "' + u.id + '".');
      seenUnitIds[u.id] = true;

      (u.vocab || []).forEach(function (v, vi) {
        if (!v.id || !v.word || !v.meaning) {
          errors.push(u.id + ' vocab #' + (vi + 1) + ': thiếu id, word hoặc meaning.');
        } else if (seenItemIds[v.id]) {
          errors.push(u.id + ': trùng vocab id "' + v.id + '".');
        }
        if (v.id) seenItemIds[v.id] = true;
      });

      (u.phonics || []).forEach(function (p, pi) {
        if (!Array.isArray(p.pair) || p.pair.length !== 2) {
          errors.push(u.id + ' phonics #' + (pi + 1) + ': pair phải có đúng 2 âm.');
        }
        (p.items || []).forEach(function (it) {
          if (!it.word || (p.pair && p.pair.indexOf(it.sound) < 0)) {
            errors.push(u.id + ' phonics: từ "' + (it.word || '?') + '" có sound không khớp pair.');
          }
        });
      });

      (u.questions || []).forEach(function (q, qi) {
        validateQuestion(q, u.id + ' q#' + (qi + 1), seenItemIds, errors);
      });
    });

    (pack.reviews || []).forEach(function (r, ri) {
      if (!r.id || !r.title) errors.push('Review #' + (ri + 1) + ': thiếu id hoặc title.');
      (r.questions || []).forEach(function (q, qi) {
        validateQuestion(q, (r.id || 'review') + ' q#' + (qi + 1), seenItemIds, errors);
      });
    });

    return { valid: errors.length === 0, errors: errors };
  }

  function validateQuestion(q, label, seenIds, errors) {
    if (!q || !q.id || !q.type || !q.prompt) {
      errors.push(label + ': thiếu id, type hoặc prompt.');
      return;
    }
    if (seenIds[q.id]) errors.push(label + ': trùng question id "' + q.id + '".');
    seenIds[q.id] = true;
    if (VALID_Q_TYPES.indexOf(q.type) < 0) {
      errors.push(label + ': type "' + q.type + '" không hỗ trợ.');
      return;
    }
    if (q.type === 'mcq') {
      if (!Array.isArray(q.choices) || q.choices.length < 2) errors.push(label + ': mcq cần ít nhất 2 lựa chọn.');
      else if (q.choices.indexOf(q.answer) < 0) errors.push(label + ': answer "' + q.answer + '" không nằm trong choices.');
    } else if (q.type === 'fill_blank') {
      const hasAcc = (Array.isArray(q.accepted) && q.accepted.length > 0) || Boolean(q.answer);
      if (!hasAcc) errors.push(label + ': fill_blank cần answer hoặc accepted.');
    } else if (q.type === 'order') {
      if (!Array.isArray(q.tokens) || q.tokens.length < 2 || !q.answer) {
        errors.push(label + ': order cần tokens (>=2) và answer.');
      }
    } else if (q.type === 'match') {
      if (!Array.isArray(q.pairs) || q.pairs.length < 2) errors.push(label + ': match cần ít nhất 2 cặp.');
    } else if (q.type === 'category_sort') {
      if (!Array.isArray(q.categories) || q.categories.length < 2 || !Array.isArray(q.items) || q.items.length < 1) {
        errors.push(label + ': category_sort cần categories (>=2) và items.');
      }
    } else if (q.type === 'read_aloud') {
      if (!q.target && !q.answer) errors.push(label + ': read_aloud cần target hoặc answer.');
    }
  }

  // Browser-side CSV -> Pack converter (mirrors scripts/csv_to_pack.py)
  function csvToPack(csvText, meta) {
    const rows = TQ.utils.parseCSV(csvText);
    if (rows.length < 2) {
      return { pack: null, errors: ['File CSV trống hoặc thiếu dòng tiêu đề.'] };
    }
    const headers = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
    const col = function (r, name) {
      const idx = headers.indexOf(name);
      return idx >= 0 ? String(r[idx] || '').trim() : '';
    };

    const unitsMap = {};
    const errors = [];

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const lineNo = i + 1;
      const rowType = col(r, 'row_type').toLowerCase();
      if (!rowType) continue;
      const unitId = col(r, 'unit_id');
      const unitTitle = col(r, 'unit_title') || unitId;
      const itemId = col(r, 'item_id') || (unitId + '_' + rowType + '_' + lineNo);
      const groupOrType = col(r, 'group_or_type');
      const promptOrWord = col(r, 'prompt_or_word');
      const meaningOrChoices = col(r, 'meaning_or_choices');
      const answer = col(r, 'answer');
      const example = col(r, 'example_or_explanation');
      const points = Number(col(r, 'points')) || 1;

      if (!unitId) {
        errors.push('Dòng ' + lineNo + ': thiếu unit_id.');
        continue;
      }
      if (!unitsMap[unitId]) {
        unitsMap[unitId] = {
          id: unitId,
          title: unitTitle,
          shortTitle: unitId.toUpperCase(),
          icon: 'book',
          vocab: [],
          grammar: [],
          phonics: [],
          questions: [],
          speakingPrompts: []
        };
      }
      const u = unitsMap[unitId];

      if (rowType === 'vocab') {
        if (!promptOrWord || !meaningOrChoices) {
          errors.push('Dòng ' + lineNo + ': vocab cần prompt_or_word và meaning_or_choices.');
          continue;
        }
        u.vocab.push({
          id: itemId,
          word: promptOrWord,
          meaning: meaningOrChoices,
          group: groupOrType || 'Core',
          example: example,
          icon: promptOrWord
        });
      } else if (rowType === 'grammar') {
        u.grammar.push({ title: groupOrType || 'Ngữ pháp', pattern: promptOrWord, vi: meaningOrChoices, example: example });
      } else if (rowType === 'phonics') {
        const pair = groupOrType.split('|').map(function (x) { return x.trim(); }).filter(Boolean);
        const words = promptOrWord.split('|').map(function (x) { return x.trim(); }).filter(Boolean);
        const sounds = meaningOrChoices.split('|').map(function (x) { return x.trim(); }).filter(Boolean);
        if (pair.length !== 2 || words.length !== sounds.length) {
          errors.push('Dòng ' + lineNo + ': phonics cần 2 âm (a|b) và số từ khớp số sound.');
          continue;
        }
        u.phonics.push({
          id: itemId,
          pair: pair,
          items: words.map(function (w, idx) { return { word: w, sound: sounds[idx] }; })
        });
      } else if (rowType === 'question') {
        const qt = groupOrType.toLowerCase();
        if (VALID_Q_TYPES.indexOf(qt) < 0) {
          errors.push('Dòng ' + lineNo + ': loại câu hỏi "' + qt + '" không hợp lệ.');
          continue;
        }
        const q = { id: itemId, type: qt, prompt: promptOrWord, explain: example, points: points };
        if (qt === 'mcq') {
          q.choices = meaningOrChoices.split('|').map(function (x) { return x.trim(); }).filter(Boolean);
          q.answer = answer;
        } else if (qt === 'fill_blank') {
          q.accepted = answer.split('|').map(function (x) { return x.trim(); }).filter(Boolean);
          q.answer = q.accepted[0] || '';
          if (meaningOrChoices) q.hint = meaningOrChoices;
        } else if (qt === 'order') {
          q.tokens = meaningOrChoices.split('/').map(function (x) { return x.trim(); }).filter(Boolean);
          q.answer = answer;
        } else if (qt === 'match') {
          q.pairs = answer.split('|').map(function (p) {
            const idx = p.indexOf(':');
            return idx > 0 ? { left: p.slice(0, idx).trim(), right: p.slice(idx + 1).trim() } : null;
          }).filter(Boolean);
        } else if (qt === 'category_sort') {
          q.categories = meaningOrChoices.split('|').map(function (x) { return x.trim(); }).filter(Boolean);
          q.items = answer.split('|').map(function (p) {
            const idx = p.indexOf(':');
            return idx > 0 ? { text: p.slice(0, idx).trim(), category: p.slice(idx + 1).trim() } : null;
          }).filter(Boolean);
        } else if (qt === 'read_aloud') {
          q.target = answer || promptOrWord;
          q.answer = q.target;
        }
        u.questions.push(q);
      } else {
        errors.push('Dòng ' + lineNo + ': row_type "' + rowType + '" không hỗ trợ.');
      }
    }

    const pack = {
      manifest: {
        id: (meta && meta.id) || TQ.utils.uid('pack'),
        title: (meta && meta.title) || 'Giáo trình tùy chỉnh',
        subtitle: (meta && meta.subtitle) || 'Nhập từ bảng tính CSV',
        subject: (meta && meta.subject) || 'english',
        language: { target: (meta && meta.targetLang) || 'en-US', support: 'vi-VN' },
        modules: ['flashcards', 'games', 'speaking', 'assignments', 'phonics'],
        themeColor: '#0D9488',
        version: '1.0.0',
        licenseNotice: 'Nội dung tự biên soạn nhập qua CSV.'
      },
      units: Object.keys(unitsMap).map(function (k) { return unitsMap[k]; }),
      reviews: []
    };

    const check = validatePack(pack);
    return { pack: check.valid ? pack : null, errors: errors.concat(check.errors) };
  }

  TQ.validator = {
    validatePack: validatePack,
    csvToPack: csvToPack
  };
})(window);
