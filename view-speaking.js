(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  TQ.views = TQ.views || {};

  let activeRecorder = null;

  TQ.views.speakingCleanup = function () {
    if (activeRecorder) {
      activeRecorder.cleanup();
      activeRecorder = null;
    }
  };

  TQ.views.speaking = function (container) {
    TQ.views.speakingCleanup();
    const pack = TQ.packs.getActive();
    if (!pack) return;
    const esc = TQ.utils.escapeHtml;
    const params = TQ.routeParams || {};
    TQ.routeParams = {};

    let selectedUnitId = params.unitId || (pack.units[0] ? pack.units[0].id : '');
    let promptIdx = 0;
    let recordedUrl = null;
    let lastDiff = null;
    let lastSpoken = '';
    let isListening = false;
    let isRecording = false;
    let selfChecks = [false, false, false];
    activeRecorder = TQ.speaking.createAudioRecorder();

    function getPrompts(unit) {
      const list = (unit.speakingPrompts || []).slice();
      if (!list.length) {
        (unit.vocab || []).slice(0, 4).forEach(function (v) {
          list.push({ id: 'sp_' + v.id, level: 'word', prompt: 'Đọc từ vựng', target: v.word, vi: v.meaning });
        });
      }
      return list;
    }

    function render() {
      const unit = TQ.packs.getUnit(pack, selectedUnitId) || pack.units[0];
      const prompts = getPrompts(unit);
      if (promptIdx >= prompts.length) promptIdx = 0;
      const cur = prompts[promptIdx];
      const hasRecog = TQ.speaking.supportsRecognition();
      const hasRec = TQ.speaking.supportsRecorder();
      const showVi = TQ.state.settings.showVi;

      const unitOpts = pack.units.map(function (u) {
        return '<option value="' + esc(u.id) + '"' + (u.id === unit.id ? ' selected' : '') + '>' + esc(u.shortTitle || u.title) + '</option>';
      }).join('');

      const levelLabel = cur.level === 'roleplay' ? '💬 Hội thoại nhập vai' : cur.level === 'word' ? '🔤 Từ & Phonics' : '📝 Đọc câu';
      const characterId = String(cur.character || TQ.state.mascot || 'kate').toLowerCase();

      let diffHtml = '';
      if (lastDiff) {
        diffHtml =
          '<div style="margin-top:12px;">' +
            '<div class="small muted" style="font-weight:800;margin-bottom:6px;">Kết quả nhận diện (' + lastDiff.accuracy + '% khớp):</div>' +
            '<div class="word-diff-line">' +
              lastDiff.words.map(function (w) {
                const cls = w.status === 'ok' ? 'diff-ok' : w.status === 'mid' ? 'diff-mid' : 'diff-miss';
                return '<span class="diff-word ' + cls + '">' + esc(w.text) + '</span>';
              }).join('') +
            '</div>' +
            '<div class="small muted" style="margin-top:6px;">Máy nghe được: "' + esc(lastSpoken) + '"</div>' +
          '</div>';
      }

      container.innerHTML =
        '<div class="section-header"><h2>🎤 Góc luyện nói (2 lớp)</h2></div>' +
        '<div class="toolbar">' +
          '<div class="field" style="flex:1 1 240px;"><label for="sp-unit">Chọn Unit</label><select id="sp-unit">' + unitOpts + '</select></div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
            '<span class="tag ' + (hasRecog ? 'tag-green' : 'tag-gray') + '">Nhận diện giọng: ' + (hasRecog ? 'Sẵn sàng' : 'Không hỗ trợ') + '</span>' +
            '<span class="tag ' + (hasRec ? 'tag-green' : 'tag-gray') + '">Ghi âm tự nghe: ' + (hasRec ? 'Sẵn sàng' : 'Không hỗ trợ') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="card" style="max-width:740px;margin:0 auto;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
            '<span class="tag tag-purple">' + levelLabel + '</span>' +
            '<strong>Bài ' + (promptIdx + 1) + '/' + prompts.length + '</strong>' +
          '</div>' +
          (cur.level === 'roleplay'
            ? '<div class="card-flat" style="display:flex;align-items:center;gap:14px;margin-bottom:12px;">' +
                '<div style="width:66px;height:66px;flex-shrink:0;">' + TQ.icons.renderMascot(characterId, 'none') + '</div>' +
                '<div>' +
                  '<div class="small muted" style="font-weight:800;">' + esc(cur.character || 'Bạn học') + ' hỏi:</div>' +
                  '<div style="font-size:1.15rem;font-weight:800;">"' + esc(cur.question || cur.prompt) + '"</div>' +
                  '<button type="button" class="btn btn-outline btn-sm" id="sp-say-q" style="margin-top:6px;">🔊 Nghe câu hỏi</button>' +
                '</div>' +
              '</div>'
            : '<p class="muted" style="margin:0 0 6px;font-weight:700;">' + esc(cur.prompt) + '</p>') +
          '<div style="font-family:var(--font-display);font-size:clamp(1.35rem,3vw,1.75rem);font-weight:700;color:var(--brand-dark);margin:8px 0;">' +
            esc(cur.target) +
          '</div>' +
          (showVi && cur.vi ? '<div class="small muted" style="margin-bottom:12px;">Nghĩa / gợi ý: ' + esc(cur.vi) + '</div>' : '') +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:14px 0;">' +
            '<button type="button" class="btn btn-outline" id="sp-listen-1">🔊 Nghe mẫu</button>' +
            '<button type="button" class="btn btn-outline" id="sp-listen-slow">🐢 Nghe chậm</button>' +
            '<button type="button" class="btn btn-primary" id="sp-recog"' + (hasRecog ? '' : ' disabled') + '>' +
              (isListening ? '⏳ Đang nghe bé nói...' : '🗣️ Đọc để chấm thử') +
            '</button>' +
            '<button type="button" class="btn btn-accent record-btn' + (isRecording ? ' recording' : '') + '" id="sp-record"' + (hasRec ? '' : ' disabled') + '>' +
              (isRecording ? '⏹ Dừng ghi âm' : '🎙️ Ghi âm tự nghe') +
            '</button>' +
          '</div>' +
          (!hasRecog
            ? '<div class="small muted">Trình duyệt hiện tại không bật SpeechRecognition (nên dùng Chrome/Edge trên HTTPS Netlify). Bé vẫn có thể ghi âm tự nghe lại hoặc tự đọc to rồi tích bảng bên dưới.</div>'
            : '') +
          diffHtml +
          (recordedUrl
            ? '<div class="card-flat" style="margin-top:12px;">' +
                '<div class="small muted" style="font-weight:800;margin-bottom:6px;">Nghe lại giọng của mình:</div>' +
                '<audio controls src="' + recordedUrl + '" style="width:100%;"></audio>' +
              '</div>'
            : '') +
          '<div style="margin-top:16px;">' +
            '<strong class="small muted">Tự đánh giá sau khi đọc to (Lớp 2 dự phòng):</strong>' +
            '<div class="self-check-list">' +
              ['Mình đọc rõ từng từ', 'Mình đọc đủ ý của câu', 'Mình đọc to và tự tin'].map(function (txt, ci) {
                return '<label class="check-row"><input type="checkbox" data-ci="' + ci + '"' + (selfChecks[ci] ? ' checked' : '') + ' /> ' + txt + '</label>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:16px;">' +
            '<button type="button" class="btn btn-outline btn-sm" id="sp-prev">← Bài trước</button>' +
            '<button type="button" class="btn btn-success" id="sp-done">✓ Hoàn thành lượt nói</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="sp-next">Bài sau →</button>' +
          '</div>' +
        '</div>';

      container.querySelector('#sp-unit').onchange = function (e) {
        selectedUnitId = e.target.value;
        promptIdx = 0;
        lastDiff = null;
        lastSpoken = '';
        recordedUrl = null;
        selfChecks = [false, false, false];
        render();
      };

      const sayQ = container.querySelector('#sp-say-q');
      if (sayQ) sayQ.onclick = function () { TQ.speaking.speak(cur.question, 0.95, pack.manifest.language.target); };

      container.querySelector('#sp-listen-1').onclick = function () { TQ.speaking.speak(cur.target, 1.0, pack.manifest.language.target); };
      container.querySelector('#sp-listen-slow').onclick = function () { TQ.speaking.speak(cur.target, 0.72, pack.manifest.language.target); };

      container.querySelector('#sp-recog').onclick = function () {
        if (isListening) return;
        isListening = true;
        render();
        TQ.speaking.listenOnce({
          lang: pack.manifest.language.target,
          onResult: function (text) {
            lastSpoken = text;
            lastDiff = TQ.utils.compareSpeech(cur.target, text);
            isListening = false;
            if (lastDiff.accuracy >= 80) TQ.utils.playSfx('ok');
            render();
          },
          onError: function (err) {
            isListening = false;
            TQ.utils.toast('Không nhận diện được giọng (' + err + '). Hãy thử ghi âm tự nghe!', 'err');
            render();
          },
          onEnd: function () {
            if (isListening) { isListening = false; render(); }
          }
        });
      };

      container.querySelector('#sp-record').onclick = function () {
        if (!isRecording) {
          activeRecorder.start().then(function () {
            isRecording = true;
            render();
          }).catch(function () {
            TQ.utils.toast('Không truy cập được microphone. Kiểm tra quyền micro trên trình duyệt.', 'err');
          });
        } else {
          activeRecorder.stop().then(function (url) {
            isRecording = false;
            recordedUrl = url;
            render();
          });
        }
      };

      container.querySelectorAll('[data-ci]').forEach(function (chk) {
        chk.onchange = function () {
          selfChecks[Number(chk.getAttribute('data-ci'))] = chk.checked;
        };
      });

      container.querySelector('#sp-prev').onclick = function () {
        promptIdx = (promptIdx - 1 + prompts.length) % prompts.length;
        lastDiff = null; recordedUrl = null; selfChecks = [false, false, false];
        render();
      };
      container.querySelector('#sp-next').onclick = function () {
        promptIdx = (promptIdx + 1) % prompts.length;
        lastDiff = null; recordedUrl = null; selfChecks = [false, false, false];
        render();
      };
      container.querySelector('#sp-done').onclick = function () {
        TQ.leitner.earnSticker(pack.manifest.id, unit.id, 'speaking');
        TQ.state.stars = (TQ.state.stars || 0) + 2;
        TQ.persist();
        TQ.syncTopbar();
        TQ.utils.toast('Ghi nhận lượt luyện nói (+2 ★)!', 'ok');
      };
    }

    render();
  };
})(window);
