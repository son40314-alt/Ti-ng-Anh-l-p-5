(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  const PREFIX = 'tutorquest_v1_';

  function safeRead(key, fallback) {
    try {
      const raw = global.localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      global.localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function defaultState() {
    return {
      activePackId: 'lets-go-4-5e',
      studentName: '',
      stars: 0,
      streak: 0,
      lastStudyDay: '',
      mascot: 'kate',
      accessory: 'none',
      ownedAccessories: ['none'],
      settings: {
        showVi: true,
        sound: true,
        speechRate: 1.0,
        teacherPin: ''
      },
      // Per-pack progress: { [packId]: { leitner, retryQueue, unitLastStudy, stickers, reviewScores } }
      progress: {},
      customPacks: {},
      assignments: [],      // Teacher-created assignment definitions
      activeAssignment: null, // Currently opened student homework
      drafts: {},           // { [assignmentId]: { studentName, responses, updatedAt } }
      submissions: []       // Graded / pending submissions in Teacher Center
    };
  }

  // Default zero-cost client adapter (no server, no Gmail required)
  const LocalStorageAdapter = {
    name: 'localStorage',
    label: 'Lưu cục bộ (Chế độ tĩnh — 0đ, không cần server)',
    loadState: function () {
      const saved = safeRead('state', null);
      const base = defaultState();
      if (!saved || typeof saved !== 'object') return base;
      return Object.assign({}, base, saved, {
        settings: Object.assign({}, base.settings, saved.settings || {})
      });
    },
    saveState: function (state) {
      return safeWrite('state', state);
    },
    saveAssignment: function (assignment) {
      // Already persisted inside state.assignments; hook point for backend sync
      return Promise.resolve({ ok: true, mode: 'local', id: assignment.id });
    },
    submitWork: function (submission) {
      // Already persisted locally / exported via link or JSON
      return Promise.resolve({ ok: true, mode: 'local', id: submission.id });
    },
    listSubmissions: function () {
      return Promise.resolve(TQ.state ? TQ.state.submissions : []);
    },
    resetAll: function () {
      try { global.localStorage.removeItem(PREFIX + 'state'); } catch (e) {}
      return defaultState();
    }
  };

  /**
   * Optional Supabase adapter stub (enable when hosting a backend):
   *   TQ.storage.configure({ type: 'supabase', url: 'https://xxx.supabase.co', anonKey: '...' });
   * Expected tables:
   *   assignments(id text primary key, pack_id text, payload jsonb, created_at timestamptz)
   *   submissions(id text primary key, assignment_id text, student_name text, payload jsonb, created_at timestamptz)
   */
  function createSupabaseAdapter(cfg) {
    return Object.assign({}, LocalStorageAdapter, {
      name: 'supabase',
      label: 'Supabase Backend (' + (cfg.url || '') + ')',
      saveAssignment: async function (assignment) {
        const res = await fetch(cfg.url + '/rest/v1/assignments', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: cfg.anonKey,
            Authorization: 'Bearer ' + cfg.anonKey
          },
          body: JSON.stringify({ id: assignment.id, pack_id: assignment.packId, payload: assignment })
        });
        return { ok: res.ok, mode: 'supabase', id: assignment.id };
      },
      submitWork: async function (submission) {
        const res = await fetch(cfg.url + '/rest/v1/submissions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: cfg.anonKey,
            Authorization: 'Bearer ' + cfg.anonKey
          },
          body: JSON.stringify({
            id: submission.id,
            assignment_id: submission.assignId,
            student_name: submission.studentName,
            payload: submission
          })
        });
        return { ok: res.ok, mode: 'supabase', id: submission.id };
      },
      listSubmissions: async function () {
        const res = await fetch(cfg.url + '/rest/v1/submissions?order=created_at.desc', {
          headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey }
        });
        if (!res.ok) return [];
        const rows = await res.json();
        return rows.map(function (r) { return r.payload; });
      }
    });
  }

  /**
   * Optional PocketBase adapter stub:
   *   TQ.storage.configure({ type: 'pocketbase', url: 'https://pb.example.com' });
   */
  function createPocketBaseAdapter(cfg) {
    return Object.assign({}, LocalStorageAdapter, {
      name: 'pocketbase',
      label: 'PocketBase Backend (' + (cfg.url || '') + ')',
      saveAssignment: async function (assignment) {
        const res = await fetch(cfg.url + '/api/collections/assignments/records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: assignment.id, payload: assignment })
        });
        return { ok: res.ok, mode: 'pocketbase', id: assignment.id };
      },
      submitWork: async function (submission) {
        const res = await fetch(cfg.url + '/api/collections/submissions/records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assignId: submission.assignId, studentName: submission.studentName, payload: submission })
        });
        return { ok: res.ok, mode: 'pocketbase', id: submission.id };
      }
    });
  }

  let currentAdapter = LocalStorageAdapter;

  TQ.storage = {
    getAdapter: function () { return currentAdapter; },
    configure: function (cfg) {
      if (cfg && cfg.type === 'supabase' && cfg.url && cfg.anonKey) {
        currentAdapter = createSupabaseAdapter(cfg);
      } else if (cfg && cfg.type === 'pocketbase' && cfg.url) {
        currentAdapter = createPocketBaseAdapter(cfg);
      } else {
        currentAdapter = LocalStorageAdapter;
      }
      return currentAdapter;
    },
    defaultState: defaultState,
    loadState: function () { return currentAdapter.loadState(); },
    saveState: function (state) { return currentAdapter.saveState(state); },
    resetAll: function () { return currentAdapter.resetAll(); }
  };
})(window);
