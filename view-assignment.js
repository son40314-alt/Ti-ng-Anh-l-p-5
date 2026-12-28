(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  TQ.views = TQ.views || {};

  function resolveQuestions(assignment) {
    const pack = TQ.packs.get(assignment.packId) || TQ.packs.getActive();
    const list = [];
    (assignment.itemRefs || []).forEach(function (ref) {
      if (typeof ref === 'string') {
        const q = TQ.packs.findQuestion(pack, ref);
        if (q) list.push(q);
      } else if (ref && ref.custom && ref.question) {
        list.push(ref.question);
      }
    });
    return { pack: pack, questions: list };
  }

  TQ.views.assignment = function (container) {
    const esc = TQ.utils.escapeHtml;
    const hw = TQ.state.activeAssignment;

    if (!hw) {
      container.innerHTML =
        '<div class="card" style="max-width:680px;margin:0 auto;">' +
          '<h2>📝 Chưa có bài tập nào được mở</h2>' +
          '<p class="muted">Dán link bài tập (hoặc mã giao bài bắt đầu bằng <code>TQA:</code>) do giáo viên gửi qua Zalo, hoặc tải file <code>.json</code> bài tập vào đây:</p>' +
          '<textarea id="hw-paste" class="input" style="width:100%;" placeholder="Dán link ?assign=... hoặc mã TQA:..."></textarea>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">' +
            '<button type="button" class="btn btn-primary" id="hw-load-code">Mở bài tập</button>' +
            '<label class="btn btn-outline" style="cursor:pointer;">📂 Tải file .json<input type="file" id="hw-file" accept=".json" class="hidden" /></label>' +
            '<button type="button" class="btn btn-outline" id="hw-go-builder">🎓 Tự tạo bài trong Góc giáo viên</button>' +
          '</div>' +
        '</div>';

      container.querySelector('#hw-load-code').onclick = function () {
        const raw = container.querySelector('#hw-paste').value.trim();
        if (!raw) return;
        try {
          const obj = TQ.utils.decodePayload(raw);
          if (!obj || obj.kind !== 'assignment') throw new Error('Mã không phải là bài tập giao về.');
          TQ.state.activeAssignment = obj;
          TQ.persist();
          TQ.syncTopbar();
          TQ.views.assignment(container);
        } catch (e) {
          TQ.utils.toast('Mã hoặc link bài tập không hợp lệ.', 'err');
        }
      };

      container.querySelector('#hw-file').onchange = function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        file.text().then(function (txt) {
          try {
            const obj = JSON.parse(txt);
            if (!obj || obj.kind !== 'assignment') throw new Error('invalid');
            TQ.state.activeAssignment = obj;
            TQ.persist();
            TQ.syncTopbar();
            TQ.views.assignment(container);
          } catch (err) {
            TQ.utils.toast('File JSON không đúng định dạng bài tập.', 'err');
          }
        });
      };

      container.querySelector('#hw-go-builder').onclick = function () {
        TQ.routeParams = { teacherTab: 'builder' };
        TQ.navigate('teacher');
      };
      return;
    }

    const resolved = resolveQuestions(hw);
    const pack = resolved.pack;
    const questions = resolved.questions;

    if (!questions.length) {
      container.innerHTML = '<div class="card"><h3>Không tìm thấy câu hỏi của bài tập này</h3><p class="muted">Hãy chắc chắn giáo trình <strong>' + esc(hw.packId) + '</strong> đã được nhập vào máy.</p><button type="button" class="btn btn-outline" id="hw-clear">Đóng bài tập</button></div>';
      container.querySelector('#hw-clear').onclick = function () {
        TQ.state.activeAssignment = null;
        TQ.persist();
        TQ.syncTopbar();
        TQ.views.assignment(container);
      };
      return;
    }

    const draft = TQ.state.drafts[hw.id] || {
      studentName: TQ.state.studentName || '',
      responses: {},
      startedAt: Date.now()
    };
    let submittedResult = null;
    const matchSel = {}; // per-question currently selected left item

    function saveDraft() {
      draft.updatedAt = Date.now();
      TQ.state.drafts[hw.id] = draft;
      if (draft.studentName) TQ.state.studentName = draft.studentName;
      TQ.persist();
    }

    function countAnswered() {
      let c = 0;
      questions.forEach(function (q) {
        const r = draft.responses[q.id];
        if (!r) return;
        if (q.type === 'mcq' || q.type === 'fill_blank' || q.type === 'order') {
          if (String(r.value || '').trim() !== '') c++;
        } else if (q.type === 'match' || q.type === 'category_sort') {
          if (r.map && Object.keys(r.map).length > 0) c++;
        } else if (q.type === 'read_aloud') {
          if (r.spokenText || (r.selfCheck && r.selfCheck.some(Boolean))) c++;
        }
      });
      return c;
    }

    function render() {
      if (submittedResult) {
        const sub = submittedResult.submission;
        const code = 'TQS:' + TQ.utils.encodePayload(sub);
        const base = global.location.href.split('?')[0].split('#')[0];
        const submitUrl = base + '?submit=' + TQ.utils.encodePayload(sub) + '#/teacher';
        const totals = TQ.grader.computeTotals(sub, hw.scale || 10);

        let revealHtml = '';
        if (hw.revealAnswers) {
          revealHtml = '<div class="card-flat" style="margin-top:14px;">' +
            '<strong>Điểm tự chấm sơ bộ: ' + totals.scaled + '/' + totals.scale + '</strong> (câu luyện nói cần giáo viên duyệt thêm).' +
            '<div style="margin-top:8px;">' +
              questions.map(function (q, i) {
                const a = sub.answers[i];
                const ok = a.autoScore >= a.maxScore;
                return '<div class="small" style="margin-bottom:4px;">' + (ok ? '✅' : '⚠️') + ' Câu ' + (i + 1) + ': ' + esc(q.prompt) + ' — Đáp án mẫu: <strong>' + esc(q.answer || q.target || '') + '</strong></div>';
              }).join('') +
            '</div>' +
          '</div>';
        }

        container.innerHTML =
          '<div class="card" style="max-width:740px;margin:0 auto;">' +
            '<h2>🎉 Đã nộp bài thành công!</h2>' +
            '<p class="muted">Bé gửi <strong>mã kết quả</strong> hoặc <strong>link nộp bài</strong> bên dưới qua Zalo cho giáo viên chấm nhé (không cần Gmail).</p>' +
            revealHtml +
            '<div style="margin-top:14px;">' +
              '<label class="small muted" style="font-weight:800;">Mã kết quả gửi Zalo:</label>' +
              '<div class="code-box" id="sub-code">' + esc(code) + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">' +
              '<button type="button" class="btn btn-primary" id="btn-copy-code">📋 Copy mã kết quả</button>' +
              '<button type="button" class="btn btn-accent" id="btn-copy-url">🔗 Copy link nộp bài</button>' +
              '<button type="button" class="btn btn-outline" id="btn-dl-sub">⬇️ Tải file .json</button>' +
              '<button type="button" class="btn btn-outline" id="btn-open-grade-here">🎓 Xem trong Góc chấm bài</button>' +
            '</div>' +
            '<div style="margin-top:14px;">' +
              '<button type="button" class="btn btn-outline btn-sm" id="btn-done-hw">← Quay về bản đồ</button>' +
            '</div>' +
          '</div>';

        container.querySelector('#btn-copy-code').onclick = function () {
          TQ.utils.copyText(code).then(function () { TQ.utils.toast('Đã copy mã kết quả!', 'ok'); });
        };
        container.querySelector('#btn-copy-url').onclick = function () {
          TQ.utils.copyText(submitUrl).then(function () { TQ.utils.toast('Đã copy link nộp bài!', 'ok'); });
        };
        container.querySelector('#btn-dl-sub').onclick = function () {
          TQ.utils.downloadFile('nop-bai-' + (sub.studentName || 'hoc-sinh').replace(/\s+/g, '-') + '.json', JSON.stringify(sub, null, 2), 'application/json');
        };
        container.querySelector('#btn-open-grade-here').onclick = function () {
          TQ.state.submissions.unshift(sub);
          TQ.persist();
          TQ.routeParams = { teacherTab: 'grading', submissionId: sub.id };
          TQ.navigate('teacher');
        };
        container.querySelector('#btn-done-hw').onclick = function () {
          TQ.navigate('home');
        };
        return;
      }

      const answered = countAnswered();
      const showHints = hw.showViHints !== false;

      const qBlocks = questions.map(function (q, idx) {
        const resp = draft.responses[q.id] || {};
        let body = '';

        if (q.type === 'mcq') {
          body = '<div class="bubble-grid">' +
            (q.choices || []).map(function (c) {
              return '<button type="button" class="choice-btn' + (resp.value === c ? ' selected' : '') + '" data-q="' + esc(q.id) + '" data-mcq="' + esc(c) + '">' + esc(c) + '</button>';
            }).join('') +
            '</div>';
        } else if (q.type === 'fill_blank') {
          body = '<input type="text" class="input" style="width:100%;max-width:420px;margin-top:8px;" data-fill="' + esc(q.id) + '" value="' + esc(resp.value || '') + '" placeholder="Gõ câu trả lời..." />' +
            (showHints && q.hint ? '<div class="small muted" style="margin-top:4px;">Gợi ý: ' + esc(q.hint) + '</div>' : '');
        } else if (q.type === 'order') {
          const picked = Array.isArray(resp.tokens) ? resp.tokens : [];
          const bank = (q.tokens || []).map(function (t, ti) { return { id: ti, text: t }; });
          body =
            '<div class="train-track" style="margin-top:8px;">' +
              (picked.length
                ? picked.map(function (p, pos) { return '<button type="button" class="word-tile" data-ord-rm="' + esc(q.id) + '" data-pos="' + pos + '">' + esc(p.text) + '</button>'; }).join('')
                : '<span class="small muted">Chạm các từ bên dưới để xếp thành câu...</span>') +
            '</div>' +
            '<div class="word-bank" style="margin-top:8px;">' +
              bank.map(function (b) {
                const used = picked.some(function (p) { return p.id === b.id; });
                return '<button type="button" class="word-tile' + (used ? ' used' : '') + '" data-ord-add="' + esc(q.id) + '" data-tid="' + b.id + '" data-text="' + esc(b.text) + '"' + (used ? ' disabled' : '') + '>' + esc(b.text) + '</button>';
              }).join('') +
            '</div>';
        } else if (q.type === 'match') {
          const uMap = resp.map || {};
          const leftSel = matchSel[q.id] || '';
          const rights = (q.pairs || []).map(function (p) { return p.right; }).sort(function (a, b) { return String(a).localeCompare(String(b), 'vi'); });
          body =
            '<div class="small muted" style="margin-top:6px;">Chọn một mục cột trái, sau đó chọn đáp án tương ứng bên phải.</div>' +
            '<div class="match-grid">' +
              '<div style="display:flex;flex-direction:column;gap:8px;">' +
                (q.pairs || []).map(function (p) {
                  const chosen = uMap[p.left];
                  return '<button type="button" class="match-item' + (leftSel === p.left ? ' selected' : chosen ? ' paired' : '') + '" data-ml="' + esc(q.id) + '" data-left="' + esc(p.left) + '">' +
                    esc(p.left) + (chosen ? ' → ' + esc(chosen) : '') +
                  '</button>';
                }).join('') +
              '</div>' +
              '<div style="display:flex;flex-direction:column;gap:8px;">' +
                rights.map(function (r) {
                  return '<button type="button" class="match-item" data-mr="' + esc(q.id) + '" data-right="' + esc(r) + '">' + esc(r) + '</button>';
                }).join('') +
              '</div>' +
            '</div>';
        } else if (q.type === 'category_sort') {
          const uMap = resp.map || {};
          body = '<div style="display:grid;gap:8px;margin-top:8px;">' +
            (q.items || []).map(function (it) {
              const curCat = uMap[it.text] || '';
              return '<div class="card-flat" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
                '<strong>' + esc(it.text) + '</strong>' +
                '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                  (q.categories || []).map(function (cat) {
                    return '<button type="button" class="btn btn-sm ' + (curCat === cat ? 'btn-primary' : 'btn-outline') + '" data-cs-q="' + esc(q.id) + '" data-cs-item="' + esc(it.text) + '" data-cs-cat="' + esc(cat) + '">' + esc(cat) + '</button>';
                  }).join('') +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>';
        } else if (q.type === 'read_aloud') {
          const target = q.target || q.answer || q.prompt;
          const sc = resp.selfCheck || [false, false, false];
          body =
            '<div style="font-size:1.25rem;font-weight:800;color:var(--brand-dark);margin:8px 0;">' + esc(target) + '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
              '<button type="button" class="btn btn-outline btn-sm" data-ra-say="' + esc(target) + '">🔊 Nghe mẫu</button>' +
              (TQ.speaking.supportsRecognition()
                ? '<button type="button" class="btn btn-primary btn-sm" data-ra-recog="' + esc(q.id) + '" data-target="' + esc(target) + '">🗣️ Đọc để nhận diện</button>'
                : '') +
            '</div>' +
            (resp.spokenText ? '<div class="tag tag-green">Đã thu: "' + esc(resp.spokenText) + '"</div>' : '') +
            '<div class="self-check-list">' +
              ['Đọc rõ ràng', 'Đọc đủ từ', 'Đọc tự tin'].map(function (lbl, ci) {
                return '<label class="check-row"><input type="checkbox" data-ra-chk="' + esc(q.id) + '" data-ci="' + ci + '"' + (sc[ci] ? ' checked' : '') + ' /> ' + lbl + '</label>';
              }).join('') +
            '</div>';
        }

        return (
          '<article class="card" style="margin-bottom:14px;">' +
            '<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
              '<span class="tag">Câu ' + (idx + 1) + '</span>' +
              '<span class="small muted">' + (Number(q.points) || 1) + ' điểm</span>' +
            '</div>' +
            '<p style="font-size:1.08rem;font-weight:800;margin:4px 0;">' + esc(q.prompt) + '</p>' +
            body +
          '</article>'
        );
      }).join('');

      container.innerHTML =
        '<div style="max-width:820px;margin:0 auto;">' +
          '<div class="card" style="margin-bottom:16px;">' +
            '<div class="section-header" style="margin-bottom:8px;">' +
              '<h2>📝 ' + esc(hw.title || 'Phiếu bài tập') + '</h2>' +
              '<button type="button" class="btn btn-outline btn-sm" id="hw-exit">Đổi bài khác</button>' +
            '</div>' +
            '<div class="small muted" style="margin-bottom:10px;">' +
              'Giáo trình: <strong>' + esc(pack ? pack.manifest.title : hw.packId) + '</strong>' +
              (hw.due ? ' • Hạn nộp: ' + esc(hw.due) : '') +
              ' • Đã lưu nháp tự động • Đã làm: <strong>' + answered + '/' + questions.length + '</strong>' +
            '</div>' +
            '<div class="progress-bar" style="margin-bottom:12px;"><div class="progress-fill" style="width:' + Math.round((answered / questions.length) * 100) + '%;"></div></div>' +
            '<div class="field" style="max-width:320px;">' +
              '<label for="hw-student-name">Tên học sinh</label>' +
              '<input type="text" class="input" id="hw-student-name" value="' + esc(draft.studentName) + '" placeholder="Ví dụ: Bảo An - Lớp 5A" />' +
            '</div>' +
          '</div>' +
          qBlocks +
          '<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">' +
            '<span class="small muted">Kiểm tra lại các câu trước khi nộp nhé.</span>' +
            '<button type="button" class="btn btn-success" id="hw-submit-btn">✓ Nộp bài tập</button>' +
          '</div>' +
        '</div>';

      container.querySelector('#hw-exit').onclick = function () {
        TQ.state.activeAssignment = null;
        TQ.persist();
        TQ.syncTopbar();
        TQ.views.assignment(container);
      };

      const nameInp = container.querySelector('#hw-student-name');
      nameInp.oninput = function () {
        draft.studentName = nameInp.value;
        saveDraft();
      };

      container.querySelectorAll('[data-mcq]').forEach(function (b) {
        b.onclick = function () {
          draft.responses[b.getAttribute('data-q')] = { value: b.getAttribute('data-mcq') };
          saveDraft();
          render();
        };
      });

      container.querySelectorAll('[data-fill]').forEach(function (inp) {
        inp.oninput = function () {
          draft.responses[inp.getAttribute('data-fill')] = { value: inp.value };
          saveDraft();
        };
      });

      container.querySelectorAll('[data-ord-add]').forEach(function (b) {
        b.onclick = function () {
          const qid = b.getAttribute('data-ord-add');
          const cur = draft.responses[qid] || { tokens: [], value: '' };
          cur.tokens = (cur.tokens || []).concat([{ id: Number(b.getAttribute('data-tid')), text: b.getAttribute('data-text') }]);
          cur.value = cur.tokens.map(function (t) { return t.text; }).join(' ');
          draft.responses[qid] = cur;
          saveDraft();
          render();
        };
      });

      container.querySelectorAll('[data-ord-rm]').forEach(function (b) {
        b.onclick = function () {
          const qid = b.getAttribute('data-ord-rm');
          const cur = draft.responses[qid] || { tokens: [], value: '' };
          cur.tokens.splice(Number(b.getAttribute('data-pos')), 1);
          cur.value = cur.tokens.map(function (t) { return t.text; }).join(' ');
          draft.responses[qid] = cur;
          saveDraft();
          render();
        };
      });

      container.querySelectorAll('[data-ml]').forEach(function (b) {
        b.onclick = function () {
          matchSel[b.getAttribute('data-ml')] = b.getAttribute('data-left');
          render();
        };
      });
      container.querySelectorAll('[data-mr]').forEach(function (b) {
        b.onclick = function () {
          const qid = b.getAttribute('data-mr');
          const left = matchSel[qid];
          if (!left) { TQ.utils.toast('Hãy chọn 1 mục ở cột trái trước.'); return; }
          const cur = draft.responses[qid] || { map: {} };
          cur.map = Object.assign({}, cur.map);
          cur.map[left] = b.getAttribute('data-right');
          draft.responses[qid] = cur;
          delete matchSel[qid];
          saveDraft();
          render();
        };
      });

      container.querySelectorAll('[data-cs-q]').forEach(function (b) {
        b.onclick = function () {
          const qid = b.getAttribute('data-cs-q');
          const cur = draft.responses[qid] || { map: {} };
          cur.map = Object.assign({}, cur.map);
          cur.map[b.getAttribute('data-cs-item')] = b.getAttribute('data-cs-cat');
          draft.responses[qid] = cur;
          saveDraft();
          render();
        };
      });

      container.querySelectorAll('[data-ra-say]').forEach(function (b) {
        b.onclick = function () {
          TQ.speaking.speak(b.getAttribute('data-ra-say'), 0.9, pack ? pack.manifest.language.target : 'en-US');
        };
      });

      container.querySelectorAll('[data-ra-recog]').forEach(function (b) {
        b.onclick = function () {
          const qid = b.getAttribute('data-ra-recog');
          TQ.utils.toast('Đang nghe bé đọc...');
          TQ.speaking.listenOnce({
            lang: pack ? pack.manifest.language.target : 'en-US',
            onResult: function (txt) {
              const cur = draft.responses[qid] || {};
              cur.spokenText = txt;
              draft.responses[qid] = cur;
              saveDraft();
              render();
            },
            onError: function () { TQ.utils.toast('Không nhận diện được giọng, hãy tick tự đánh giá.', 'err'); }
          });
        };
      });

      container.querySelectorAll('[data-ra-chk]').forEach(function (chk) {
        chk.onchange = function () {
          const qid = chk.getAttribute('data-ra-chk');
          const cur = draft.responses[qid] || { selfCheck: [false, false, false] };
          cur.selfCheck = (cur.selfCheck || [false, false, false]).slice();
          cur.selfCheck[Number(chk.getAttribute('data-ci'))] = chk.checked;
          draft.responses[qid] = cur;
          saveDraft();
        };
      });

      container.querySelector('#hw-submit-btn').onclick = function () {
        if (!draft.studentName.trim()) {
          TQ.utils.toast('Hãy điền tên học sinh trước khi nộp nhé.', 'err');
          nameInp.focus();
          return;
        }
        const answers = questions.map(function (q) {
          const resp = draft.responses[q.id] || {};
          const graded = TQ.grader.gradeQuestion(q, resp);
          let displayVal = '';
          if (q.type === 'match' || q.type === 'category_sort') {
            displayVal = JSON.stringify(resp.map || {});
          } else if (q.type === 'read_aloud') {
            displayVal = resp.spokenText || ('Tự đánh giá: ' + (resp.selfCheck || []).filter(Boolean).length + '/3');
          } else {
            displayVal = String(resp.value || '');
          }
          return {
            qid: q.id,
            prompt: q.prompt,
            expected: q.answer || q.target || (q.pairs ? JSON.stringify(q.pairs) : '') || (q.items ? JSON.stringify(q.items) : ''),
            type: q.type,
            val: displayVal,
            spokenText: resp.spokenText || '',
            selfCheck: resp.selfCheck || [],
            autoScore: graded.autoScore,
            maxScore: graded.maxScore,
            needsReview: graded.needsReview,
            overrideScore: null,
            teacherNote: ''
          };
        });

        const submission = {
          v: 1,
          kind: 'submission',
          id: TQ.utils.uid('sub'),
          assignId: hw.id,
          packId: hw.packId,
          title: hw.title || 'Phiếu bài tập',
          scale: hw.scale || 10,
          studentName: draft.studentName.trim(),
          submittedAt: new Date().toISOString(),
          durationSec: Math.round((Date.now() - (draft.startedAt || Date.now())) / 1000),
          answers: answers,
          teacherComment: ''
        };

        delete TQ.state.drafts[hw.id];
        TQ.state.stars = (TQ.state.stars || 0) + 5;
        TQ.persist();
        TQ.syncTopbar();
        TQ.utils.playSfx('star');
        submittedResult = { submission: submission };
        render();
      };
    }

    render();
  };
})(window);
