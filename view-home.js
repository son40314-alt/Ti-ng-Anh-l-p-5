(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  TQ.views = TQ.views || {};

  function openWarmupModal(pack) {
    const items = TQ.leitner.buildWarmup(pack, 5);
    if (!items.length) {
      TQ.utils.toast('Chưa đủ câu hỏi để tạo khởi động.', 'err');
      return;
    }
    let idx = 0;
    let correctCount = 0;

    function renderStep(root) {
      const panel = root.querySelector('.modal-panel');
      if (!panel) return;
      if (idx >= items.length) {
        const earned = correctCount >= 3 ? 5 : 2;
        TQ.state.stars = (TQ.state.stars || 0) + earned;
        TQ.persist();
        TQ.syncTopbar();
        TQ.utils.playSfx('star');
        panel.innerHTML =
          '<h2>Hoàn thành khởi động 90 giây!</h2>' +
          '<p class="muted">Bạn trả lời đúng <strong>' + correctCount + '/' + items.length + '</strong> câu. Nhận thưởng <strong>+' + earned + ' ★</strong>.</p>' +
          '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;">' +
          '<button type="button" class="btn btn-primary" id="wu-close">Về bản đồ</button>' +
          '</div>';
        panel.querySelector('#wu-close').onclick = TQ.utils.closeModal;
        return;
      }

      const entry = items[idx];
      const q = entry.question;
      const esc = TQ.utils.escapeHtml;
      let inputHtml = '';

      if (q.type === 'mcq') {
        inputHtml = '<div class="bubble-grid">' +
          (q.choices || []).map(function (c) {
            return '<button type="button" class="choice-btn wu-choice" data-val="' + esc(c) + '">' + esc(c) + '</button>';
          }).join('') +
          '</div>';
      } else {
        inputHtml = '<div style="display:flex;gap:8px;margin-top:12px;">' +
          '<input type="text" class="input" id="wu-input" style="flex:1;" placeholder="Nhập đáp án..." />' +
          '<button type="button" class="btn btn-primary" id="wu-check">Kiểm tra</button>' +
          '</div>';
      }

      panel.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">' +
        '<span class="tag tag-amber">' + esc(entry.label) + '</span>' +
        '<button type="button" class="btn btn-outline btn-sm" id="wu-cancel">Đóng</button>' +
        '</div>' +
        '<h3>Câu ' + (idx + 1) + '/' + items.length + '</h3>' +
        '<p style="font-size:1.12rem;font-weight:800;margin:10px 0;">' + esc(q.prompt) + '</p>' +
        inputHtml +
        '<div id="wu-feedback" style="margin-top:12px;"></div>';

      panel.querySelector('#wu-cancel').onclick = TQ.utils.closeModal;

      function handleAnswer(val) {
        const res = TQ.grader.gradeQuestion(q, { value: val });
        const fb = panel.querySelector('#wu-feedback');
        if (res.isCorrect) {
          correctCount++;
          TQ.utils.playSfx('ok');
          if (entry.source === 'retry') TQ.leitner.clearRetryQuestion(pack.manifest.id, q.id);
          if (q._vocabId) TQ.leitner.rateVocab(pack.manifest.id, q._unitId, q._vocabId, true);
          fb.innerHTML = '<div class="card-flat" style="background:var(--success-soft);border-color:var(--success);">' +
            '<strong>Chính xác!</strong> ' + (TQ.state.settings.showVi && q.explain ? esc(q.explain) : '') +
            '</div><div style="text-align:right;margin-top:10px;"><button type="button" class="btn btn-success btn-sm" id="wu-next">Tiếp tục →</button></div>';
        } else {
          TQ.utils.playSfx('err');
          if (q._vocabId) TQ.leitner.rateVocab(pack.manifest.id, q._unitId, q._vocabId, false);
          else TQ.leitner.pushRetryQuestion(pack.manifest.id, q.id);
          fb.innerHTML = '<div class="card-flat" style="background:var(--warn-soft);border-color:var(--warn);">' +
            '<strong>Chưa đúng lắm.</strong> Đáp án gợi ý: <strong>' + esc(q.answer) + '</strong>. ' +
            (TQ.state.settings.showVi && q.explain ? esc(q.explain) : '') +
            '</div><div style="text-align:right;margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" id="wu-next">Câu tiếp →</button></div>';
        }
        panel.querySelectorAll('.wu-choice, #wu-check, #wu-input').forEach(function (el) { el.disabled = true; });
        panel.querySelector('#wu-next').onclick = function () {
          idx++;
          renderStep(root);
        };
      }

      if (q.type === 'mcq') {
        panel.querySelectorAll('.wu-choice').forEach(function (btn) {
          btn.onclick = function () { handleAnswer(btn.getAttribute('data-val')); };
        });
      } else {
        const inp = panel.querySelector('#wu-input');
        const chk = panel.querySelector('#wu-check');
        chk.onclick = function () { handleAnswer(inp.value); };
        inp.onkeydown = function (e) { if (e.key === 'Enter') handleAnswer(inp.value); };
        inp.focus();
      }
    }

    TQ.utils.openModal('<div></div>', renderStep);
  }

  TQ.views.home = function (container) {
    const pack = TQ.packs.getActive();
    if (!pack) {
      container.innerHTML = '<div class="card"><h2>Chưa có gói giáo trình nào</h2><p>Vào Góc giáo viên để thêm dữ liệu.</p></div>';
      return;
    }
    const esc = TQ.utils.escapeHtml;
    const prog = TQ.leitner.ensurePackProgress(pack.manifest.id);
    const activeHw = TQ.state.activeAssignment;
    const mascotObj = TQ.icons.MASCOTS.find(function (m) { return m.id === TQ.state.mascot; }) || TQ.icons.MASCOTS[0];
    const packList = TQ.packs.list();
    const showVi = TQ.state.settings.showVi;

    const hwBanner = activeHw
      ? '<div class="hw-banner">' +
          '<div>' +
            '<h3>📝 Bài tập được giao: ' + esc(activeHw.title || 'Phiếu bài tập') + '</h3>' +
            '<p>Số câu: ' + ((activeHw.itemRefs || []).length) + (activeHw.due ? ' • Hạn nộp: ' + esc(activeHw.due) : '') + '</p>' +
          '</div>' +
          '<button type="button" class="btn btn-accent" id="btn-go-hw">Mở bài tập ngay →</button>' +
        '</div>'
      : '';

    const reviewByAfter = {};
    (pack.reviews || []).forEach(function (r) {
      const after = r.afterUnits || [];
      if (after.length) reviewByAfter[after[after.length - 1]] = r;
    });

    let mapHtml = '';
    (pack.units || []).forEach(function (u) {
      const mastery = TQ.leitner.getUnitMasteryPct(pack, u);
      const stale = TQ.leitner.needsReview(pack.manifest.id, u.id);
      const st = prog.stickers[u.id] || {};
      const badgeCount = (st.vocab ? 1 : 0) + (st.game ? 1 : 0) + (st.speaking ? 1 : 0);

      mapHtml +=
        '<article class="unit-card">' +
          (stale ? '<span class="unit-badge-dot" title="Đã lâu chưa ôn lại (hơn 5 ngày)"></span>' : '') +
          '<div class="unit-card-top">' +
            '<div class="unit-icon">' + TQ.icons.get(u.icon, u.title) + '</div>' +
            '<div>' +
              '<h3>' + esc(u.shortTitle || u.title) + '</h3>' +
              (showVi && u.subtitle ? '<div class="small muted">' + esc(u.subtitle) + '</div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="unit-meta">' +
            '<span class="tag">' + ((u.vocab || []).length) + ' từ</span>' +
            ((u.phonics || []).length ? '<span class="tag tag-purple">' + esc(u.phonics[0].pair.join('/')) + '</span>' : '') +
            '<span class="tag tag-amber">🏅 ' + badgeCount + '/3</span>' +
            (stale ? '<span class="tag tag-red">Cần ôn lại</span>' : '') +
          '</div>' +
          '<div>' +
            '<div class="small muted" style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Tiến độ thẻ từ</span><strong>' + mastery + '%</strong></div>' +
            '<div class="progress-bar"><div class="progress-fill" style="width:' + mastery + '%;"></div></div>' +
          '</div>' +
          '<div class="unit-actions">' +
            '<button type="button" class="btn btn-outline btn-sm" data-nav="flashcards" data-unit="' + esc(u.id) + '">🃏 Thẻ từ</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-nav="games" data-unit="' + esc(u.id) + '">🎮 Trò chơi</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-nav="speaking" data-unit="' + esc(u.id) + '">🎤 Luyện nói</button>' +
            ((u.reading && u.reading.sentences)
              ? '<button type="button" class="btn btn-outline btn-sm" data-nav="games" data-mode="reading" data-unit="' + esc(u.id) + '">📖 Đọc hiểu</button>'
              : '<button type="button" class="btn btn-outline btn-sm" data-nav="stickers">🏅 Sticker</button>') +
          '</div>' +
        '</article>';

      if (reviewByAfter[u.id] && TQ.packs.isModuleEnabled(pack, 'treasure_hunt')) {
        const rev = reviewByAfter[u.id];
        const best = prog.reviewScores[rev.id];
        mapHtml +=
          '<div class="treasure-card" style="grid-column:1 / -1;">' +
            '<div style="display:flex;align-items:center;gap:14px;">' +
              '<div style="width:52px;height:52px;">' + TQ.icons.get(rev.icon || 'chest') + '</div>' +
              '<div>' +
                '<h3>🏆 ' + esc(rev.title) + '</h3>' +
                '<div class="small muted">' + esc(rev.subtitle || '') + (typeof best === 'number' ? ' • Kỷ lục: ' + best + '%' : '') + '</div>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-accent" data-review="' + esc(rev.id) + '">Mở khóa rương →</button>' +
          '</div>';
      }
    });

    const packOptions = packList.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (p.id === pack.manifest.id ? ' selected' : '') + '>' + esc(p.title) + '</option>';
    }).join('');

    container.innerHTML =
      '<section class="hero-banner">' +
        '<div class="hero-copy">' +
          '<h1>Chào' + (TQ.state.studentName ? ' ' + esc(TQ.state.studentName) : '') + '! Sẵn sàng ôn bài hôm nay?</h1>' +
          '<p>' + esc(pack.manifest.title) + (pack.manifest.subtitle ? ' — ' + esc(pack.manifest.subtitle) : '') + '</p>' +
          '<div class="hero-actions">' +
            '<button type="button" class="btn btn-accent" id="btn-warmup">⚡ Khởi động 90 giây</button>' +
            '<button type="button" class="btn btn-ghost-light" id="btn-home-fc">🃏 Ôn thẻ Hộp 1</button>' +
          '</div>' +
        '</div>' +
        '<div class="hero-mascot">' +
          TQ.icons.renderMascot(TQ.state.mascot, TQ.state.accessory) +
          '<span>' + esc(mascotObj.name) + ' • ' + (TQ.state.stars || 0) + ' ★</span>' +
        '</div>' +
      '</section>' +
      hwBanner +
      '<div class="toolbar" style="justify-content:space-between;">' +
        '<div class="field" style="flex:1 1 240px;max-width:380px;">' +
          '<label for="home-pack-select">Bộ giáo trình đang học</label>' +
          '<select id="home-pack-select">' + packOptions + '</select>' +
        '</div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">' +
          '<span class="tag tag-red">Hàng đợi câu sai: ' + (prog.retryQueue || []).length + '</span>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-home-teacher">+ Nhập giáo trình mới</button>' +
        '</div>' +
      '</div>' +
      '<div class="section-header">' +
        '<h2>Bản đồ hành trình (' + (pack.units || []).length + ' chặng)</h2>' +
      '</div>' +
      '<section class="unit-grid">' + mapHtml + '</section>' +
      (pack.manifest.licenseNotice
        ? '<p class="small muted" style="margin-top:18px;">Lưu ý nội dung: ' + esc(pack.manifest.licenseNotice) + '</p>'
        : '');

    const wuBtn = container.querySelector('#btn-warmup');
    if (wuBtn) wuBtn.onclick = function () { openWarmupModal(pack); };

    const fcBtn = container.querySelector('#btn-home-fc');
    if (fcBtn) fcBtn.onclick = function () {
      TQ.routeParams = { filterBox: 1 };
      TQ.navigate('flashcards');
    };

    const hwBtn = container.querySelector('#btn-go-hw');
    if (hwBtn) hwBtn.onclick = function () { TQ.navigate('assignment'); };

    const tBtn = container.querySelector('#btn-home-teacher');
    if (tBtn) tBtn.onclick = function () {
      TQ.routeParams = { teacherTab: 'packs' };
      TQ.navigate('teacher');
    };

    const sel = container.querySelector('#home-pack-select');
    if (sel) sel.onchange = function () {
      TQ.packs.setActive(sel.value);
      TQ.syncTopbar();
      TQ.views.home(container);
    };

    container.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.onclick = function () {
        TQ.routeParams = {
          unitId: btn.getAttribute('data-unit') || '',
          mode: btn.getAttribute('data-mode') || ''
        };
        TQ.navigate(btn.getAttribute('data-nav'));
      };
    });

    container.querySelectorAll('[data-review]').forEach(function (btn) {
      btn.onclick = function () {
        TQ.routeParams = { mode: 'review', reviewId: btn.getAttribute('data-review') };
        TQ.navigate('games');
      };
    });
  };
})(window);
