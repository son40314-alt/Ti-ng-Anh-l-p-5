(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  TQ.views = TQ.views || {};

  TQ.views.games = function (container) {
    const pack = TQ.packs.getActive();
    if (!pack) return;
    const esc = TQ.utils.escapeHtml;
    const params = TQ.routeParams || {};
    TQ.routeParams = {};

    let selectedUnitId = params.unitId || (pack.units[0] ? pack.units[0].id : '');
    let mode = params.mode || 'quiz';
    let activeReviewId = params.reviewId || (pack.reviews && pack.reviews[0] ? pack.reviews[0].id : '');

    function getUnit() {
      return TQ.packs.getUnit(pack, selectedUnitId) || pack.units[0];
    }

    function availableModes(unit) {
      const list = [{ id: 'quiz', label: '🫧 Trắc nghiệm' }];
      if ((unit.questions || []).some(function (q) { return q.type === 'order'; })) {
        list.push({ id: 'train', label: '🚂 Xếp tàu câu' });
      }
      if ((unit.phonics || []).length && TQ.packs.isModuleEnabled(pack, 'phonics')) {
        list.push({ id: 'phonics', label: '🎵 Bắt âm Phonics' });
      }
      if ((unit.memoryPairs || []).length) {
        list.push({ id: 'memory', label: '🧠 Lật cặp V1–V2' });
      }
      if (unit.sortActivity && (unit.sortActivity.items || []).length) {
        list.push({ id: 'sort', label: '📦 ' + unit.sortActivity.title.split('(')[0].trim() });
      }
      if (unit.reading && (unit.reading.sentences || []).length) {
        list.push({ id: 'reading', label: '📖 Đọc hiểu' });
      }
      if ((pack.reviews || []).length && TQ.packs.isModuleEnabled(pack, 'treasure_hunt')) {
        list.push({ id: 'review', label: '🏆 Treasure Hunt' });
      }
      return list;
    }

    function renderShell() {
      const unit = getUnit();
      const modes = availableModes(unit);
      if (!modes.some(function (m) { return m.id === mode; })) mode = modes[0].id;

      const unitOpts = pack.units.map(function (u) {
        return '<option value="' + esc(u.id) + '"' + (u.id === unit.id ? ' selected' : '') + '>' + esc(u.shortTitle || u.title) + '</option>';
      }).join('');

      container.innerHTML =
        '<div class="section-header"><h2>🎮 Sân chơi ôn tập</h2></div>' +
        '<div class="toolbar">' +
          '<div class="field" style="flex:1 1 240px;"><label for="gm-unit">Chọn Unit</label><select id="gm-unit">' + unitOpts + '</select></div>' +
        '</div>' +
        '<div class="subtabs">' +
          modes.map(function (m) {
            return '<button type="button" class="subtab-btn' + (m.id === mode ? ' active' : '') + '" data-mode="' + esc(m.id) + '">' + esc(m.label) + '</button>';
          }).join('') +
        '</div>' +
        '<div id="game-stage" class="game-arena"></div>';

      container.querySelector('#gm-unit').onchange = function (e) {
        selectedUnitId = e.target.value;
        renderShell();
      };
      container.querySelectorAll('[data-mode]').forEach(function (b) {
        b.onclick = function () {
          mode = b.getAttribute('data-mode');
          renderShell();
        };
      });

      const stage = container.querySelector('#game-stage');
      if (mode === 'quiz') renderBubbleQuiz(stage, pack, unit);
      else if (mode === 'train') renderSentenceTrain(stage, pack, unit);
      else if (mode === 'phonics') renderPhonicsCatcher(stage, pack, unit);
      else if (mode === 'memory') renderMemoryFlip(stage, pack, unit);
      else if (mode === 'sort') renderSortLab(stage, pack, unit);
      else if (mode === 'reading') renderReadingStory(stage, pack, unit);
      else if (mode === 'review') renderTreasureHunt(stage, pack, activeReviewId, function (id) {
        activeReviewId = id;
        renderShell();
      });
    }

    function renderBubbleQuiz(stage, pack, unit, customQuestions, onComplete, titleLabel) {
      const pool = customQuestions || (unit.questions || []).filter(function (q) {
        return q.type === 'mcq' || q.type === 'fill_blank';
      });
      if (!pool.length) {
        stage.innerHTML = '<div class="card"><p>Chưa có câu hỏi trắc nghiệm / điền từ ở mục này.</p></div>';
        return;
      }
      const list = TQ.utils.shuffle(pool);
      let idx = 0;
      let score = 0;

      function show() {
        if (idx >= list.length) {
          const pct = Math.round((score / list.length) * 100);
          if (onComplete) onComplete(pct, score, list.length);
          else {
            TQ.state.stars = (TQ.state.stars || 0) + (pct >= 70 ? 4 : 2);
            TQ.persist();
            TQ.syncTopbar();
            if (pct >= 60) TQ.leitner.earnSticker(pack.manifest.id, unit.id, 'game');
          }
          stage.innerHTML =
            '<div class="card" style="text-align:center;">' +
              '<h2>' + (pct >= 70 ? '🌟 Tuyệt vời!' : '👏 Cố gắng thêm chút nữa!') + '</h2>' +
              '<p style="font-size:1.1rem;font-weight:700;">Bạn đúng <strong>' + score + '/' + list.length + '</strong> câu (' + pct + '%).</p>' +
              '<button type="button" class="btn btn-primary" id="bq-restart">Chơi lại</button>' +
            '</div>';
          stage.querySelector('#bq-restart').onclick = function () { idx = 0; score = 0; show(); };
          return;
        }

        const q = list[idx];
        const showVi = TQ.state.settings.showVi;
        let body = '';
        if (q.type === 'mcq') {
          body = '<div class="bubble-grid">' +
            TQ.utils.shuffle(q.choices || []).map(function (c) {
              return '<button type="button" class="choice-btn bq-opt" data-val="' + esc(c) + '">' + esc(c) + '</button>';
            }).join('') +
            '</div>';
        } else {
          body = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0;">' +
            '<input type="text" class="input" id="bq-fill" style="flex:1 1 220px;" placeholder="Gõ đáp án..." />' +
            '<button type="button" class="btn btn-primary" id="bq-submit">Kiểm tra</button>' +
            '</div>' +
            (q.hint ? '<div class="small muted">Gợi ý: ' + esc(q.hint) + '</div>' : '');
        }

        stage.innerHTML =
          '<div class="card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
              '<span class="tag">' + esc(titleLabel || unit.shortTitle || unit.title) + '</span>' +
              '<strong>Câu ' + (idx + 1) + '/' + list.length + ' • Đúng: ' + score + '</strong>' +
            '</div>' +
            '<div class="progress-bar" style="margin-bottom:14px;"><div class="progress-fill" style="width:' + Math.round((idx / list.length) * 100) + '%;"></div></div>' +
            '<p style="font-size:1.2rem;font-weight:800;">' + esc(q.prompt) + '</p>' +
            body +
            '<div id="bq-fb" style="margin-top:12px;"></div>' +
          '</div>';

        let answered = false;
        function check(val, clickedBtn) {
          if (answered) return;
          answered = true;
          const res = TQ.grader.gradeQuestion(q, { value: val });
          const fb = stage.querySelector('#bq-fb');
          if (res.isCorrect) {
            score++;
            TQ.utils.playSfx('ok');
            if (clickedBtn) clickedBtn.classList.add('correct');
            TQ.leitner.clearRetryQuestion(pack.manifest.id, q.id);
            fb.innerHTML = '<div class="card-flat" style="background:var(--success-soft);border-color:var(--success);">' +
              '<strong>Chính xác!</strong> ' + (showVi && q.explain ? esc(q.explain) : '') +
              '</div><div style="text-align:right;margin-top:10px;"><button type="button" class="btn btn-success btn-sm" id="bq-next">Tiếp theo →</button></div>';
          } else {
            TQ.utils.playSfx('err');
            if (clickedBtn) clickedBtn.classList.add('wrong');
            TQ.leitner.pushRetryQuestion(pack.manifest.id, q.id);
            fb.innerHTML = '<div class="card-flat" style="background:var(--warn-soft);border-color:var(--warn);">' +
              '<strong>Thử nhớ lại nhé!</strong> Đáp án đúng: <strong>' + esc(q.answer) + '</strong>. ' +
              (showVi && q.explain ? esc(q.explain) : '') +
              '</div><div style="text-align:right;margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" id="bq-next">Câu tiếp →</button></div>';
          }
          stage.querySelectorAll('.bq-opt, #bq-submit, #bq-fill').forEach(function (el) { el.disabled = true; });
          stage.querySelector('#bq-next').onclick = function () { idx++; show(); };
        }

        if (q.type === 'mcq') {
          stage.querySelectorAll('.bq-opt').forEach(function (btn) {
            btn.onclick = function () { check(btn.getAttribute('data-val'), btn); };
          });
        } else {
          const inp = stage.querySelector('#bq-fill');
          stage.querySelector('#bq-submit').onclick = function () { check(inp.value, null); };
          inp.onkeydown = function (e) { if (e.key === 'Enter') check(inp.value, null); };
        }
      }
      show();
    }

    function renderSentenceTrain(stage, pack, unit) {
      const qs = (unit.questions || []).filter(function (q) { return q.type === 'order'; });
      if (!qs.length) {
        stage.innerHTML = '<div class="card"><p>Unit này chưa có bài tập sắp xếp câu.</p></div>';
        return;
      }
      let idx = 0;

      function show() {
        const q = qs[idx];
        const bank = TQ.utils.shuffle((q.tokens || []).map(function (t, i) { return { id: i, text: t }; }));
        let chosen = [];

        function draw() {
          stage.innerHTML =
            '<div class="card">' +
              '<div style="display:flex;justify-content:space-between;margin-bottom:8px;">' +
                '<span class="tag tag-purple">🚂 Xếp tàu câu</span>' +
                '<strong>Câu ' + (idx + 1) + '/' + qs.length + '</strong>' +
              '</div>' +
              '<p style="font-size:1.1rem;font-weight:800;">' + esc(q.prompt) + '</p>' +
              '<div class="small muted" style="margin-bottom:6px;">Toa tàu câu của bạn (chạm từ để gỡ):</div>' +
              '<div class="train-track" id="tr-track">' +
                (chosen.length
                  ? chosen.map(function (c, pos) { return '<button type="button" class="word-tile" data-rm="' + pos + '">' + esc(c.text) + '</button>'; }).join('')
                  : '<span class="small muted">Chạm các từ ở bên dưới để xếp vào đây...</span>') +
              '</div>' +
              '<div class="small muted" style="margin:12px 0 6px;">Kho từ:</div>' +
              '<div class="word-bank">' +
                bank.map(function (b) {
                  const used = chosen.some(function (c) { return c.id === b.id; });
                  return '<button type="button" class="word-tile' + (used ? ' used' : '') + '" data-add="' + b.id + '"' + (used ? ' disabled' : '') + '>' + esc(b.text) + '</button>';
                }).join('') +
              '</div>' +
              '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">' +
                '<button type="button" class="btn btn-primary" id="tr-check">Kiểm tra câu</button>' +
                '<button type="button" class="btn btn-outline" id="tr-clear">Xếp lại</button>' +
                '<button type="button" class="btn btn-outline" id="tr-listen">🔊 Nghe câu mẫu</button>' +
              '</div>' +
              '<div id="tr-fb" style="margin-top:12px;"></div>' +
            '</div>';

          stage.querySelectorAll('[data-add]').forEach(function (b) {
            b.onclick = function () {
              const id = Number(b.getAttribute('data-add'));
              const item = bank.find(function (x) { return x.id === id; });
              if (item) { chosen.push(item); draw(); }
            };
          });
          stage.querySelectorAll('[data-rm]').forEach(function (b) {
            b.onclick = function () {
              chosen.splice(Number(b.getAttribute('data-rm')), 1);
              draw();
            };
          });
          stage.querySelector('#tr-clear').onclick = function () { chosen = []; draw(); };
          stage.querySelector('#tr-listen').onclick = function () { TQ.speaking.speak(q.answer, 0.9, pack.manifest.language.target); };
          stage.querySelector('#tr-check').onclick = function () {
            const built = chosen.map(function (c) { return c.text; }).join(' ');
            const res = TQ.grader.gradeQuestion(q, { value: built });
            const fb = stage.querySelector('#tr-fb');
            if (res.isCorrect) {
              TQ.utils.playSfx('ok');
              TQ.leitner.earnSticker(pack.manifest.id, unit.id, 'game');
              fb.innerHTML = '<div class="card-flat" style="background:var(--success-soft);border-color:var(--success);"><strong>Đúng rồi!</strong> ' + esc(q.answer) +
                (TQ.state.settings.showVi && q.explain ? '<div class="small">' + esc(q.explain) + '</div>' : '') + '</div>' +
                (idx + 1 < qs.length ? '<button type="button" class="btn btn-success btn-sm" id="tr-next" style="margin-top:10px;">Câu tiếp →</button>' : '');
              const nx = stage.querySelector('#tr-next');
              if (nx) nx.onclick = function () { idx++; show(); };
            } else {
              TQ.utils.playSfx('err');
              TQ.leitner.pushRetryQuestion(pack.manifest.id, q.id);
              fb.innerHTML = '<div class="card-flat" style="background:var(--warn-soft);border-color:var(--warn);"><strong>Chưa khớp lắm.</strong> Gợi ý: ' + esc(q.answer) + '</div>';
            }
          };
        }
        draw();
      }
      show();
    }

    function renderPhonicsCatcher(stage, pack, unit) {
      const pSet = (unit.phonics || [])[0];
      if (!pSet) {
        stage.innerHTML = '<div class="card"><p>Unit này không có cặp âm Phonics.</p></div>';
        return;
      }
      const items = TQ.utils.shuffle(pSet.items || []);
      let idx = 0;
      let score = 0;

      function draw() {
        if (idx >= items.length) {
          TQ.leitner.earnSticker(pack.manifest.id, unit.id, 'game');
          stage.innerHTML = '<div class="card" style="text-align:center;"><h2>🎵 Hoàn thành Bắt âm Phonics!</h2><p>Đúng <strong>' + score + '/' + items.length + '</strong> từ.</p><button type="button" class="btn btn-primary" id="ph-re">Chơi lại</button></div>';
          stage.querySelector('#ph-re').onclick = function () { idx = 0; score = 0; draw(); };
          return;
        }
        const cur = items[idx];
        stage.innerHTML =
          '<div class="card" style="text-align:center;">' +
            '<span class="tag tag-purple">Từ ' + (idx + 1) + '/' + items.length + ' • Đúng: ' + score + '</span>' +
            '<p class="muted" style="margin-top:8px;">Nghe và thả từ vào đúng rổ âm:</p>' +
            '<div style="font-family:var(--font-display);font-size:2.1rem;font-weight:700;color:var(--brand-dark);margin:8px 0;">' + esc(cur.word) + '</div>' +
            '<button type="button" class="btn btn-outline btn-sm" id="ph-say">🔊 Nghe phát âm</button>' +
            '<div class="buckets-row">' +
              '<button type="button" class="bucket-btn" data-sound="' + esc(pSet.pair[0]) + '">' + esc(pSet.pair[0]) + '<span class="small muted">Nhấn để thả vào rổ này</span></button>' +
              '<button type="button" class="bucket-btn alt" data-sound="' + esc(pSet.pair[1]) + '">' + esc(pSet.pair[1]) + '<span class="small muted">Nhấn để thả vào rổ này</span></button>' +
            '</div>' +
            '<div id="ph-fb" style="margin-top:12px;"></div>' +
          '</div>';
        stage.querySelector('#ph-say').onclick = function () { TQ.speaking.speak(cur.word, 0.9, pack.manifest.language.target); };
        stage.querySelectorAll('[data-sound]').forEach(function (btn) {
          btn.onclick = function () {
            const pick = btn.getAttribute('data-sound');
            const fb = stage.querySelector('#ph-fb');
            if (pick === cur.sound) {
              score++;
              TQ.utils.playSfx('ok');
              fb.innerHTML = '<div class="tag tag-green">Chuẩn rồi! ' + esc(cur.word) + ' → ' + esc(cur.sound) + '</div>';
              setTimeout(function () { idx++; draw(); }, 550);
            } else {
              TQ.utils.playSfx('err');
              fb.innerHTML = '<div class="tag tag-amber">Chưa đúng, từ "' + esc(cur.word) + '" thuộc rổ "' + esc(cur.sound) + '"!</div>';
              setTimeout(function () { idx++; draw(); }, 950);
            }
          };
        });
      }
      draw();
    }

    function renderMemoryFlip(stage, pack, unit) {
      const pairs = (unit.memoryPairs || []).slice(0, 8);
      if (!pairs.length) {
        stage.innerHTML = '<div class="card"><p>Chưa có cặp thẻ V1–V2 cho Unit này.</p></div>';
        return;
      }
      let cards = [];
      pairs.forEach(function (p, i) {
        cards.push({ id: i + 'a', pairId: i, text: p.left, tag: 'V1' });
        cards.push({ id: i + 'b', pairId: i, text: p.right, tag: 'V2' });
      });
      cards = TQ.utils.shuffle(cards);
      let open = [];
      const matched = {};
      let moves = 0;

      function draw() {
        const doneCount = Object.keys(matched).length;
        stage.innerHTML =
          '<div class="card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
              '<h3>🧠 Lật cặp động từ V1 – V2</h3>' +
              '<span class="tag tag-green">Đã ghép: ' + doneCount + '/' + pairs.length + ' • Lượt lật: ' + moves + '</span>' +
            '</div>' +
            '<div class="memory-grid">' +
              cards.map(function (c, i) {
                const isM = Boolean(matched[c.pairId]);
                const isO = open.indexOf(i) >= 0;
                return '<button type="button" class="mem-card' + (isM ? ' matched' : isO ? ' revealed' : '') + '" data-i="' + i + '"' + (isM ? ' disabled' : '') + '>' +
                  (isM || isO ? esc(c.text) : '?') +
                '</button>';
              }).join('') +
            '</div>' +
            (doneCount === pairs.length
              ? '<div class="card-flat" style="margin-top:14px;background:var(--success-soft);border-color:var(--success);text-align:center;"><strong>Hoàn thành xuất sắc!</strong> Bạn ghép xong trong ' + moves + ' lượt. <button type="button" class="btn btn-primary btn-sm" id="mem-re" style="margin-left:8px;">Chơi lại</button></div>'
              : '') +
          '</div>';

        const re = stage.querySelector('#mem-re');
        if (re) re.onclick = function () { renderMemoryFlip(stage, pack, unit); };

        stage.querySelectorAll('[data-i]').forEach(function (btn) {
          btn.onclick = function () {
            const idx = Number(btn.getAttribute('data-i'));
            if (open.length >= 2 || open.indexOf(idx) >= 0) return;
            open.push(idx);
            draw();
            if (open.length === 2) {
              moves++;
              const a = cards[open[0]];
              const b = cards[open[1]];
              if (a.pairId === b.pairId) {
                matched[a.pairId] = true;
                TQ.utils.playSfx('ok');
                open = [];
                if (Object.keys(matched).length === pairs.length) {
                  TQ.leitner.earnSticker(pack.manifest.id, unit.id, 'game');
                }
                draw();
              } else {
                TQ.utils.playSfx('err');
                setTimeout(function () { open = []; draw(); }, 700);
              }
            }
          };
        });
      }
      draw();
    }

    function renderSortLab(stage, pack, unit) {
      const act = unit.sortActivity;
      if (!act) return;
      const items = TQ.utils.shuffle(act.items || []);
      let idx = 0;
      let score = 0;

      function draw() {
        if (idx >= items.length) {
          TQ.leitner.earnSticker(pack.manifest.id, unit.id, 'game');
          stage.innerHTML = '<div class="card" style="text-align:center;"><h2>📦 Hoàn thành ' + esc(act.title) + '!</h2><p>Xếp đúng <strong>' + score + '/' + items.length + '</strong> mục.</p><button type="button" class="btn btn-primary" id="sl-re">Chơi lại</button></div>';
          stage.querySelector('#sl-re').onclick = function () { idx = 0; score = 0; draw(); };
          return;
        }
        const cur = items[idx];
        stage.innerHTML =
          '<div class="card" style="text-align:center;">' +
            '<h3>' + esc(act.title) + '</h3>' +
            '<p class="muted small">' + esc(act.instruction || '') + '</p>' +
            '<div class="tag" style="margin:6px 0;">Mục ' + (idx + 1) + '/' + items.length + ' • Đúng: ' + score + '</div>' +
            '<div style="font-family:var(--font-display);font-size:1.7rem;font-weight:700;margin:14px 0;color:var(--brand-dark);">' + esc(cur.text) + '</div>' +
            '<div class="buckets-row">' +
              act.categories.map(function (cat, ci) {
                return '<button type="button" class="bucket-btn' + (ci % 2 === 1 ? ' alt' : '') + '" data-cat="' + esc(cat) + '">' + esc(cat) + '</button>';
              }).join('') +
            '</div>' +
            '<div id="sl-fb" style="margin-top:12px;"></div>' +
          '</div>';

        stage.querySelectorAll('[data-cat]').forEach(function (btn) {
          btn.onclick = function () {
            const pick = btn.getAttribute('data-cat');
            const fb = stage.querySelector('#sl-fb');
            if (pick === cur.category) {
              score++;
              TQ.utils.playSfx('ok');
              fb.innerHTML = '<span class="tag tag-green">Đúng! ' + esc(cur.text) + ' → ' + esc(cur.category) + '</span>';
            } else {
              TQ.utils.playSfx('err');
              fb.innerHTML = '<span class="tag tag-amber">Nên xếp vào: ' + esc(cur.category) + '</span>';
            }
            setTimeout(function () { idx++; draw(); }, 750);
          };
        });
      }
      draw();
    }

    function renderReadingStory(stage, pack, unit) {
      const rd = unit.reading;
      if (!rd) return;
      stage.innerHTML =
        '<div class="card">' +
          '<div class="section-header"><h3>📖 ' + esc(rd.title) + '</h3><button type="button" class="btn btn-outline btn-sm" id="rd-all">🔊 Đọc cả đoạn</button></div>' +
          ((rd.newWords || []).length
            ? '<div style="margin-bottom:12px;"><strong class="small muted">Từ khóa: </strong>' +
              rd.newWords.map(function (w) { return '<span class="tag tag-amber" style="margin-right:6px;">' + esc(w) + '</span>'; }).join('') +
              '</div>'
            : '') +
          (rd.sentences || []).map(function (s, i) {
            return '<div class="story-sentence">' +
              '<button type="button" class="btn btn-outline btn-sm" data-say="' + i + '" style="min-height:36px;padding:4px 10px;">🔊</button>' +
              '<span style="font-weight:700;">' + esc(s) + '</span>' +
            '</div>';
          }).join('') +
          '<div id="rd-quiz" style="margin-top:18px;"></div>' +
        '</div>';

      stage.querySelector('#rd-all').onclick = function () {
        TQ.speaking.speak((rd.sentences || []).join(' '), 0.9, pack.manifest.language.target);
      };
      stage.querySelectorAll('[data-say]').forEach(function (b) {
        b.onclick = function () {
          TQ.speaking.speak(rd.sentences[Number(b.getAttribute('data-say'))], 0.9, pack.manifest.language.target);
        };
      });

      if ((rd.questions || []).length) {
        renderBubbleQuiz(stage.querySelector('#rd-quiz'), pack, unit, rd.questions, function (pct, sc, tot) {
          if (pct >= 50) TQ.leitner.earnSticker(pack.manifest.id, unit.id, 'game');
        }, 'Câu hỏi đọc hiểu');
      }
    }

    function renderTreasureHunt(stage, pack, reviewId, onSwitch) {
      const reviews = pack.reviews || [];
      if (!reviews.length) return;
      const rev = reviews.find(function (r) { return r.id === reviewId; }) || reviews[0];
      const switcher =
        '<div class="subtabs">' +
        reviews.map(function (r) {
          return '<button type="button" class="subtab-btn' + (r.id === rev.id ? ' active' : '') + '" data-rid="' + esc(r.id) + '">🏆 ' + esc(r.title.split(':')[0]) + '</button>';
        }).join('') +
        '</div><div id="th-stage"></div>';
      stage.innerHTML = switcher;
      stage.querySelectorAll('[data-rid]').forEach(function (b) {
        b.onclick = function () { onSwitch(b.getAttribute('data-rid')); };
      });
      renderBubbleQuiz(stage.querySelector('#th-stage'), pack, getUnit(), rev.questions || [], function (pct) {
        const prog = TQ.leitner.ensurePackProgress(pack.manifest.id);
        prog.reviewScores[rev.id] = Math.max(prog.reviewScores[rev.id] || 0, pct);
        TQ.state.stars = (TQ.state.stars || 0) + (pct >= 75 ? 10 : 4);
        TQ.persist();
        TQ.syncTopbar();
        TQ.utils.toast('Đã lưu kỷ lục ' + rev.title + ': ' + pct + '%', 'ok');
      }, rev.title);
    }

    renderShell();
  };
})(window);
