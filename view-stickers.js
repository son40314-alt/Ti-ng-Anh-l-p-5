(function (global) {
  'use strict';

  const TQ = (global.TutorQuest = global.TutorQuest || {});
  TQ.views = TQ.views || {};

  TQ.views.stickers = function (container) {
    const pack = TQ.packs.getActive();
    if (!pack) return;
    const esc = TQ.utils.escapeHtml;
    const prog = TQ.leitner.ensurePackProgress(pack.manifest.id);

    function render() {
      const stars = TQ.state.stars || 0;
      const owned = TQ.state.ownedAccessories || ['none'];
      let totalBadges = 0;
      let earnedBadges = 0;

      const unitCards = pack.units.map(function (u) {
        const st = prog.stickers[u.id] || {};
        totalBadges += 3;
        if (st.vocab) earnedBadges++;
        if (st.game) earnedBadges++;
        if (st.speaking) earnedBadges++;
        return (
          '<article class="sticker-card">' +
            '<div style="display:flex;align-items:center;gap:10px;">' +
              '<div class="unit-icon" style="width:46px;height:46px;">' + TQ.icons.get(u.icon, u.title) + '</div>' +
              '<div><strong>' + esc(u.shortTitle || u.title) + '</strong><div class="small muted">Tôi có thể tự tin làm được:</div></div>' +
            '</div>' +
            '<div class="badge-row">' +
              '<div class="badge-item' + (st.vocab ? ' earned' : '') + '">' + (st.vocab ? '⭐' : '🔒') + '<br>Từ vựng</div>' +
              '<div class="badge-item' + (st.game ? ' earned' : '') + '">' + (st.game ? '🎮' : '🔒') + '<br>Ngữ pháp</div>' +
              '<div class="badge-item' + (st.speaking ? ' earned' : '') + '">' + (st.speaking ? '🎤' : '🔒') + '<br>Luyện nói</div>' +
            '</div>' +
          '</article>'
        );
      }).join('');

      const mascotCards = TQ.icons.MASCOTS.map(function (m) {
        return (
          '<button type="button" class="mascot-card' + (TQ.state.mascot === m.id ? ' active' : '') + '" data-mascot="' + esc(m.id) + '">' +
            TQ.icons.renderMascot(m.id, TQ.state.accessory) +
            '<div style="font-weight:800;margin-top:4px;">' + esc(m.name) + '</div>' +
          '</button>'
        );
      }).join('');

      const accCards = TQ.icons.ACCESSORIES.map(function (a) {
        const isOwned = owned.indexOf(a.id) >= 0;
        const isActive = TQ.state.accessory === a.id;
        return (
          '<div class="card-flat" style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;">' +
            '<div style="width:62px;height:62px;">' + TQ.icons.renderMascot(TQ.state.mascot, a.id) + '</div>' +
            '<strong>' + esc(a.name) + '</strong>' +
            (isOwned
              ? '<button type="button" class="btn btn-sm ' + (isActive ? 'btn-success' : 'btn-outline') + '" data-acc-use="' + esc(a.id) + '">' + (isActive ? 'Đang đeo' : 'Chọn đeo') + '</button>'
              : '<button type="button" class="btn btn-sm btn-accent" data-acc-buy="' + esc(a.id) + '" data-cost="' + a.cost + '"' + (stars < a.cost ? ' disabled' : '') + '>Đổi ' + a.cost + ' ★</button>') +
          '</div>'
        );
      }).join('');

      container.innerHTML =
        '<div class="section-header">' +
          '<h2>🏅 Sổ Sticker "I Can Do It!"</h2>' +
          '<span class="tag tag-amber">Đã mở khóa: ' + earnedBadges + '/' + totalBadges + ' huy hiệu • ' + stars + ' ★</span>' +
        '</div>' +
        '<div class="grid grid-3" style="margin-bottom:24px;">' + unitCards + '</div>' +
        '<div class="card" style="margin-bottom:18px;">' +
          '<h3 style="margin-bottom:10px;">Chọn nhân vật đồng hành</h3>' +
          '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;">' + mascotCards + '</div>' +
        '</div>' +
        '<div class="card">' +
          '<h3 style="margin-bottom:10px;">Phụ kiện đổi bằng sao thưởng (Hiện có: ' + stars + ' ★)</h3>' +
          '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;">' + accCards + '</div>' +
        '</div>';

      container.querySelectorAll('[data-mascot]').forEach(function (b) {
        b.onclick = function () {
          TQ.state.mascot = b.getAttribute('data-mascot');
          TQ.persist();
          TQ.utils.playSfx('ok');
          render();
        };
      });
      container.querySelectorAll('[data-acc-use]').forEach(function (b) {
        b.onclick = function () {
          TQ.state.accessory = b.getAttribute('data-acc-use');
          TQ.persist();
          render();
        };
      });
      container.querySelectorAll('[data-acc-buy]').forEach(function (b) {
        b.onclick = function () {
          const id = b.getAttribute('data-acc-buy');
          const cost = Number(b.getAttribute('data-cost')) || 0;
          if ((TQ.state.stars || 0) < cost) return;
          TQ.state.stars -= cost;
          if (!TQ.state.ownedAccessories) TQ.state.ownedAccessories = ['none'];
          if (TQ.state.ownedAccessories.indexOf(id) < 0) TQ.state.ownedAccessories.push(id);
          TQ.state.accessory = id;
          TQ.persist();
          TQ.syncTopbar();
          TQ.utils.playSfx('star');
          TQ.utils.toast('Đã mở khóa phụ kiện mới!', 'ok');
          render();
        };
      });
    }

    render();
  };
})(window);
