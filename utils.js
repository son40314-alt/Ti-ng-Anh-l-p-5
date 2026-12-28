(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function shuffle(arr) {
    const copy = Array.isArray(arr) ? arr.slice() : [];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function uid(prefix) {
    const p = prefix || 'id';
    return p + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  // Normalize English / Vietnamese text for fair comparison (contractions, spaces, punctuation)
  const CONTRACTION_MAP = [
    [/\bi['’]m\b/g, 'i am'],
    [/\byou['’]re\b/g, 'you are'],
    [/\bhe['’]s\b/g, 'he is'],
    [/\bshe['’]s\b/g, 'she is'],
    [/\bit['’]s\b/g, 'it is'],
    [/\bwe['’]re\b/g, 'we are'],
    [/\bthey['’]re\b/g, 'they are'],
    [/\bwhat['’]s\b/g, 'what is'],
    [/\bwhere['’]s\b/g, 'where is'],
    [/\bwhen['’]s\b/g, 'when is'],
    [/\bwho['’]s\b/g, 'who is'],
    [/\bhow['’]s\b/g, 'how is'],
    [/\bthat['’]s\b/g, 'that is'],
    [/\bdon['’]t\b/g, 'do not'],
    [/\bdoesn['’]t\b/g, 'does not'],
    [/\bdidn['’]t\b/g, 'did not'],
    [/\bisn['’]t\b/g, 'is not'],
    [/\baren['’]t\b/g, 'are not'],
    [/\bwasn['’]t\b/g, 'was not'],
    [/\bweren['’]t\b/g, 'were not'],
    [/\bcan['’]t\b/g, 'cannot'],
    [/\bwon['’]t\b/g, 'will not'],
    [/\bi['’]ll\b/g, 'i will'],
    [/\bi['’]d\b/g, 'i would']
  ];

  function normalizeText(text, expandContractions) {
    let s = String(text || '').toLowerCase().trim();
    if (expandContractions !== false) {
      for (let i = 0; i < CONTRACTION_MAP.length; i++) {
        s = s.replace(CONTRACTION_MAP[i][0], CONTRACTION_MAP[i][1]);
      }
    }
    s = s.replace(/[.,!?;:"“”‘’()[\]{}—–\-_/]+/g, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    return s;
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = new Array(n + 1);
    for (let j = 0; j <= n; j++) dp[j] = j;
    for (let i = 1; i <= m; i++) {
      let prev = dp[0];
      dp[0] = i;
      for (let j = 1; j <= n; j++) {
        const temp = dp[j];
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
        prev = temp;
      }
    }
    return dp[n];
  }

  // Word-level diff for Speaking Lab (ok / mid / miss)
  function compareSpeech(target, spoken) {
    const targetRaw = String(target || '').trim().split(/\s+/).filter(Boolean);
    const spokenNorm = normalizeText(spoken, true);
    const spokenTokens = spokenNorm ? spokenNorm.split(' ') : [];

    // Also build a loose pool for partial / order-independent matching
    const used = new Array(spokenTokens.length).fill(false);
    const words = [];
    let scoreSum = 0;

    for (let i = 0; i < targetRaw.length; i++) {
      const display = targetRaw[i];
      const normWord = normalizeText(display, true);
      if (!normWord) continue;
      // Handle expanded multi-word contractions cleanly (e.g. "I'm" -> "i am")
      const parts = normWord.split(' ');
      let allExact = true;
      let anyMatch = false;

      for (let p = 0; p < parts.length; p++) {
        const part = parts[p];
        let bestIdx = -1;
        let bestSim = 0;
        for (let j = 0; j < spokenTokens.length; j++) {
          if (used[j]) continue;
          const tk = spokenTokens[j];
          const maxLen = Math.max(part.length, tk.length) || 1;
          const sim = tk === part ? 1 : 1 - levenshtein(part, tk) / maxLen;
          if (sim > bestSim) {
            bestSim = sim;
            bestIdx = j;
          }
        }
        if (bestIdx >= 0 && bestSim >= 0.8) {
          used[bestIdx] = true;
          anyMatch = true;
        } else if (bestIdx >= 0 && bestSim >= 0.55) {
          used[bestIdx] = true;
          allExact = false;
          anyMatch = true;
        } else {
          allExact = false;
        }
      }

      let status = 'miss';
      if (allExact && anyMatch) {
        status = 'ok';
        scoreSum += 1;
      } else if (anyMatch) {
        status = 'mid';
        scoreSum += 0.55;
      }
      words.push({ text: display, status: status });
    }

    const accuracy = words.length > 0 ? Math.round((scoreSum / words.length) * 100) : 0;
    return { accuracy: accuracy, words: words, spokenNormalized: spokenNorm };
  }

  // UTF-8 safe Base64URL encoding for Vietnamese URL payloads
  function encodePayload(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodePayload(str) {
    let clean = String(str || '').trim();
    // Allow pasting full URLs containing ?assign= or ?submit=
    if (clean.indexOf('assign=') >= 0 || clean.indexOf('submit=') >= 0) {
      const m = clean.match(/[?&#](?:assign|submit)=([A-Za-z0-9\-_]+)/);
      if (m) clean = m[1];
    }
    // Strip optional prefix codes (e.g. TQA: / TQS:)
    clean = clean.replace(/^TQ[AS]:/i, '').trim();
    clean = clean.replace(/-/g, '+').replace(/_/g, '/');
    while (clean.length % 4) clean += '=';
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  // RFC-4180 style CSV parser
  function parseCSV(text) {
    const rows = [];
    const src = String(text || '').replace(/^\uFEFF/, '');
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      const next = src[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(field);
          field = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter(function (r) {
      return r.some(function (cell) { return String(cell).trim() !== ''; });
    });
  }

  function toCSV(headers, rows) {
    function cell(v) {
      const s = v === null || v === undefined ? '' : String(v);
      if (/[",\n\r]/.test(s)) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    }
    const lines = [headers.map(cell).join(',')];
    for (let i = 0; i < rows.length; i++) {
      lines.push(rows[i].map(cell).join(','));
    }
    return '\uFEFF' + lines.join('\r\n');
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'application/octet-stream;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      }).catch(function () {
        return fallbackCopy(text);
      });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function toast(message, kind) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = message;
    root.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 280);
    }, 2600);
  }

  function openModal(html, onReady) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = '<div class="modal-panel">' + html + '</div>';
    root.classList.remove('hidden');
    root.onclick = function (e) {
      if (e.target === root) closeModal();
    };
    if (typeof onReady === 'function') onReady(root);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.add('hidden');
    root.innerHTML = '';
    root.onclick = null;
  }

  // Lightweight Web Audio FX synthesizer (no external mp3 dependencies)
  let audioCtx = null;
  function playSfx(type) {
    try {
      if (TQ.state && TQ.state.settings && TQ.state.settings.sound === false) return;
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;

      const notes =
        type === 'ok' ? [523.25, 659.25] :
        type === 'star' ? [523.25, 659.25, 783.99, 1046.5] :
        type === 'err' ? [280, 220] :
        [440];

      notes.forEach(function (freq, idx) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type === 'err' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.08, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.18);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.2);
      });
    } catch (e) {
      // Audio playback blocked or unavailable; silently ignore
    }
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('vi-VN') + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function daysBetween(tsA, tsB) {
    if (!tsA) return 999;
    return Math.floor(Math.abs((tsB || Date.now()) - tsA) / 86400000);
  }

  TQ.utils = {
    escapeHtml: escapeHtml,
    shuffle: shuffle,
    uid: uid,
    normalizeText: normalizeText,
    compareSpeech: compareSpeech,
    encodePayload: encodePayload,
    decodePayload: decodePayload,
    parseCSV: parseCSV,
    toCSV: toCSV,
    downloadFile: downloadFile,
    copyText: copyText,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    playSfx: playSfx,
    formatDate: formatDate,
    todayKey: todayKey,
    daysBetween: daysBetween
  };
})(window);
