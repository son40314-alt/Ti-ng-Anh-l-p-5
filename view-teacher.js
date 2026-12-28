(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  TQ.views = TQ.views || {};
  let pinUnlocked = false;

  TQ.views.teacher = function (container) {
    const esc = TQ.utils.escapeHtml;
    const params = TQ.routeParams || {};
    TQ.routeParams = {};

    const pin = (TQ.state.settings && TQ.state.settings.teacherPin) || '';
    if (pin && !pinUnlocked) {
      container.innerHTML =
        '<div class="card" style="max-width:420px;margin:24px auto;text-align:center;">' +
          '<h2>🔒 Góc giáo viên / phụ huynh</h2>' +
          '<p class="muted small">Nhập mã PIN đã đặt để tiếp tục.</p>' +
          '<input type="password" class="input" id="pin-input" style="width:100%;text-align:center;margin:10px 0;" placeholder="Mã PIN..." />' +
          '<button type="button" class="btn btn-primary" id="pin-ok" style="width:100%;">Mở khóa</button>' +
        '</div>';
      const inp = container.querySelector('#pin-input');
      container.querySelector('#pin-ok').onclick = function () {
        if (inp.value === pin) {
          pinUnlocked = true;
          TQ.views.teacher(container);
        } else {
          TQ.utils.toast('Mã PIN chưa đúng.', 'err');
        }
      };
      return;
    }

    let tab = params.teacherTab || 'builder';
    let selectedSubId = params.submissionId || (TQ.state.submissions[0] ? TQ.state.submissions[0].id : '');
    let builderSelectedQids = {};
    let builderCustomQs = [];
    let generatedAssign = null;
    let builderDraft = { title: '', due: '', scale: 10, showViHints: true, revealAnswers: false };

    function render() {
      container.innerHTML =
        '<div class="section-header">' +
          '<h2>🎓 Góc giáo viên / phụ huynh</h2>' +
          '<button type="button" class="btn btn-outline btn-sm" id="tc-back">← Về bản đồ học sinh</button>' +
        '</div>' +
        '<div class="subtabs">' +
          '<button type="button" class="subtab-btn' + (tab === 'builder' ? ' active' : '') + '" data-tab="builder">1. Tạo &amp; Giao bài</button>' +
          '<button type="button" class="subtab-btn' + (tab === 'grading' ? ' active' : '') + '" data-tab="grading">2. Kiểm tra &amp; Chấm bài (' + TQ.state.submissions.length + ')</button>' +
          '<button type="button" class="subtab-btn' + (tab === 'packs' ? ' active' : '') + '" data-tab="packs">3. Quản lý giáo trình</button>' +
          '<button type="button" class="subtab-btn' + (tab === 'settings' ? ' active' : '') + '" data-tab="settings">4. Lưu trữ &amp; Cài đặt</button>' +
        '</div>' +
        '<div id="tc-body"></div>';

      container.querySelector('#tc-back').onclick = function () { TQ.navigate('home'); };
      container.querySelectorAll('[data-tab]').forEach(function (b) {
        b.onclick = function () { tab = b.getAttribute('data-tab'); render(); };
      });

      const body = container.querySelector('#tc-body');
      if (tab === 'builder') renderBuilder(body);
      else if (tab === 'grading') renderGrading(body);
      else if (tab === 'packs') renderPacks(body);
      else renderSettings(body);
    }

    // ---- TAB 1: ASSIGNMENT BUILDER ----
    function renderBuilder(body) {
      const pack = TQ.packs.getActive();
      const allQs = TQ.packs.getAllQuestions(pack);
      const packList = TQ.packs.list();

      // Default select first 5 questions if empty
      if (Object.keys(builderSelectedQids).length === 0 && !generatedAssign) {
        allQs.slice(0, 5).forEach(function (q) { builderSelectedQids[q.id] = true; });
      }

      let genHtml = '';
      if (generatedAssign) {
        const encoded = TQ.utils.encodePayload(generatedAssign);
        const base = global.location.href.split('?')[0].split('#')[0];
        const link = base + '?assign=' + encoded + '#/assignment';
        const zaloMsg = 'Bài tập mới: ' + generatedAssign.title +
          (generatedAssign.due ? '\nHạn nộp: ' + generatedAssign.due : '') +
          '\nSố câu: ' + generatedAssign.itemRefs.length +
          '\nBấm link để làm ngay (không cần tài khoản):\n' + link;

        genHtml =
          '<div class="card" style="margin-top:16px;border-color:var(--success);background:#F0FDF4;">' +
            '<h3>✅ Đã tạo phiếu giao bài!</h3>' +
            '<div class="small muted" style="margin:6px 0;">Link gửi học sinh qua Zalo (gọn nhẹ, không chứa đáp án):</div>' +
            '<div class="code-box">' + esc(link) + '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">' +
              '<button type="button" class="btn btn-primary btn-sm" id="ab-copy-link">🔗 Copy link giao bài</button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="ab-copy-zalo">💬 Copy tin nhắn Zalo</button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="ab-dl-json">⬇️ Tải file .json</button>' +
              '<button type="button" class="btn btn-accent btn-sm" id="ab-preview">👁️ Làm thử như học sinh</button>' +
            '</div>' +
          '</div>';
      }

      body.innerHTML =
        '<div class="card">' +
          '<h3 style="margin-bottom:10px;">Thiết lập phiếu bài tập</h3>' +
          '<div class="grid grid-2" style="margin-bottom:12px;">' +
            '<div class="field"><label for="ab-pack">Bộ giáo trình</label><select id="ab-pack">' +
              packList.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === pack.manifest.id ? ' selected' : '') + '>' + esc(p.title) + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="field"><label for="ab-title">Tên phiếu bài tập</label><input type="text" class="input" id="ab-title" value="' + esc(builderDraft.title || ('Ôn tập ' + pack.manifest.title + ' — Tuần này')) + '" /></div>' +
            '<div class="field"><label for="ab-due">Hạn nộp (tùy chọn)</label><input type="date" class="input" id="ab-due" value="' + esc(builderDraft.due) + '" /></div>' +
            '<div class="field"><label for="ab-scale">Thang điểm</label><select id="ab-scale"><option value="10"' + (Number(builderDraft.scale) === 10 ? ' selected' : '') + '>Thang 10</option><option value="100"' + (Number(builderDraft.scale) === 100 ? ' selected' : '') + '>Thang 100</option></select></div>' +
          '</div>' +
          '<div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:14px;">' +
            '<label style="display:flex;align-items:center;gap:6px;font-weight:700;"><input type="checkbox" id="ab-vi"' + (builderDraft.showViHints ? ' checked' : '') + ' /> Hiện gợi ý tiếng Việt</label>' +
            '<label style="display:flex;align-items:center;gap:6px;font-weight:700;"><input type="checkbox" id="ab-reveal"' + (builderDraft.revealAnswers ? ' checked' : '') + ' /> Cho bé xem đáp án ngay sau khi nộp</label>' +
          '</div>' +
          '<div class="card-flat" style="margin-bottom:14px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
              '<strong>Chọn câu hỏi từ ngân hàng (' + Object.keys(builderSelectedQids).filter(function (k) { return builderSelectedQids[k]; }).length + ' + ' + builderCustomQs.length + ' câu tự thêm)</strong>' +
              '<div style="display:flex;gap:6px;">' +
                '<button type="button" class="btn btn-outline btn-sm" id="ab-pick-5">Chọn ngẫu nhiên 5 câu</button>' +
                '<button type="button" class="btn btn-outline btn-sm" id="ab-clear-all">Bỏ chọn hết</button>' +
              '</div>' +
            '</div>' +
            '<div style="max-height:280px;overflow-y:auto;display:grid;gap:6px;">' +
              allQs.map(function (q) {
                return '<label class="check-row" style="padding:8px 10px;">' +
                  '<input type="checkbox" data-qid="' + esc(q.id) + '"' + (builderSelectedQids[q.id] ? ' checked' : '') + ' />' +
                  '<span><span class="tag tag-gray">' + esc(q._unitTitle) + ' • ' + esc(q.type) + '</span> ' + esc(q.prompt) + '</span>' +
                '</label>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="card-flat" style="margin-bottom:14px;">' +
            '<strong>+ Thêm nhanh câu hỏi tự soạn (tùy chọn)</strong>' +
            '<div class="grid grid-2" style="margin-top:8px;">' +
              '<input type="text" class="input" id="cq-prompt" placeholder="Nội dung câu hỏi (VD: 3/4 m = ___ cm)" />' +
              '<input type="text" class="input" id="cq-ans" placeholder="Đáp án đúng (VD: 75)" />' +
            '</div>' +
            '<button type="button" class="btn btn-outline btn-sm" id="cq-add" style="margin-top:8px;">Thêm câu điền đáp án</button>' +
            (builderCustomQs.length
              ? '<div class="small muted" style="margin-top:6px;">Đã thêm: ' + builderCustomQs.map(function (c) { return esc(c.prompt); }).join(' | ') + '</div>'
              : '') +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="ab-generate">✨ Tạo link giao bài</button>' +
        '</div>' +
        genHtml;

      function syncBuilderDraft() {
        builderDraft.title = body.querySelector('#ab-title').value;
        builderDraft.due = body.querySelector('#ab-due').value;
        builderDraft.scale = Number(body.querySelector('#ab-scale').value) || 10;
        builderDraft.showViHints = body.querySelector('#ab-vi').checked;
        builderDraft.revealAnswers = body.querySelector('#ab-reveal').checked;
      }
      body.querySelector('#ab-title').oninput = syncBuilderDraft;
      body.querySelector('#ab-due').onchange = syncBuilderDraft;
      body.querySelector('#ab-scale').onchange = syncBuilderDraft;
      body.querySelector('#ab-vi').onchange = syncBuilderDraft;
      body.querySelector('#ab-reveal').onchange = syncBuilderDraft;

      body.querySelector('#ab-pack').onchange = function (e) {
        builderDraft.title = '';
        TQ.packs.setActive(e.target.value);
        builderSelectedQids = {};
        builderCustomQs = [];
        generatedAssign = null;
        TQ.syncTopbar();
        renderBuilder(body);
      };
      body.querySelectorAll('[data-qid]').forEach(function (chk) {
        chk.onchange = function () {
          builderSelectedQids[chk.getAttribute('data-qid')] = chk.checked;
        };
      });
      body.querySelector('#ab-pick-5').onclick = function () {
        builderSelectedQids = {};
        TQ.utils.shuffle(allQs).slice(0, 5).forEach(function (q) { builderSelectedQids[q.id] = true; });
        renderBuilder(body);
      };
      body.querySelector('#ab-clear-all').onclick = function () {
        builderSelectedQids = {};
        renderBuilder(body);
      };
      body.querySelector('#cq-add').onclick = function () {
        const pr = body.querySelector('#cq-prompt').value.trim();
        const ans = body.querySelector('#cq-ans').value.trim();
        if (!pr || !ans) { TQ.utils.toast('Nhập đủ câu hỏi và đáp án nhé.', 'err'); return; }
        builderCustomQs.push({
          id: TQ.utils.uid('cq'),
          type: 'fill_blank',
          prompt: pr,
          accepted: ans.split('|').map(function (s) { return s.trim(); }),
          answer: ans.split('|')[0].trim(),
          points: 1
        });
        renderBuilder(body);
      };
      body.querySelector('#ab-generate').onclick = function () {
        const refs = Object.keys(builderSelectedQids).filter(function (k) { return builderSelectedQids[k]; });
        builderCustomQs.forEach(function (cq) { refs.push({ custom: true, question: cq }); });
        if (!refs.length) { TQ.utils.toast('Hãy chọn ít nhất 1 câu hỏi.', 'err'); return; }
        generatedAssign = {
          v: 1,
          kind: 'assignment',
          id: TQ.utils.uid('hw'),
          packId: pack.manifest.id,
          title: body.querySelector('#ab-title').value.trim() || 'Phiếu bài tập',
          due: body.querySelector('#ab-due').value || '',
          scale: Number(body.querySelector('#ab-scale').value) || 10,
          showViHints: body.querySelector('#ab-vi').checked,
          revealAnswers: body.querySelector('#ab-reveal').checked,
          itemRefs: refs,
          createdAt: new Date().toISOString()
        };
        TQ.state.assignments.unshift(generatedAssign);
        TQ.persist();
        renderBuilder(body);
      };

      if (generatedAssign) {
        const encoded = TQ.utils.encodePayload(generatedAssign);
        const base = global.location.href.split('?')[0].split('#')[0];
        const link = base + '?assign=' + encoded + '#/assignment';
        const zaloMsg = 'Bài tập mới: ' + generatedAssign.title +
          (generatedAssign.due ? '\nHạn nộp: ' + generatedAssign.due : '') +
          '\nSố câu: ' + generatedAssign.itemRefs.length +
          '\nBấm link để làm ngay (không cần tài khoản):\n' + link;

        body.querySelector('#ab-copy-link').onclick = function () {
          TQ.utils.copyText(link).then(function () { TQ.utils.toast('Đã copy link giao bài!', 'ok'); });
        };
        body.querySelector('#ab-copy-zalo').onclick = function () {
          TQ.utils.copyText(zaloMsg).then(function () { TQ.utils.toast('Đã copy tin nhắn Zalo!', 'ok'); });
        };
        body.querySelector('#ab-dl-json').onclick = function () {
          TQ.utils.downloadFile('bai-tap-' + generatedAssign.id + '.json', JSON.stringify(generatedAssign, null, 2), 'application/json');
        };
        body.querySelector('#ab-preview').onclick = function () {
          TQ.state.activeAssignment = generatedAssign;
          TQ.persist();
          TQ.syncTopbar();
          TQ.navigate('assignment');
        };
      }
    }

    // ---- TAB 2: GRADING & FEEDBACK CENTER ----
    function renderGrading(body) {
      const subs = TQ.state.submissions || [];
      const activeSub = subs.find(function (s) { return s.id === selectedSubId; }) || subs[0] || null;

      let detailHtml = '<div class="card"><p class="muted">Chưa có bài nộp nào. Dán mã kết quả <code>TQS:...</code> hoặc tải file <code>.json</code> từ học sinh ở khung bên trên.</p></div>';

      if (activeSub) {
        const totals = TQ.grader.computeTotals(activeSub, activeSub.scale || 10);
        detailHtml =
          '<div class="card" style="margin-top:16px;">' +
            '<div class="section-header">' +
              '<div>' +
                '<h3>' + esc(activeSub.title) + ' — ' + esc(activeSub.studentName) + '</h3>' +
                '<div class="small muted">Nộp lúc: ' + esc(TQ.utils.formatDate(activeSub.submittedAt)) + ' • Thời gian làm: ' + (activeSub.durationSec || 0) + ' giây</div>' +
              '</div>' +
              '<span class="tag tag-green" style="font-size:1rem;padding:6px 14px;">Điểm: ' + totals.scaled + '/' + totals.scale + '</span>' +
            '</div>' +
            '<div class="table-wrap">' +
              '<table>' +
                '<thead><tr><th>#</th><th>Câu hỏi</th><th>Bài làm</th><th>Đáp án mẫu</th><th>Điểm / Ghi chú</th></tr></thead>' +
                '<tbody>' +
                  (activeSub.answers || []).map(function (a, idx) {
                    const curScore = typeof a.overrideScore === 'number' ? a.overrideScore : a.autoScore;
                    return '<tr>' +
                      '<td><strong>' + (idx + 1) + '</strong></td>' +
                      '<td>' + esc(a.prompt) + '<div class="small muted">' + esc(a.type) + (a.needsReview ? ' • Cần duyệt tay' : '') + '</div></td>' +
                      '<td>' + esc(a.val || '(bỏ trống)') + '</td>' +
                      '<td><span class="small">' + esc(a.expected || '—') + '</span></td>' +
                      '<td style="min-width:190px;">' +
                        '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">' +
                          '<input type="number" step="0.5" min="0" max="' + a.maxScore + '" class="input" style="width:74px;min-height:36px;padding:4px 8px;" data-sc-i="' + idx + '" value="' + curScore + '" />' +
                          '<span class="small muted">/ ' + a.maxScore + '</span>' +
                        '</div>' +
                        '<input type="text" class="input" style="width:100%;min-height:34px;padding:4px 8px;font-size:0.84rem;" data-note-i="' + idx + '" value="' + esc(a.teacherNote || '') + '" placeholder="Ghi chú câu này..." />' +
                      '</td>' +
                    '</tr>';
                  }).join('') +
                '</tbody>' +
              '</table>' +
            '</div>' +
            '<div class="field" style="margin-top:14px;">' +
              '<label for="gr-overall">Nhận xét chung của gia sư / giáo viên</label>' +
              '<textarea class="input" id="gr-overall">' + esc(activeSub.teacherComment || '') + '</textarea>' +
              '<div class="feedback-chips">' +
                TQ.grader.QUICK_FEEDBACK_CHIPS.map(function (ch) {
                  return '<button type="button" class="fb-chip" data-chip="' + esc(ch) + '">' + esc(ch) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">' +
              '<button type="button" class="btn btn-primary" id="gr-save">💾 Lưu điểm &amp; nhận xét</button>' +
              '<button type="button" class="btn btn-accent" id="gr-push-retry">🔁 Đẩy câu sai vào Hộp 1 ôn tập</button>' +
              '<button type="button" class="btn btn-outline" id="gr-zalo">💬 Copy báo cáo gửi Zalo</button>' +
              '<button type="button" class="btn btn-outline" id="gr-csv">📊 Xuất bảng điểm CSV</button>' +
            '</div>' +
          '</div>';
      }

      body.innerHTML =
        '<div class="card">' +
          '<h3 style="margin-bottom:8px;">Nhập bài làm của học sinh để chấm</h3>' +
          '<textarea class="input" id="gr-paste" style="width:100%;" placeholder="Dán mã kết quả TQS:... hoặc link ?submit=... từ Zalo"></textarea>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px;">' +
            '<button type="button" class="btn btn-primary btn-sm" id="gr-import">Nhập &amp; chấm tự động</button>' +
            '<label class="btn btn-outline btn-sm" style="cursor:pointer;">📂 Tải file bài nộp .json<input type="file" id="gr-file" accept=".json" class="hidden" /></label>' +
          '</div>' +
          (subs.length > 0
            ? '<div class="field" style="margin-top:12px;max-width:420px;"><label for="gr-select">Chọn bài đã nhập</label><select id="gr-select">' +
                subs.map(function (s) {
                  const t = TQ.grader.computeTotals(s, s.scale || 10);
                  return '<option value="' + esc(s.id) + '"' + (activeSub && s.id === activeSub.id ? ' selected' : '') + '>' + esc(s.studentName) + ' — ' + esc(s.title) + ' (' + t.scaled + '/' + t.scale + ')</option>';
                }).join('') +
              '</select></div>'
            : '') +
        '</div>' +
        detailHtml;

      body.querySelector('#gr-import').onclick = function () {
        const raw = body.querySelector('#gr-paste').value.trim();
        if (!raw) return;
        try {
          const obj = TQ.utils.decodePayload(raw);
          if (!obj || obj.kind !== 'submission') throw new Error('invalid');
          TQ.state.submissions.unshift(obj);
          selectedSubId = obj.id;
          TQ.persist();
          TQ.utils.toast('Đã nhập và chấm tự động bài của ' + obj.studentName + '!', 'ok');
          render();
        } catch (e) {
          TQ.utils.toast('Mã kết quả không hợp lệ.', 'err');
        }
      };

      body.querySelector('#gr-file').onchange = function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        file.text().then(function (txt) {
          try {
            const obj = JSON.parse(txt);
            if (!obj || obj.kind !== 'submission') throw new Error('invalid');
            TQ.state.submissions.unshift(obj);
            selectedSubId = obj.id;
            TQ.persist();
            render();
          } catch (err) {
            TQ.utils.toast('File JSON không phải bài nộp hợp lệ.', 'err');
          }
        });
      };

      const sel = body.querySelector('#gr-select');
      if (sel) sel.onchange = function () { selectedSubId = sel.value; renderGrading(body); };

      if (activeSub) {
        body.querySelectorAll('[data-chip]').forEach(function (btn) {
          btn.onclick = function () {
            const ta = body.querySelector('#gr-overall');
            ta.value = (ta.value ? ta.value + ' ' : '') + btn.getAttribute('data-chip');
          };
        });
        body.querySelector('#gr-save').onclick = function () {
          body.querySelectorAll('[data-sc-i]').forEach(function (inp) {
            const idx = Number(inp.getAttribute('data-sc-i'));
            activeSub.answers[idx].overrideScore = Number(inp.value) || 0;
          });
          body.querySelectorAll('[data-note-i]').forEach(function (inp) {
            const idx = Number(inp.getAttribute('data-note-i'));
            activeSub.answers[idx].teacherNote = inp.value.trim();
          });
          activeSub.teacherComment = body.querySelector('#gr-overall').value.trim();
          TQ.persist();
          TQ.utils.toast('Đã lưu điểm và nhận xét!', 'ok');
          renderGrading(body);
        };
        body.querySelector('#gr-push-retry').onclick = function () {
          let count = 0;
          (activeSub.answers || []).forEach(function (a) {
            const sc = typeof a.overrideScore === 'number' ? a.overrideScore : a.autoScore;
            if (sc < a.maxScore) {
              TQ.leitner.pushRetryQuestion(activeSub.packId, a.qid);
              count++;
            }
          });
          TQ.utils.toast('Đã đẩy ' + count + ' câu sai vào hàng đợi Khởi động & ôn tập!', 'ok');
        };
        body.querySelector('#gr-zalo').onclick = function () {
          const report = TQ.grader.formatZaloReport(activeSub);
          TQ.utils.copyText(report).then(function () { TQ.utils.toast('Đã copy báo cáo Zalo cho phụ huynh!', 'ok'); });
        };
        body.querySelector('#gr-csv').onclick = function () {
          TQ.utils.downloadFile('bang-diem-tutorquest.csv', TQ.grader.exportSubmissionsCSV(TQ.state.submissions), 'text/csv;charset=utf-8');
        };
      }
    }

    // ---- TAB 3: CURRICULUM PACK MANAGER ----
    function renderPacks(body) {
      const packs = TQ.packs.list();
      const activeId = TQ.packs.getActive().manifest.id;

      body.innerHTML =
        '<div class="card" style="margin-bottom:16px;">' +
          '<h3 style="margin-bottom:10px;">Các bộ giáo trình hiện có</h3>' +
          '<div class="grid grid-2">' +
            packs.map(function (p) {
              return '<div class="card-flat" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
                '<div>' +
                  '<strong>' + esc(p.title) + '</strong>' +
                  '<div class="small muted">' + p.unitCount + ' Unit • ' + (p.isCustom ? 'Tự nhập (localStorage)' : 'Tích hợp sẵn') + '</div>' +
                '</div>' +
                '<div style="display:flex;gap:6px;">' +
                  '<button type="button" class="btn btn-sm ' + (p.id === activeId ? 'btn-success' : 'btn-outline') + '" data-use-pack="' + esc(p.id) + '">' + (p.id === activeId ? 'Đang dùng' : 'Chọn') + '</button>' +
                  (p.isCustom ? '<button type="button" class="btn btn-sm btn-danger" data-del-pack="' + esc(p.id) + '">Xóa</button>' : '') +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="card">' +
          '<h3 style="margin-bottom:8px;">Thêm giáo trình mới (CSV hoặc JSON — không cần viết code)</h3>' +
          '<p class="small muted">Dùng mẫu bảng tính CSV để soạn nhanh từ vựng, phonics, ngữ pháp và bài tập cho Let\'s Go 3, Global Success, Wonderful World, Toán, hoặc tiếng Nhật.</p>' +
          '<div class="grid grid-2" style="margin:12px 0;">' +
            '<div class="field"><label for="pk-id">Mã gói (ID không dấu)</label><input type="text" class="input" id="pk-id" placeholder="vd: global-success-5" /></div>' +
            '<div class="field"><label for="pk-title">Tên hiển thị</label><input type="text" class="input" id="pk-title" placeholder="vd: Tiếng Anh 5 Global Success" /></div>' +
          '</div>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">' +
            '<label class="btn btn-primary btn-sm" style="cursor:pointer;">📥 Nhập file .csv<input type="file" id="pk-csv" accept=".csv,text/csv" class="hidden" /></label>' +
            '<label class="btn btn-outline btn-sm" style="cursor:pointer;">📥 Nhập file .json<input type="file" id="pk-json" accept=".json,application/json" class="hidden" /></label>' +
            '<button type="button" class="btn btn-outline btn-sm" id="pk-dl-csv">⬇️ Tải file mẫu CSV</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="pk-dl-json">⬇️ Tải file mẫu JSON</button>' +
          '</div>' +
          '<div id="pk-errors"></div>' +
        '</div>';

      body.querySelectorAll('[data-use-pack]').forEach(function (b) {
        b.onclick = function () {
          TQ.packs.setActive(b.getAttribute('data-use-pack'));
          TQ.syncTopbar();
          TQ.utils.toast('Đã chuyển bộ giáo trình!', 'ok');
          renderPacks(body);
        };
      });
      body.querySelectorAll('[data-del-pack]').forEach(function (b) {
        b.onclick = function () {
          TQ.packs.removeCustom(b.getAttribute('data-del-pack'));
          TQ.syncTopbar();
          renderPacks(body);
        };
      });

      const errBox = body.querySelector('#pk-errors');
      body.querySelector('#pk-csv').onchange = function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        file.text().then(function (txt) {
          const res = TQ.validator.csvToPack(txt, {
            id: body.querySelector('#pk-id').value.trim() || TQ.utils.uid('csvpack'),
            title: body.querySelector('#pk-title').value.trim() || file.name.replace(/\.csv$/i, '')
          });
          if (!res.pack) {
            errBox.innerHTML = '<div class="card-flat" style="background:var(--danger-soft);border-color:var(--danger);"><strong>Lỗi kiểm tra file CSV:</strong><ul>' +
              res.errors.map(function (er) { return '<li>' + esc(er) + '</li>'; }).join('') + '</ul></div>';
            return;
          }
          TQ.packs.addCustom(res.pack);
          TQ.syncTopbar();
          TQ.utils.toast('Đã nhập thành công giáo trình "' + res.pack.manifest.title + '"!', 'ok');
          renderPacks(body);
        });
      };

      body.querySelector('#pk-json').onchange = function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        file.text().then(function (txt) {
          try {
            const parsed = JSON.parse(txt);
            const res = TQ.packs.addCustom(parsed);
            if (!res.valid) {
              errBox.innerHTML = '<div class="card-flat" style="background:var(--danger-soft);border-color:var(--danger);"><strong>Lỗi kiểm tra JSON:</strong><ul>' +
                res.errors.map(function (er) { return '<li>' + esc(er) + '</li>'; }).join('') + '</ul></div>';
              return;
            }
            TQ.syncTopbar();
            TQ.utils.toast('Đã nhập thành công "' + parsed.manifest.title + '"!', 'ok');
            renderPacks(body);
          } catch (err) {
            errBox.innerHTML = '<div class="card-flat" style="background:var(--danger-soft);border-color:var(--danger);">Không đọc được cú pháp JSON.</div>';
          }
        });
      };

      body.querySelector('#pk-dl-csv').onclick = function () {
        const sampleCsv = 'row_type,unit_id,unit_title,item_id,group_or_type,prompt_or_word,meaning_or_choices,answer,example_or_explanation,points\n' +
          'vocab,u1,Unit 1: Sample,u1_v1,Words,apple,quả táo,,I like apples.,1\n' +
          'question,u1,Unit 1: Sample,u1_q1,mcq,She ___ an apple.,eat|eats|eating,eats,Chủ ngữ She thêm -s.,1\n';
        TQ.utils.downloadFile('pack-template.csv', '\uFEFF' + sampleCsv, 'text/csv;charset=utf-8');
      };
      body.querySelector('#pk-dl-json').onclick = function () {
        TQ.utils.downloadFile('pack-template.json', JSON.stringify({
          manifest: { id: 'my-book', title: 'My Book', subject: 'english', language: { target: 'en-US', support: 'vi-VN' }, modules: ['flashcards', 'games', 'speaking', 'assignments'] },
          units: [{ id: 'u1', title: 'Unit 1', vocab: [{ id: 'u1_v1', word: 'hello', meaning: 'xin chào', group: 'Core', example: 'Hello!' }], questions: [] }],
          reviews: []
        }, null, 2), 'application/json');
      };
    }

    // ---- TAB 4: STORAGE & SETTINGS ----
    function renderSettings(body) {
      const s = TQ.state.settings;
      body.innerHTML =
        '<div class="card">' +
          '<h3 style="margin-bottom:12px;">Cài đặt &amp; Sao lưu dữ liệu</h3>' +
          '<div class="grid grid-2" style="margin-bottom:14px;">' +
            '<div class="field"><label for="st-name">Tên học sinh hiển thị</label><input type="text" class="input" id="st-name" value="' + esc(TQ.state.studentName || '') + '" placeholder="Tên bé..." /></div>' +
            '<div class="field"><label for="st-pin">Mã PIN Góc giáo viên (để trống = tắt)</label><input type="text" class="input" id="st-pin" value="' + esc(s.teacherPin || '') + '" placeholder="VD: 1234" /></div>' +
            '<div class="field"><label for="st-rate">Tốc độ giọng đọc mặc định (' + (s.speechRate || 1.0) + 'x)</label><input type="range" id="st-rate" min="0.6" max="1.2" step="0.05" value="' + (s.speechRate || 1.0) + '" /></div>' +
          '</div>' +
          '<div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:14px;">' +
            '<label style="display:flex;align-items:center;gap:6px;font-weight:700;"><input type="checkbox" id="st-vi"' + (s.showVi ? ' checked' : '') + ' /> Hiện gợi ý tiếng Việt</label>' +
            '<label style="display:flex;align-items:center;gap:6px;font-weight:700;"><input type="checkbox" id="st-sound"' + (s.sound ? ' checked' : '') + ' /> Bật hiệu ứng âm thanh</label>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="st-save">Lưu cài đặt</button>' +
          '<hr style="border:none;border-top:1px solid var(--border);margin:18px 0;" />' +
          '<div class="small muted" style="margin-bottom:10px;">Chế độ lưu trữ hiện tại: <strong>' + esc(TQ.storage.getAdapter().label) + '</strong></div>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-outline btn-sm" id="st-export">⬇️ Sao lưu tiến độ (.json)</button>' +
            '<label class="btn btn-outline btn-sm" style="cursor:pointer;">⬆️ Khôi phục tiến độ (.json)<input type="file" id="st-import" accept=".json" class="hidden" /></label>' +
            '<button type="button" class="btn btn-danger btn-sm" id="st-reset">Xóa toàn bộ tiến độ</button>' +
          '</div>' +
        '</div>';

      body.querySelector('#st-save').onclick = function () {
        TQ.state.studentName = body.querySelector('#st-name').value.trim();
        TQ.state.settings.teacherPin = body.querySelector('#st-pin').value.trim();
        TQ.state.settings.speechRate = Number(body.querySelector('#st-rate').value) || 1.0;
        TQ.state.settings.showVi = body.querySelector('#st-vi').checked;
        TQ.state.settings.sound = body.querySelector('#st-sound').checked;
        TQ.persist();
        TQ.syncTopbar();
        TQ.utils.toast('Đã lưu cài đặt!', 'ok');
      };

      body.querySelector('#st-export').onclick = function () {
        TQ.utils.downloadFile('tutorquest-backup.json', JSON.stringify(TQ.state, null, 2), 'application/json');
      };

      body.querySelector('#st-import').onchange = function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        file.text().then(function (txt) {
          try {
            const parsed = JSON.parse(txt);
            TQ.state = Object.assign(TQ.storage.defaultState(), parsed);
            TQ.persist();
            TQ.syncTopbar();
            TQ.utils.toast('Đã khôi phục dữ liệu thành công!', 'ok');
            renderSettings(body);
          } catch (err) {
            TQ.utils.toast('File backup không hợp lệ.', 'err');
          }
        });
      };

      body.querySelector('#st-reset').onclick = function () {
        TQ.state = TQ.storage.resetAll();
        TQ.syncTopbar();
        TQ.utils.toast('Đã đặt lại toàn bộ tiến độ.', 'ok');
        renderSettings(body);
      };
    }

    render();
  };
})(window);
