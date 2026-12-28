(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});

  function speak(text, rate, lang) {
    if (!global.speechSynthesis || !text) return;
    try {
      global.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = lang || (TQ.packs.getActive() && TQ.packs.getActive().manifest.language.target) || 'en-US';
      u.rate = typeof rate === 'number' ? rate : ((TQ.state && TQ.state.settings && TQ.state.settings.speechRate) || 1.0);
      u.pitch = 1.05;
      global.speechSynthesis.speak(u);
    } catch (e) {
      // ignore if speech synthesis unavailable
    }
  }

  function supportsRecognition() {
    return Boolean(global.SpeechRecognition || global.webkitSpeechRecognition);
  }

  function supportsRecorder() {
    return Boolean(global.navigator && global.navigator.mediaDevices && global.navigator.mediaDevices.getUserMedia && global.MediaRecorder);
  }

  function listenOnce(opts) {
    const Rec = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!Rec) {
      if (opts.onError) opts.onError('unsupported');
      return null;
    }
    const rec = new Rec();
    rec.lang = (opts && opts.lang) || 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = function (event) {
      const text = event.results && event.results[0] && event.results[0][0]
        ? event.results[0][0].transcript
        : '';
      if (opts.onResult) opts.onResult(text);
    };
    rec.onerror = function (event) {
      if (opts.onError) opts.onError(event.error || 'error');
    };
    rec.onend = function () {
      if (opts.onEnd) opts.onEnd();
    };
    try {
      rec.start();
    } catch (e) {
      if (opts.onError) opts.onError('start-failed');
    }
    return rec;
  }

  function createAudioRecorder() {
    let mediaRecorder = null;
    let chunks = [];
    let activeStream = null;
    let currentUrl = null;

    return {
      isRecording: function () {
        return Boolean(mediaRecorder && mediaRecorder.state === 'recording');
      },
      start: function () {
        if (!supportsRecorder()) {
          return Promise.reject(new Error('Trình duyệt không hỗ trợ ghi âm.'));
        }
        return global.navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
          activeStream = stream;
          chunks = [];
          mediaRecorder = new global.MediaRecorder(stream);
          mediaRecorder.ondataavailable = function (e) {
            if (e.data && e.data.size > 0) chunks.push(e.data);
          };
          mediaRecorder.start();
          return true;
        });
      },
      stop: function () {
        return new Promise(function (resolve) {
          if (!mediaRecorder || mediaRecorder.state !== 'recording') {
            resolve(currentUrl);
            return;
          }
          mediaRecorder.onstop = function () {
            if (currentUrl) URL.revokeObjectURL(currentUrl);
            const blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' });
            currentUrl = URL.createObjectURL(blob);
            if (activeStream) {
              activeStream.getTracks().forEach(function (t) { t.stop(); });
              activeStream = null;
            }
            resolve(currentUrl);
          };
          mediaRecorder.stop();
        });
      },
      cleanup: function () {
        if (activeStream) {
          activeStream.getTracks().forEach(function (t) { t.stop(); });
          activeStream = null;
        }
        if (currentUrl) {
          URL.revokeObjectURL(currentUrl);
          currentUrl = null;
        }
      }
    };
  }

  TQ.speaking = {
    speak: speak,
    supportsRecognition: supportsRecognition,
    supportsRecorder: supportsRecorder,
    listenOnce: listenOnce,
    createAudioRecorder: createAudioRecorder
  };
})(window);
