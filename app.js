(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  TQ.routeParams = {};
  TQ.state = TQ.storage.loadState();

  TQ.persist = function () {
    TQ.storage.saveState(TQ.state);
  };

  TQ.syncTopbar = function () {
    const pack = TQ.packs.getActive();
    const titleEl = document.getElementById('brand-pack-title');
    const subEl = document.getElementById('brand-subtitle');
    const starEl = document.getElementById('top-stars-count');
    const streakEl = document.getElementById('top-streak-count');
    const viEl = document.getElementById('top-vi-state');
    const soundEl = document.getElementById('top-sound-icon');
    const hwBadge = document.getElementById('nav-hw-badge');
    const footerInfo = document.getElementById('footer-pack-info');

    if (pack && titleEl) titleEl.textContent = pack.manifest.title;
    if (subEl) subEl.textContent = pack ? (pack.units.length + ' Unit • ' + pack.manifest.subject) : 'Đa giáo trình';
    if (starEl) starEl.textContent = String(TQ.state.stars || 0);
    if (streakEl) streakEl.textContent = String(TQ.state.streak || 0);
    if (viEl) viEl.textContent = TQ.state.settings.showVi ? 'Bật' : 'Tắt';
    if (soundEl) soundEl.textContent = TQ.state.settings.sound ? '🔊' : '🔇';
    if (hwBadge) hwBadge.classList.toggle('hidden', !TQ.state.activeAssignment);
    if (footerInfo && pack) footerInfo.textContent = 'Gói đang mở: ' + pack.manifest.title + ' (v' + (pack.manifest.version || '1.0') + ')';
  };

  function getCurrentRoute() {
    const hash = String(global.location.hash || '#/home').replace(/^#\/?/, '');
    const route = hash.split('?')[0].trim().toLowerCase();
    return ['home', 'flashcards', 'games', 'speaking', 'stickers', 'assignment', 'teacher'].indexOf(route) >= 0
      ? route
      : 'home';
  }

  TQ.navigate = function (route) {
    if (global.location.hash !== '#/' + route) {
      global.location.hash = '#/' + route;
    } else {
      renderRoute();
    }
  };

  function renderRoute() {
    if (TQ.views.speakingCleanup) TQ.views.speakingCleanup();
    const route = getCurrentRoute();
    const root = document.getElementById('view-root');
    if (!root) return;

    document.querySelectorAll('.main-nav .nav-tab').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-route') === route);
    });

    TQ.syncTopbar();
    const fn = TQ.views[route] || TQ.views.home;
    fn(root);
    root.scrollTop = 0;
  }

  function handleIncomingUrlParams() {
    const sp = new URLSearchParams(global.location.search || '');
    const packParam = sp.get('pack');
    const assignParam = sp.get('assign');
    const submitParam = sp.get('submit');

    if (packParam && TQ.packs.get(packParam)) {
      TQ.packs.setActive(packParam);
    }

    if (assignParam) {
      try {
        const hw = TQ.utils.decodePayload(assignParam);
        if (hw && hw.kind === 'assignment') {
          TQ.state.activeAssignment = hw;
          if (hw.packId && TQ.packs.get(hw.packId)) TQ.state.activePackId = hw.packId;
          TQ.persist();
          TQ.utils.toast('Đã mở bài tập được giao: ' + (hw.title || ''), 'ok');
          try { global.history.replaceState({}, '', global.location.pathname + '#/assignment'); } catch (e) { global.location.hash = '#/assignment'; }
        }
      } catch (e) {
        TQ.utils.toast('Link bài tập không hợp lệ.', 'err');
      }
    } else if (submitParam) {
      try {
        const sub = TQ.utils.decodePayload(submitParam);
        if (sub && sub.kind === 'submission') {
          const exists = TQ.state.submissions.some(function (s) { return s.id === sub.id; });
          if (!exists) TQ.state.submissions.unshift(sub);
          TQ.persist();
          TQ.routeParams = { teacherTab: 'grading', submissionId: sub.id };
          TQ.utils.toast('Đã nạp bài nộp của ' + (sub.studentName || 'học sinh') + '!', 'ok');
          try { global.history.replaceState({}, '', global.location.pathname + '#/teacher'); } catch (e) { global.location.hash = '#/teacher'; }
        }
      } catch (e) {
        TQ.utils.toast('Link nộp bài không hợp lệ.', 'err');
      }
    }
  }

  function bindGlobalControls() {
    const viBtn = document.getElementById('btn-toggle-vi');
    if (viBtn) viBtn.onclick = function () {
      TQ.state.settings.showVi = !TQ.state.settings.showVi;
      TQ.persist();
      renderRoute();
    };
    const sndBtn = document.getElementById('btn-toggle-sound');
    if (sndBtn) sndBtn.onclick = function () {
      TQ.state.settings.sound = !TQ.state.settings.sound;
      TQ.persist();
      TQ.syncTopbar();
    };
    const tcBtn = document.getElementById('btn-open-teacher');
    if (tcBtn) tcBtn.onclick = function () { TQ.navigate('teacher'); };

    const stBtn = document.getElementById('btn-top-stars');
    if (stBtn) stBtn.onclick = function () { TQ.navigate('stickers'); };

    global.addEventListener('hashchange', renderRoute);
  }

  function init() {
    handleIncomingUrlParams();
    bindGlobalControls();
    if (!global.location.hash) global.location.hash = '#/home';
    renderRoute();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
