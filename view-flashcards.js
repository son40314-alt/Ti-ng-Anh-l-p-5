(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  TQ.views = TQ.views || {};

  TQ.views.flashcards = function (container) {
    const pack = TQ.packs.getActive();
    if (!pack) return;
    const esc = TQ.utils.escapeHtml;
    const params = TQ.routeParams || {};
    TQ.routeParams = {};

    let selectedUnitId = params.unitId || (pack.units[0] ? pack.units[0].id : '');
    let filterBox = params.filterBox || 0; // 0 = all, 1/2/3 = box
    let listenMode = false;
    let selectedGroup = 'ALL';
    let cardIdx = 0;
    let flipped = false;
    let ratedInSession = 0;

    function getDeck() {
      const list = [];
      const units = selectedUnitId === 'ALL' ? pack.units : [TQ.packs.getUnit(pack, selectedUnitId)].filter(Boolean);
      units.forEach(function (u) {
        (u.vocab || []).forEach(function (v) {
          if (selectedGroup !== 'ALL' && v.group !== selectedGroup) return;
          const box = TQ.leitner.getVocabBox(pack.manifest.id, v.id);
          if (filterBox && box !== filterBox) return;
          list.push(Object.assign({}, v, { _unitId: u.id, _unitTitle: u.shortTitle || u.title, _box: box }));
        });
      });
      return list;
    }

    function getBoxCounts() {
      const counts = { 1: 0, 2: 0, 3: 0 };
      const units = selectedUnitId === 'ALL' ? pack.units : [TQ.packs.getUnit(pack, selectedUnitId)].filter(Boolean);
      units.forEach(function (u) {
        (u.vocab || []).forEach(function (v) {
          const b = TQ.leitner.getVocabBox(pack.manifest.id, v.id);
          counts[b] = (counts[b] || 0) + 1;
        });
      });
      return counts;
    }

    function getGroups() {
      const set = {};
      const units = selectedUnitId === 'ALL' ? pack.units : [TQ.packs.getUnit(pack, selectedUnitId)].filter(Boolean);
      units.forEach(function (u) {
        (u.vocab || []).forEach(function (v) {
          if (v.group) set[v.group] = true;
        });
      });
      return Object.keys(set);
    }

    function render() {
      const deck = getDeck();
      const counts = getBoxCounts();
      const groups = getGroups();
      if (cardIdx >= deck.length) cardIdx = 0;
      const curUnit = selectedUnitId !== 'ALL' ? TQ.packs.getUnit(pack, selectedUnitId) : null;
      const showVi = TQ.state.settings.showVi;

      const unitOpts = '<option value="ALL"' + (selectedUnitId === 'ALL' ? ' selected' : '') + '>Tất cả Unit</option>' +
        pack.units.map(function (u) {
          return '<option value="' + esc(u.id) + '"' + (u.id === selectedUnitId ? ' selected' : '') + '>' + esc(u.shortTitle || u.title) + '</option>';
        }).join('');

      const groupOpts = '<option value="ALL">Tất cả nhóm từ</option>' +
        groups.map(function (g) {
          return '<option value="' + esc(g) + '"' + (g === selectedGroup ? ' selected' : '') + '>' + esc(g) + '</option>';
        }).join('');

      let cardHtml = '';
      if (deck.length === 0) {
        cardHtml =
          '<div class="card" style="text-align:center;">' +
            '<h3>Không có thẻ từ nào ở bộ lọc này</h3>' +
            '<p class="muted">Hãy chọn "Tất cả hộp" hoặc chuyển sang Unit khác.</p>' +
            '<button type="button" class="btn btn-primary" id="fc-reset-filter">Xem tất cả thẻ</button>' +
          '</div>';
      } else {
        const card = deck[cardIdx];
        const hideFrontWord = listenMode && !flipped;
        cardHtml =
          '<div class="small muted" style="text-align:center;font-weight:800;">Thẻ ' + (cardIdx + 1) + ' / ' + deck.length + ' • ' + esc(card._unitTitle) + ' • Hộp ' + card._box + '</div>' +
          '<div class="flashcard-scene">' +
            '<div class="flashcard' + (flipped ? ' flipped' : '') + '" id="fc-card" tabindex="0" role="button" aria-label="Nhấn để lật thẻ">' +
              '<div class="fc-face fc-front">' +
                (card.group ? '<span class="tag tag-purple">' + esc(card.group) + '</span>' : '') +
                '<div class="fc-art">' + TQ.icons.get(card.icon, card.word) + '</div>' +
                '<div class="fc-word">' + (hideFrontWord ? '??? (Bấm nghe rồi đoán)' : esc(card.word)) + '</div>' +
                '<div class="fc-audio-row">' +
                  '<button type="button" class="btn btn-outline btn-sm" id="fc-speak-1">🔊 Nghe chuẩn</button>' +
                  '<button type="button" class="btn btn-outline btn-sm" id="fc-speak-slow">🐢 Nghe chậm 0.75x</button>' +
                '</div>' +
                '<span class="small muted">Nhấn vào thẻ để lật xem nghĩa &amp; ví dụ</span>' +
              '</div>' +
              '<div class="fc-face fc-back">' +
                '<span class="tag tag-teal">' + esc(card.word) + '</span>' +
                '<div class="fc-meaning">' + (showVi ? esc(card.meaning) : '(Đang ẩn nghĩa tiếng Việt)') + '</div>' +
                (card.example ? '<div class="fc-example">' + esc(card.example) + '</div>' : '') +
                '<div class="fc-audio-row">' +
                  '<button type="button" class="btn btn-outline btn-sm" id="fc-speak-ex">🔊 Nghe câu ví dụ</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="fc-rate-row">' +
            '<button type="button" class="btn btn-outline" id="fc-miss" style="border-color:#FCA5A5;color:#991B1B;">😅 Chưa nhớ lắm (về Hộp 1)</button>' +
            '<button type="button" class="btn btn-success" id="fc-know">✓ Đã thuộc (lên Hộp)</button>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;gap:10px;">' +
            '<button type="button" class="btn btn-outline btn-sm" id="fc-prev">← Thẻ trước</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="fc-flip-btn">🔄 Lật thẻ</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="fc-next">Thẻ sau →</button>' +
          '</div>';
      }

      let grammarHtml = '';
      if (curUnit && (curUnit.grammar || []).length) {
        grammarHtml =
          '<div class="grammar-box">' +
            '<h3 style="margin-bottom:8px;">📌 Thẻ ghi nhớ ngữ pháp — ' + esc(curUnit.shortTitle || curUnit.title) + '</h3>' +
            curUnit.grammar.map(function (g) {
              return '<div style="margin-bottom:10px;">' +
                '<strong>' + esc(g.title) + ':</strong> <span class="grammar-pattern">' + esc(g.pattern) + '</span>' +
                (showVi && g.vi ? '<div class="small muted">' + esc(g.vi) + '</div>' : '') +
                (g.example ? '<div class="small" style="font-weight:700;">Ví dụ: ' + esc(g.example) + '</div>' : '') +
              '</div>';
            }).join('') +
          '</div>';
      }

      container.innerHTML =
        '<div class="section-header">' +
          '<h2>🃏 Phòng thẻ từ mới (Leitner 3 hộp)</h2>' +
          '<button type="button" class="btn btn-outline btn-sm" id="fc-listen-toggle">' +
            (listenMode ? '🎧 Đang bật Nghe → Đoán' : '🎧 Chế độ Nghe → Đoán') +
          '</button>' +
        '</div>' +
        '<div class="toolbar">' +
          '<div class="field" style="flex:1 1 200px;"><label for="fc-unit">Unit</label><select id="fc-unit">' + unitOpts + '</select></div>' +
          '<div class="field" style="flex:1 1 180px;"><label for="fc-group">Nhóm từ</label><select id="fc-group">' + groupOpts + '</select></div>' +
        '</div>' +
        '<div class="flashcard-stage">' +
          '<div class="leitner-strip">' +
            '<button type="button" class="box-pill b1" data-box="1" style="cursor:pointer;' + (filterBox === 1 ? 'outline:3px solid #EF4444;' : '') + '">Hộp 1: Cần ôn<br>' + counts[1] + ' thẻ</button>' +
            '<button type="button" class="box-pill b2" data-box="2" style="cursor:pointer;' + (filterBox === 2 ? 'outline:3px solid #F59E0B;' : '') + '">Hộp 2: Tạm nhớ<br>' + counts[2] + ' thẻ</button>' +
            '<button type="button" class="box-pill b3" data-box="3" style="cursor:pointer;' + (filterBox === 3 ? 'outline:3px solid #16A34A;' : '') + '">Hộp 3: Đã vững<br>' + counts[3] + ' thẻ</button>' +
            '<button type="button" class="box-pill" data-box="0" style="cursor:pointer;' + (filterBox === 0 ? 'outline:3px solid var(--brand);' : '') + '">Tất cả<br>' + (counts[1] + counts[2] + counts[3]) + ' thẻ</button>' +
          '</div>' +
          cardHtml +
          grammarHtml +
        '</div>';

      container.querySelector('#fc-unit').onchange = function (e) {
        selectedUnitId = e.target.value;
        selectedGroup = 'ALL';
        cardIdx = 0;
        flipped = false;
        render();
      };
      container.querySelector('#fc-group').onchange = function (e) {
        selectedGroup = e.target.value;
        cardIdx = 0;
        flipped = false;
        render();
      };
      container.querySelector('#fc-listen-toggle').onclick = function () {
        listenMode = !listenMode;
        flipped = false;
        render();
      };
      container.querySelectorAll('[data-box]').forEach(function (btn) {
        btn.onclick = function () {
          filterBox = Number(btn.getAttribute('data-box'));
          cardIdx = 0;
          flipped = false;
          render();
        };
      });

      const resetBtn = container.querySelector('#fc-reset-filter');
      if (resetBtn) resetBtn.onclick = function () { filterBox = 0; selectedGroup = 'ALL'; render(); };

      if (deck.length > 0) {
        const card = deck[cardIdx];
        const cardEl = container.querySelector('#fc-card');
        cardEl.onclick = function (e) {
          if (e.target.closest('button')) return;
          flipped = !flipped;
          cardEl.classList.toggle('flipped', flipped);
        };
        container.querySelector('#fc-flip-btn').onclick = function () {
          flipped = !flipped;
          cardEl.classList.toggle('flipped', flipped);
        };
        container.querySelector('#fc-speak-1').onclick = function (e) {
          e.stopPropagation();
          TQ.speaking.speak(card.word, 1.0, pack.manifest.language.target);
        };
        container.querySelector('#fc-speak-slow').onclick = function (e) {
          e.stopPropagation();
          TQ.speaking.speak(card.word, 0.72, pack.manifest.language.target);
        };
        container.querySelector('#fc-speak-ex').onclick = function (e) {
          e.stopPropagation();
          TQ.speaking.speak(card.example || card.word, 0.95, pack.manifest.language.target);
        };
        container.querySelector('#fc-prev').onclick = function () {
          cardIdx = (cardIdx - 1 + deck.length) % deck.length;
          flipped = false;
          render();
        };
        container.querySelector('#fc-next').onclick = function () {
          cardIdx = (cardIdx + 1) % deck.length;
          flipped = false;
          render();
        };

        function handleRate(known) {
          TQ.leitner.rateVocab(pack.manifest.id, card._unitId, card.id, known);
          ratedInSession++;
          if (known) {
            TQ.state.stars = (TQ.state.stars || 0) + 1;
            TQ.persist();
            TQ.syncTopbar();
            TQ.utils.playSfx('ok');
          } else {
            TQ.utils.playSfx('err');
          }
          if (ratedInSession >= Math.min(5, Math.max(3, deck.length)) && selectedUnitId !== 'ALL') {
            TQ.leitner.earnSticker(pack.manifest.id, selectedUnitId, 'vocab');
          }
          if (filterBox === 0) {
            cardIdx = (cardIdx + 1) % deck.length;
          }
          flipped = false;
          render();
        }

        container.querySelector('#fc-know').onclick = function () { handleRate(true); };
        container.querySelector('#fc-miss').onclick = function () { handleRate(false); };
      }
    }

    render();
  };
})(window);
