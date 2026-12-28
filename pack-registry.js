(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  const builtinPacks = {};

  // Global hook used by packs/*/pack.js so file:// local usage works without CORS
  global.TQ_REGISTER_PACK = function (pack) {
    if (pack && pack.manifest && pack.manifest.id) {
      builtinPacks[pack.manifest.id] = pack;
    }
  };

  function getAllPacks() {
    const map = {};
    Object.keys(builtinPacks).forEach(function (id) {
      map[id] = builtinPacks[id];
    });
    const custom = (TQ.state && TQ.state.customPacks) || {};
    Object.keys(custom).forEach(function (id) {
      map[id] = custom[id];
    });
    return map;
  }

  function listPacks() {
    const all = getAllPacks();
    return Object.keys(all).map(function (id) {
      const p = all[id];
      return {
        id: id,
        title: p.manifest.title,
        subtitle: p.manifest.subtitle || '',
        subject: p.manifest.subject || 'general',
        unitCount: (p.units || []).length,
        isCustom: Boolean(TQ.state && TQ.state.customPacks && TQ.state.customPacks[id])
      };
    });
  }

  function getPack(id) {
    const all = getAllPacks();
    if (id && all[id]) return all[id];
    const keys = Object.keys(all);
    return keys.length ? all[keys[0]] : null;
  }

  function getActivePack() {
    const wanted = TQ.state ? TQ.state.activePackId : '';
    const pack = getPack(wanted);
    if (pack && TQ.state && TQ.state.activePackId !== pack.manifest.id) {
      TQ.state.activePackId = pack.manifest.id;
    }
    return pack;
  }

  function setActivePack(id) {
    const all = getAllPacks();
    if (!all[id]) return false;
    TQ.state.activePackId = id;
    TQ.persist();
    return true;
  }

  function isModuleEnabled(pack, moduleName) {
    if (!pack || !pack.manifest) return false;
    const mods = pack.manifest.modules || [];
    if (mods.indexOf(moduleName) < 0) return false;
    if (moduleName === 'phonics') {
      return (pack.units || []).some(function (u) { return Array.isArray(u.phonics) && u.phonics.length > 0; });
    }
    if (moduleName === 'treasure_hunt') {
      return Array.isArray(pack.reviews) && pack.reviews.length > 0;
    }
    return true;
  }

  function getUnit(pack, unitId) {
    if (!pack) return null;
    return (pack.units || []).find(function (u) { return u.id === unitId; }) || null;
  }

  function getAllQuestions(pack) {
    if (!pack) return [];
    const list = [];
    (pack.units || []).forEach(function (u) {
      (u.questions || []).forEach(function (q) {
        list.push(Object.assign({}, q, { _unitId: u.id, _unitTitle: u.shortTitle || u.title }));
      });
    });
    (pack.reviews || []).forEach(function (r) {
      (r.questions || []).forEach(function (q) {
        list.push(Object.assign({}, q, { _unitId: r.id, _unitTitle: r.title }));
      });
    });
    return list;
  }

  function findQuestion(pack, qid) {
    const all = getAllQuestions(pack);
    return all.find(function (q) { return q.id === qid; }) || null;
  }

  function findVocab(pack, vid) {
    if (!pack) return null;
    for (let i = 0; i < (pack.units || []).length; i++) {
      const u = pack.units[i];
      const found = (u.vocab || []).find(function (v) { return v.id === vid; });
      if (found) return Object.assign({}, found, { _unitId: u.id, _unitTitle: u.shortTitle || u.title });
    }
    return null;
  }

  function addCustomPack(pack) {
    const res = TQ.validator.validatePack(pack);
    if (!res.valid) return res;
    if (!TQ.state.customPacks) TQ.state.customPacks = {};
    TQ.state.customPacks[pack.manifest.id] = pack;
    TQ.state.activePackId = pack.manifest.id;
    TQ.persist();
    return { valid: true, errors: [], id: pack.manifest.id };
  }

  function removeCustomPack(id) {
    if (TQ.state.customPacks && TQ.state.customPacks[id]) {
      delete TQ.state.customPacks[id];
      if (TQ.state.activePackId === id) {
        const keys = Object.keys(getAllPacks());
        TQ.state.activePackId = keys[0] || '';
      }
      TQ.persist();
      return true;
    }
    return false;
  }

  TQ.packs = {
    list: listPacks,
    get: getPack,
    getActive: getActivePack,
    setActive: setActivePack,
    isModuleEnabled: isModuleEnabled,
    getUnit: getUnit,
    getAllQuestions: getAllQuestions,
    findQuestion: findQuestion,
    findVocab: findVocab,
    addCustom: addCustomPack,
    removeCustom: removeCustomPack
  };
})(window);
