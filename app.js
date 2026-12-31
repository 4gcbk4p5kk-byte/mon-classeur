/* ==========================================================================
   MON CLASSEUR — INTERFACE INTERACTIVE LIQUID GLASS
   (Enveloppes colorées, Conseils & Mots doux, Notifications & Auto-Save)
   ========================================================================== */

window.BudgetApp = (() => {
  let activeTab = 'dashboard';
  let envelopeFilter = 'all';
  let historySearch = '';
  let historyEnvFilter = 'all';
  let tipsCategoryFilter = 'Tous';
  let toastTimer = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(amount, showSign = false) {
    return BudgetStore.formatMoney(amount, showSign);
  }

  function formatShortDate(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  }

  function formatTimeHHMM(iso) {
    try {
      const d = iso ? new Date(iso) : new Date();
      return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function playGentleChime() {
    try {
      const st = BudgetStore.getState();
      if (!st.notifications?.soundEnabled) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.0001, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.09 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.38);
      });
    } catch (e) {}
  }

  function showToast(msg) {
    const el = document.getElementById('toastEl');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }

  function updateSaveIndicators(iso) {
    const t = formatTimeHHMM(iso || BudgetStore.getState().lastSavedAt);
    ['saveIndicatorTop', 'saveIndicatorSide'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const txt = el.querySelector('.save-text');
      if (txt) txt.textContent = t ? `Enregistré à ${t} ✓` : 'Tout est enregistré ✓';
      el.classList.add('pulse');
      setTimeout(() => el.classList.remove('pulse'), 360);
    });
  }

  function updateNotifBadge() {
    const badge = document.getElementById('notifBadge');
    if (!badge) return;
    const count = BudgetStore.getActiveNotifications().length;
    badge.textContent = count > 9 ? '9+' : String(count);
    badge.classList.toggle('hidden', count === 0);
  }

  function burstConfetti(originEl) {
    const rect = originEl ? originEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ['#D46A8E', '#4E9A74', '#E07A5F', '#5288C8', '#D99B38', '#8E72CC'];
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('span');
      p.className = 'confetti-piece';
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.4;
      const dist = 48 + Math.random() * 68;
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--ty', `${Math.sin(angle) * dist - 20}px`);
      p.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }

  /* ---- BROWSER / SYSTEM NOTIFICATIONS ---- */

  async function requestBrowserNotifications() {
    if (!('Notification' in window)) {
      showToast('Ton navigateur ne gère pas les notifications système, mais les rappels intégrés fonctionnent 🔔');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        BudgetStore.updateNotificationPrefs({ browserEnabled: true });
        sendSystemNotification(
          'Mon Classeur 🌸',
          `Super ${BudgetStore.getState().profile.name || 'Maman'} ! Tes rappels budget et mots doux sont activés ✨`
        );
        playGentleChime();
        showToast('Notifications activées avec succès 🔔');
      } else {
        BudgetStore.updateNotificationPrefs({ browserEnabled: false });
        showToast('Autorisation refusée dans le navigateur — rappels internes actifs.');
      }
      openNotificationsModal();
    } catch (e) {
      showToast('Impossible d’activer les notifications ici.');
    }
  }

  function sendSystemNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          icon: './icon.png',
          badge: './icon.png'
        });
        return true;
      } catch (e) {}
    }
    return false;
  }

  function testNotification() {
    const tip = BudgetStore.getDailyTip();
    const sent = sendSystemNotification(`🌸 ${tip.title}`, tip.text);
    playGentleChime();
    showToast(sent ? 'Notification envoyée ! 🔔' : `🔔 ${tip.title} — ${tip.text.slice(0, 65)}…`);
  }

  function checkScheduledNotification() {
    const st = BudgetStore.getState();
    const prefs = st.notifications;
    if (!prefs?.browserEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
    const today = BudgetStore.todayISO();
    if (prefs.lastNotifiedDate === today) return;

    const now = new Date();
    const [hh, mm] = (prefs.dailyTime || '19:00').split(':').map(Number);
    if (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= (mm || 0))) {
      const enc = BudgetStore.getEncouragement();
      sendSystemNotification(`🌸 ${enc.title}`, enc.message);
      BudgetStore.updateNotificationPrefs({ lastNotifiedDate: today });
    }
  }

  /* ---- NAVIGATION & HEADER ---- */

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.view-panel').forEach((v) => v.classList.remove('active'));
    const target = document.getElementById(`view-${tab}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });

    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateHeader() {
    const st = BudgetStore.getState();
    const hour = new Date().getHours();
    const hello = hour >= 18 ? 'Bonsoir' : 'Bonjour';
    document.getElementById('greetingTitle').textContent = `${hello} ${st.profile.name || 'Maman'}`;
    document.getElementById('activeMonthLabel').textContent = BudgetStore.formatMonthLabel(st.activeMonth);

    const summary = BudgetStore.getMonthSummary();
    const sub = summary.unallocated === 0
      ? 'Budget Base Zéro parfaitement équilibré ✨'
      : summary.unallocated > 0
        ? `${fmt(summary.unallocated)} encore à placer dans tes enveloppes`
        : `Attention : ${fmt(Math.abs(summary.unallocated))} budgétés en trop`;
    document.getElementById('greetingSub').textContent = sub;

    document.documentElement.setAttribute('data-comfort', st.profile.comfortFont ? 'large' : 'normal');
    updateNotifBadge();
    updateSaveIndicators(st.lastSavedAt);
  }

  function renderAll() {
    updateHeader();
    renderActiveView();
  }

  function renderActiveView() {
    if (activeTab === 'dashboard') renderDashboard();
    else if (activeTab === 'envelopes') renderEnvelopes();
    else if (activeTab === 'planner') renderPlanner();
    else if (activeTab === 'savings') renderSavings();
    else if (activeTab === 'settings') renderSettings();
  }

  /* ==========================================================================
     VIEW 1 : ACCUEIL (DASHBOARD + MOTS DOUX + CONSEIL DU JOUR)
     ========================================================================== */

  function buildDonutSVG(items, total) {
    const r = 58;
    const circ = 2 * Math.PI * r;
    if (!total || items.length === 0) {
      return `
        <svg viewBox="0 0 152 152" width="152" height="152">
          <circle cx="76" cy="76" r="${r}" fill="none" stroke="var(--glass-border-soft)" stroke-width="18" />
        </svg>
      `;
    }
    let offset = 0;
    const segs = items.map((it) => {
      const len = (it.value / total) * circ;
      const dash = `${Math.max(2, len - 2)} ${circ}`;
      const seg = `<circle cx="76" cy="76" r="${r}" fill="none" stroke="${it.color}" stroke-width="18" stroke-linecap="round" stroke-dasharray="${dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 76 76)" />`;
      offset += len;
      return seg;
    }).join('');
    return `
      <svg viewBox="0 0 152 152" width="152" height="152">
        <circle cx="76" cy="76" r="${r}" fill="none" stroke="var(--glass-border-soft)" stroke-width="18" opacity="0.5" />
        ${segs}
      </svg>
    `;
  }

  function renderDashboard() {
    const container = document.getElementById('view-dashboard');
    const st = BudgetStore.getState();
    const m = BudgetStore.getMonth();
    const sum = BudgetStore.getMonthSummary();
    const enc = BudgetStore.getEncouragement();
    const tip = BudgetStore.getDailyTip();
    const isNoSpendToday = (m.noSpendDays || []).includes(BudgetStore.todayISO());

    // Alerts
    const alerts = [];
    if (st.profile.isDemo) {
      alerts.push({
        type: 'ok',
        text: '✨ Exemple pré-rempli prêt à tester — tout ce que tu modifies s’enregistre automatiquement !',
        actionLabel: 'Partir de zéro',
        actionFn: 'BudgetApp.confirmCleanStart()'
      });
    }
    m.envelopes.forEach((env) => {
      const es = BudgetStore.getEnvelopeStats(st.activeMonth, env.id);
      if (env.type === 'variable' && es.remaining < 0) {
        alerts.push({
          type: 'danger',
          text: `${env.emoji} L’enveloppe « ${env.name} » est dépassée de ${fmt(Math.abs(es.remaining))}.`,
          actionLabel: 'Ajuster',
          actionFn: `BudgetApp.openEnvelopeDetail('${env.id}')`
        });
      } else if (env.type === 'variable' && es.status === 'warn') {
        alerts.push({
          type: 'warn',
          text: `${env.emoji} « ${env.name} » est utilisée à ${es.percentUsed}% (reste ${fmt(es.remaining)}).`,
          actionLabel: 'Voir',
          actionFn: `BudgetApp.openEnvelopeDetail('${env.id}')`
        });
      }
    });

    // Zero-based budget badge
    let zbbClass = 'ok';
    let zbbText = '✓ Budget Base Zéro équilibré';
    if (sum.unallocated > 0.01) {
      zbbClass = 'warn';
      zbbText = `✨ ${fmt(sum.unallocated)} à répartir dans tes enveloppes`;
    } else if (sum.unallocated < -0.01) {
      zbbClass = 'danger';
      zbbText = `⚠️ ${fmt(Math.abs(sum.unallocated))} budgétés au-dessus des revenus`;
    }

    // Stacked bar proportions (pretty harmonious colors!)
    const base = Math.max(sum.totalIncome, sum.totalFixed + sum.totalBudgetedEnvelopes, 1);
    const pctFixed = Math.min(100, (sum.totalFixed / base) * 100);
    const pctVar = Math.min(100 - pctFixed, (sum.totalBudgetedVariable / base) * 100);
    const pctSav = Math.min(100 - pctFixed - pctVar, (sum.totalBudgetedSavings / base) * 100);

    // Donut data
    const expByEnv = m.envelopes.map((e) => {
      const es = BudgetStore.getEnvelopeStats(st.activeMonth, e.id);
      return { id: e.id, name: `${e.emoji} ${e.name}`, color: e.color, value: es.expenses };
    }).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
    const totalExp = expByEnv.reduce((s, x) => s + x.value, 0);

    const topEnvs = m.envelopes.filter((e) => e.type === 'variable').slice(0, 4);
    const envMap = Object.fromEntries(m.envelopes.map((e) => [e.id, e]));
    const recentTx = m.transactions.slice(0, 5);
    const totalSavingsAll = sum.totalSavingsRemaining + sum.challengesSaved;

    container.innerHTML = `
      ${alerts.length ? `
        <div class="alert-pill-list">
          ${alerts.slice(0, 3).map((a) => `
            <div class="alert-banner ${a.type}">
              <span>${esc(a.text)}</span>
              ${a.actionLabel ? `<button class="btn btn-glass btn-xs" onclick="${a.actionFn}">${esc(a.actionLabel)}</button>` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}

      <!-- MOT ENCOURAGEANT & CONSEIL POUR ÉCONOMISER -->
      <div class="glass-card encourage-card">
        <div class="encourage-grid">
          <div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px">
            <div>
              <span class="hero-badge ok">${esc(enc.badge)}</span>
              <div class="encourage-quote-title">${esc(enc.title)}</div>
              <p class="encourage-quote-msg">${esc(enc.message)}</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <button class="btn ${isNoSpendToday ? 'btn-primary' : 'btn-glass'} btn-sm" onclick="BudgetApp.toggleNoSpendToday(this)">
                ${isNoSpendToday ? '🌟 Journée 0 € validée !' : '🌟 Valider une journée 0 €'}
              </button>
              <span class="section-subtitle"><strong>${sum.noSpendCount}</strong> jour${sum.noSpendCount > 1 ? 's' : ''} sans dépense ce mois</span>
            </div>
          </div>

          <div class="tip-box">
            <div>
              <span class="tip-cat-pill">${esc(tip.emoji)} Conseil ${esc(tip.cat)}</span>
              <div style="font-weight:800;font-size:0.95rem;margin:8px 0 4px">${esc(tip.title)}</div>
              <div style="font-size:0.82rem;color:var(--text-secondary);line-height:1.45">${esc(tip.text)}</div>
            </div>
            <div style="display:flex;gap:7px;flex-wrap:wrap">
              <button class="btn btn-soft btn-xs" onclick="BudgetApp.nextTip()">✨ Autre conseil</button>
              <button class="btn btn-glass btn-xs" onclick="BudgetApp.openTipsModal()">📚 Tous les conseils (${BudgetStore.SAVING_TIPS.length})</button>
            </div>
          </div>
        </div>
      </div>

      <!-- HERO BALANCE CARD -->
      <div class="glass-card hero-card">
        <div class="hero-top">
          <div>
            <div class="hero-label">Disponible dans les enveloppes du quotidien</div>
            <div class="hero-amount tabular">${fmt(sum.totalVariableRemaining)}</div>
            <span class="hero-badge ${zbbClass}">${zbbText}</span>
          </div>
          <div style="text-align:right">
            <div class="hero-label">Reste à vivre</div>
            <div style="font-size:1.38rem;font-weight:800;margin-top:4px;color:var(--accent)" class="tabular">${fmt(sum.resteAVivre)}</div>
            <div class="section-subtitle">${m.fixedBills.filter(f => !f.paid).length} charge(s) fixe(s) à venir</div>
          </div>
        </div>

        <div class="hero-stats-row">
          <div class="hero-stat tint-income">
            <div class="hero-stat-lbl">💰 Revenus du mois</div>
            <div class="hero-stat-val tabular" style="color:#3C845F">${fmt(sum.totalIncome)}</div>
          </div>
          <div class="hero-stat tint-fixed">
            <div class="hero-stat-lbl">🏠 Charges fixes</div>
            <div class="hero-stat-val tabular" style="color:#C86045">${fmt(sum.totalFixed)}</div>
          </div>
          <div class="hero-stat tint-savings">
            <div class="hero-stat-lbl">🌸 Épargne &amp; Défis</div>
            <div class="hero-stat-val tabular" style="color:#BA5277">${fmt(totalSavingsAll)}</div>
          </div>
        </div>

        <div class="quick-actions-row">
          <button class="btn btn-primary" onclick="BudgetApp.openQuickTxModal('expense')">− Noter une dépense</button>
          <button class="btn btn-glass" onclick="BudgetApp.openQuickTxModal('deposit')">＋ Remplir une enveloppe</button>
          <button class="btn btn-glass" onclick="BudgetApp.openTransferModal()">⇄ Transférer</button>
          <button class="btn btn-glass" onclick="BudgetApp.openATMModal()">🏧 Retrait billets</button>
        </div>
      </div>

      <!-- BENTO GRID: ZERO-BASED BUDGET + SPENDING DONUT -->
      <div class="bento-grid">
        <div class="glass-card card-pad">
          <div class="section-header" style="margin-top:0">
            <div>
              <div class="section-title">⚖️ Méthode Base Zéro</div>
              <div class="section-subtitle">Chaque euro a une mission précise</div>
            </div>
            <button class="btn btn-soft btn-xs" onclick="BudgetApp.switchTab('planner')">Ajuster</button>
          </div>
          <div class="zbb-bar-wrap">
            <div class="zbb-progress-track">
              <div class="zbb-seg" style="width:${pctFixed}%;background:#E07A5F" title="Charges fixes"></div>
              <div class="zbb-seg" style="width:${pctVar}%;background:#5288C8" title="Enveloppes quotidien"></div>
              <div class="zbb-seg" style="width:${pctSav}%;background:#4E9A74" title="Épargne"></div>
            </div>
            <div class="zbb-legend">
              <span><i class="zbb-dot" style="background:#E07A5F"></i>Charges fixes : <strong class="tabular">${fmt(sum.totalFixed)}</strong></span>
              <span><i class="zbb-dot" style="background:#5288C8"></i>Quotidien : <strong class="tabular">${fmt(sum.totalBudgetedVariable)}</strong></span>
              <span><i class="zbb-dot" style="background:#4E9A74"></i>Épargne : <strong class="tabular">${fmt(sum.totalBudgetedSavings)}</strong></span>
            </div>
          </div>

          <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--glass-border-soft);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <div>
              <div style="font-size:0.74rem;font-weight:700;color:var(--text-secondary)">Dépensé dans les enveloppes ce mois</div>
              <div style="font-size:1.22rem;font-weight:800;margin-top:2px" class="tabular">${fmt(sum.totalSpentAll)}</div>
            </div>
            <button class="btn btn-glass btn-sm" onclick="BudgetApp.switchTab('envelopes')">Ouvrir mon classeur →</button>
          </div>
        </div>

        <div class="glass-card card-pad">
          <div class="section-header" style="margin-top:0">
            <div class="section-title">🍩 Dépenses par enveloppe</div>
          </div>
          <div class="donut-layout">
            <div class="donut-svg-wrap">
              ${buildDonutSVG(expByEnv, totalExp)}
              <div class="donut-center">
                <span class="donut-center-val tabular">${fmt(totalExp)}</span>
                <span class="donut-center-lbl">Dépensé</span>
              </div>
            </div>
            <div class="donut-legend">
              ${expByEnv.length ? expByEnv.slice(0, 5).map((it) => `
                <div class="donut-legend-row">
                  <span class="donut-legend-name"><i class="zbb-dot" style="background:${it.color}"></i>${esc(it.name)}</span>
                  <span class="donut-legend-amt tabular">${fmt(it.value)}</span>
                </div>
              `).join('') : `<div class="section-subtitle">Aucune dépense enregistrée ce mois-ci.</div>`}
            </div>
          </div>
        </div>
      </div>

      <!-- QUICK ENVELOPES PREVIEW -->
      <div class="section-header">
        <div>
          <div class="section-title">✉️ Enveloppes du quotidien</div>
          <div class="section-subtitle">Touche une enveloppe pour ouvrir son tracker détaillé</div>
        </div>
        <button class="btn btn-glass btn-sm" onclick="BudgetApp.switchTab('envelopes')">Tout voir (${m.envelopes.length})</button>
      </div>
      <div class="envelopes-grid">
        ${topEnvs.map((env) => renderEnvelopeCardHTML(env)).join('')}
      </div>

      <!-- RECENT TRANSACTIONS -->
      <div class="section-header">
        <div class="section-title">🧾 Dernières opérations</div>
        <button class="btn btn-glass btn-sm" onclick="BudgetApp.switchTab('settings')">Tout l’historique</button>
      </div>
      <div class="glass-card card-pad">
        ${recentTx.length ? `
          <div class="list-stack">
            ${recentTx.map((tx) => renderTransactionRowHTML(tx, envMap)).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <div class="empty-ico">🫧</div>
            <p>Aucune opération ce mois-ci. Clique sur « − Noter une dépense » pour commencer.</p>
          </div>
        `}
      </div>
    `;
  }

  /* ==========================================================================
     VIEW 2 : ENVELOPPES (CLASSEUR BUDGÉTAIRE)
     ========================================================================== */

  function renderEnvelopeCardHTML(env) {
    const st = BudgetStore.getEnvelopeStats(BudgetStore.getState().activeMonth, env.id);
    const fillPct = st.totalAvailable > 0
      ? Math.max(0, Math.min(100, Math.round((st.remaining / st.totalAvailable) * 100)))
      : 0;
    const fillClass = st.status === 'danger' ? 'is-danger' : st.status === 'warn' ? 'is-warn' : '';
    const modeLabel = env.mode === 'cash' ? '💵 Espèces' : '💳 Virtuel';
    const typeLabel = env.type === 'savings' ? '🌸 Épargne' : 'Quotidien';

    return `
      <article class="envelope-pouch" style="--env-color:${esc(env.color)}" onclick="BudgetApp.openEnvelopeDetail('${env.id}')">
        <div class="envelope-zipper"></div>
        <div class="binder-holes" aria-hidden="true"><span></span><span></span><span></span><span></span></div>

        <div class="env-header">
          <div class="env-title-wrap">
            <div class="env-icon-badge">${esc(env.emoji)}</div>
            <div style="min-width:0">
              <div class="env-name">${esc(env.name)}</div>
              <div class="env-tags">
                <span class="env-mini-tag">${modeLabel}</span>
                <span class="env-mini-tag">${typeLabel}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="env-remaining-wrap">
          <div class="env-remaining tabular ${st.remaining < 0 ? 'negative' : ''}">${fmt(st.remaining)}</div>
          <div class="env-budget-cap tabular">/ ${fmt(st.totalAvailable)}</div>
        </div>

        <div class="liquid-progress" title="${fillPct}% restant">
          <div class="liquid-fill ${fillClass}" style="width:${fillPct}%"></div>
        </div>

        <div class="env-footer">
          <span class="env-meta-pct">${env.type === 'savings' ? `${st.txCount} mouv.` : `${st.percentUsed}% utilisé`}</span>
          <div class="env-quick-btns" onclick="event.stopPropagation()">
            <button class="env-mini-btn spend" onclick="BudgetApp.openQuickTxModal('expense', '${env.id}')">− Dépenser</button>
            <button class="env-mini-btn stuff" onclick="BudgetApp.openQuickTxModal('deposit', '${env.id}')">＋</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderEnvelopes() {
    const container = document.getElementById('view-envelopes');
    const m = BudgetStore.getMonth();
    const sum = BudgetStore.getMonthSummary();

    const filtered = m.envelopes.filter((env) => {
      if (envelopeFilter === 'variable') return env.type === 'variable';
      if (envelopeFilter === 'savings') return env.type === 'savings';
      if (envelopeFilter === 'cash') return env.mode === 'cash';
      if (envelopeFilter === 'virtual') return env.mode === 'virtual';
      return true;
    });

    const filters = [
      { id: 'all', label: `Toutes (${m.envelopes.length})` },
      { id: 'variable', label: '🛒 Quotidien' },
      { id: 'savings', label: '🌸 Épargne & Projets' },
      { id: 'cash', label: '💵 Espèces' },
      { id: 'virtual', label: '💳 Virtuel / Carte' }
    ];

    container.innerHTML = `
      <div class="glass-card card-pad" style="margin-bottom:16px">
        <div class="envelopes-toolbar" style="margin-bottom:0">
          <div>
            <div class="hero-label">Mon Classeur Budgétaire</div>
            <div style="font-family:var(--font-serif);font-size:2rem;line-height:1.1;margin-top:2px" class="tabular">
              ${fmt(sum.totalVariableRemaining + sum.totalSavingsRemaining)}
              <span style="font-family:var(--font-sans);font-size:0.82rem;font-weight:700;color:var(--text-secondary)"> dans tes enveloppes</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-glass btn-sm" onclick="BudgetApp.openATMModal()">🏧 Calculateur de billets</button>
            <button class="btn btn-glass btn-sm" onclick="BudgetApp.openTransferModal()">⇄ Transférer</button>
            <button class="btn btn-primary btn-sm" onclick="BudgetApp.openEnvelopeFormModal()">＋ Nouvelle enveloppe</button>
          </div>
        </div>
      </div>

      <div class="chip-bar" style="margin-bottom:14px">
        ${filters.map((f) => `
          <button class="filter-chip ${envelopeFilter === f.id ? 'active' : ''}" onclick="BudgetApp.setEnvelopeFilter('${f.id}')">${esc(f.label)}</button>
        `).join('')}
      </div>

      ${filtered.length ? `
        <div class="envelopes-grid">
          ${filtered.map((env) => renderEnvelopeCardHTML(env)).join('')}
        </div>
      ` : `
        <div class="glass-card empty-state">
          <div class="empty-ico">✉️</div>
          <p>Aucune enveloppe dans ce filtre.</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="BudgetApp.openEnvelopeFormModal()">Créer une enveloppe</button>
        </div>
      `}
    `;
  }

  function setEnvelopeFilter(f) {
    envelopeFilter = f;
    renderEnvelopes();
  }

  /* ==========================================================================
     VIEW 3 : BUDGET & CHARGES FIXES (BASE ZÉRO)
     ========================================================================== */

  function renderPlanner() {
    const container = document.getElementById('view-planner');
    const m = BudgetStore.getMonth();
    const sum = BudgetStore.getMonthSummary();

    const zbbTone = Math.abs(sum.unallocated) < 0.01 ? 'var(--success)' : sum.unallocated > 0 ? 'var(--warning)' : 'var(--danger)';

    container.innerHTML = `
      <div class="glass-card card-pad" style="margin-bottom:16px">
        <div class="section-header" style="margin-top:0">
          <div>
            <div class="section-title">⚖️ Planification du mois — Budget Base Zéro</div>
            <div class="section-subtitle">Revenus − Charges fixes − Enveloppes = 0 € non attribué</div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="BudgetApp.openRolloverModal()">📅 Préparer le mois suivant</button>
        </div>

        <div class="hero-stats-row" style="margin-top:12px">
          <div class="hero-stat tint-income">
            <div class="hero-stat-lbl">1. Total Revenus</div>
            <div class="hero-stat-val tabular" style="color:#3C845F">${fmt(sum.totalIncome)}</div>
          </div>
          <div class="hero-stat tint-fixed">
            <div class="hero-stat-lbl">2. Charges fixes (${fmt(sum.remainingFixed)} à payer)</div>
            <div class="hero-stat-val tabular" style="color:#C86045">− ${fmt(sum.totalFixed)}</div>
          </div>
          <div class="hero-stat tint-savings">
            <div class="hero-stat-lbl">3. Reste à répartir</div>
            <div class="hero-stat-val tabular" style="color:${zbbTone}">${fmt(sum.unallocated)}</div>
          </div>
        </div>
      </div>

      <div class="bento-grid">
        <div class="glass-card card-pad">
          <div class="section-header" style="margin-top:0">
            <div>
              <div class="section-title">💰 Revenus du mois</div>
              <div class="section-subtitle">Reçus : ${fmt(sum.receivedIncome)} / ${fmt(sum.totalIncome)}</div>
            </div>
            <button class="btn btn-soft btn-xs" onclick="BudgetApp.openAddIncomeModal()">＋ Ajouter</button>
          </div>

          <div class="list-stack">
            ${m.incomes.length ? m.incomes.map((inc) => `
              <div class="item-row ${inc.received ? 'is-done' : ''}">
                <div class="item-left">
                  <button class="check-circle ${inc.received ? 'checked' : ''}" onclick="BudgetApp.toggleIncome('${inc.id}')" title="Marquer comme reçu">${inc.received ? '✓' : ''}</button>
                  <div style="min-width:0">
                    <div class="item-name">${esc(inc.name)}</div>
                    <div class="item-sub">Le ${inc.day || 1} du mois • ${inc.received ? 'Reçu ✓' : 'Attendu'}</div>
                  </div>
                </div>
                <div class="item-right">
                  <span class="item-amount pos tabular">+${fmt(inc.amount)}</span>
                  <button class="row-del-btn" onclick="BudgetApp.deleteIncome('${inc.id}')" title="Supprimer">✕</button>
                </div>
              </div>
            `).join('') : `<div class="empty-state"><p>Ajoute tes revenus (salaire, allocations, retraite…).</p></div>`}
          </div>
        </div>

        <div class="glass-card card-pad">
          <div class="section-header" style="margin-top:0">
            <div>
              <div class="section-title">🏠 Charges fixes &amp; Factures</div>
              <div class="section-subtitle">Payées : ${fmt(sum.paidFixed)} / ${fmt(sum.totalFixed)}</div>
            </div>
            <button class="btn btn-soft btn-xs" onclick="BudgetApp.openAddFixedModal()">＋ Ajouter</button>
          </div>

          <div class="list-stack">
            ${m.fixedBills.length ? m.fixedBills.map((f) => `
              <div class="item-row ${f.paid ? 'is-done' : ''}">
                <div class="item-left">
                  <button class="check-circle ${f.paid ? 'checked' : ''}" onclick="BudgetApp.toggleFixed('${f.id}')" title="Marquer comme payée">${f.paid ? '✓' : ''}</button>
                  <div style="min-width:0">
                    <div class="item-name">${esc(f.name)}</div>
                    <div class="item-sub">Prélèvement le ${f.day || 5} • ${f.paid ? 'Payée ✓' : 'À venir'}</div>
                  </div>
                </div>
                <div class="item-right">
                  <span class="item-amount neg tabular">−${fmt(f.amount)}</span>
                  <button class="row-del-btn" onclick="BudgetApp.deleteFixed('${f.id}')" title="Supprimer">✕</button>
                </div>
              </div>
            `).join('') : `<div class="empty-state"><p>Ajoute tes charges fixes (loyer, électricité, mutuelle…).</p></div>`}
          </div>
        </div>
      </div>

      <div class="section-header">
        <div>
          <div class="section-title">✉️ Répartition dans les enveloppes (${fmt(sum.totalBudgetedEnvelopes)})</div>
          <div class="section-subtitle">Clique sur « Modifier » pour ajuster le budget mensuel d’une enveloppe</div>
        </div>
        <button class="btn btn-glass btn-sm" onclick="BudgetApp.openEnvelopeFormModal()">＋ Nouvelle enveloppe</button>
      </div>
      <div class="glass-card card-pad">
        <div class="list-stack">
          ${m.envelopes.map((env) => `
            <div class="item-row">
              <div class="item-left">
                <div class="env-icon-badge" style="width:38px;height:38px;font-size:1.1rem;--env-color:${esc(env.color)}">${esc(env.emoji)}</div>
                <div>
                  <div class="item-name">${esc(env.name)}</div>
                  <div class="item-sub">${env.type === 'savings' ? 'Épargne' : 'Quotidien'} • ${env.mode === 'cash' ? 'Espèces' : 'Virtuel'}</div>
                </div>
              </div>
              <div class="item-right">
                <span class="item-amount tabular">${fmt(env.budgeted)}</span>
                <button class="btn btn-glass btn-xs" onclick="BudgetApp.openEnvelopeFormModal('${env.id}')">Modifier</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     VIEW 4 : ÉPARGNE, DÉFIS & CONSEILS ÉCONOMIES
     ========================================================================== */

  function renderSavings() {
    const container = document.getElementById('view-savings');
    const st = BudgetStore.getState();
    const sum = BudgetStore.getMonthSummary();
    const goalsSaved = st.goals.reduce((s, g) => s + (Number(g.current) || 0), 0);

    container.innerHTML = `
      <div class="glass-card card-pad" style="margin-bottom:16px">
        <div class="envelopes-toolbar" style="margin-bottom:0">
          <div>
            <div class="hero-label">Cagnotte Épargne &amp; Défis</div>
            <div style="font-family:var(--font-serif);font-size:2.3rem;line-height:1.05;margin-top:3px" class="tabular">
              ${fmt(sum.totalSavingsRemaining + sum.challengesSaved)}
            </div>
            <div class="section-subtitle" style="margin-top:4px">
              Enveloppes épargne : <strong>${fmt(sum.totalSavingsRemaining)}</strong> • Défis cochés : <strong>${fmt(sum.challengesSaved)}</strong> • Projets : <strong>${fmt(goalsSaved)}</strong>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-glass btn-sm" onclick="BudgetApp.openTipsModal()">💡 Astuces économies</button>
            <button class="btn btn-glass btn-sm" onclick="BudgetApp.openAddGoalModal()">🎯 Nouvel objectif</button>
            <button class="btn btn-primary btn-sm" onclick="BudgetApp.openAddChallengeModal()">＋ Créer un défi</button>
          </div>
        </div>
      </div>

      <div class="section-header">
        <div>
          <div class="section-title">✨ Défis d’épargne à cocher</div>
          <div class="section-subtitle">Touche une case dès que tu mets le montant de côté — chaque petite victoire compte !</div>
        </div>
      </div>

      ${st.challenges.map((ch) => {
        const doneCount = ch.cells.filter((c) => c.done).length;
        const saved = ch.cells.filter((c) => c.done).reduce((s, c) => s + c.amount, 0);
        const total = ch.cells.reduce((s, c) => s + c.amount, 0);
        const pct = total > 0 ? Math.round((saved / total) * 100) : 0;

        return `
          <div class="glass-card challenge-card">
            <div class="challenge-head">
              <div>
                <div class="challenge-title">${esc(ch.emoji)} ${esc(ch.title)}</div>
                <div class="section-subtitle" style="margin-top:3px">${esc(ch.description)}</div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <span class="hero-badge ok tabular">${fmt(saved)} / ${fmt(total)} (${pct}%)</span>
                <button class="btn btn-glass btn-xs" onclick="BudgetApp.resetChallenge('${ch.id}')" title="Recommencer">↺</button>
                <button class="row-del-btn" onclick="BudgetApp.deleteChallenge('${ch.id}')" title="Supprimer ce défi">✕</button>
              </div>
            </div>

            <div class="liquid-progress">
              <div class="liquid-fill" style="width:${pct}%;--env-color:var(--accent)"></div>
            </div>
            <div style="font-size:0.74rem;font-weight:700;color:var(--text-secondary)">${doneCount} / ${ch.cells.length} cases cochées</div>

            <div class="challenge-grid">
              ${ch.cells.map((cell, idx) => `
                <button class="challenge-cell ${cell.done ? 'done' : ''}" onclick="BudgetApp.toggleChallengeCell('${ch.id}', ${idx}, this)">
                  <span class="tabular">${cell.amount}${esc(st.profile.currency || '€')}</span>
                  ${cell.done ? '<span class="cell-check">✓</span>' : ''}
                </button>
              `).join('')}
            </div>
          </div>
        `;
      }).join('')}

      <div class="section-header">
        <div>
          <div class="section-title">🎯 Mes Projets &amp; Objectifs</div>
          <div class="section-subtitle">Suis tes grands projets avec fierté</div>
        </div>
        <button class="btn btn-glass btn-sm" onclick="BudgetApp.openAddGoalModal()">＋ Ajouter un projet</button>
      </div>

      ${st.goals.length ? `
        <div class="goals-grid">
          ${st.goals.map((g) => {
            const pct = g.target > 0 ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;
            return `
              <div class="glass-card goal-card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                  <div style="display:flex;align-items:center;gap:10px">
                    <div class="env-icon-badge" style="--env-color:${esc(g.color)}">${esc(g.emoji)}</div>
                    <div>
                      <div class="env-name">${esc(g.name)}</div>
                      <div class="item-sub">${g.deadline ? `Objectif : ${esc(g.deadline)}` : `${pct}% atteint`}</div>
                    </div>
                  </div>
                  <button class="row-del-btn" onclick="BudgetApp.deleteGoal('${g.id}')" title="Supprimer">✕</button>
                </div>

                <div style="display:flex;justify-content:space-between;align-items:baseline">
                  <span style="font-size:1.35rem;font-weight:800" class="tabular">${fmt(g.current)}</span>
                  <span class="item-sub tabular">sur ${fmt(g.target)} (${pct}%)</span>
                </div>

                <div class="liquid-progress" style="margin-bottom:4px">
                  <div class="liquid-fill" style="width:${pct}%;--env-color:${esc(g.color)}"></div>
                </div>

                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button class="btn btn-success btn-xs" onclick="BudgetApp.addGoalFunds('${g.id}', 10, this)">+10 ${esc(st.profile.currency)}</button>
                  <button class="btn btn-success btn-xs" onclick="BudgetApp.addGoalFunds('${g.id}', 25, this)">+25 ${esc(st.profile.currency)}</button>
                  <button class="btn btn-glass btn-xs" onclick="BudgetApp.openGoalCustomFund('${g.id}')">+ Autre</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="glass-card empty-state">
          <div class="empty-ico">🎯</div>
          <p>Ajoute un projet (Vacances, Maison, Voiture…) pour suivre ton avancée.</p>
        </div>
      `}
    `;
  }

  /* ==========================================================================
     VIEW 5 : SUIVI, STATS, 12 THÈMES, NOTIFS & SAUVEGARDE
     ========================================================================== */

  function renderTransactionRowHTML(tx, envMap) {
    const env = envMap[tx.envelopeId];
    const isNeg = tx.type === 'expense' || tx.type === 'transfer_out';
    const signStr = isNeg ? '−' : '+';
    const cls = isNeg ? 'neg' : 'pos';
    return `
      <div class="item-row">
        <div class="item-left">
          <div class="env-icon-badge" style="width:38px;height:38px;font-size:1.08rem;--env-color:${esc(env?.color || '#A6723B')}">${esc(env?.emoji || '💶')}</div>
          <div style="min-width:0">
            <div class="item-name">${esc(tx.label)}</div>
            <div class="item-sub">${esc(env?.name || 'Enveloppe')} • ${formatShortDate(tx.date)}${tx.note ? ` • ${esc(tx.note)}` : ''}</div>
          </div>
        </div>
        <div class="item-right">
          <span class="item-amount ${cls} tabular">${signStr}${fmt(tx.amount)}</span>
          <button class="row-del-btn" onclick="BudgetApp.deleteTx('${tx.id}')" title="Supprimer">✕</button>
        </div>
      </div>
    `;
  }

  function renderSettings() {
    const container = document.getElementById('view-settings');
    const st = BudgetStore.getState();
    const m = BudgetStore.getMonth();
    const themes = BudgetThemes.getAll();
    const envMap = Object.fromEntries(m.envelopes.map((e) => [e.id, e]));
    const histMonths = BudgetStore.getLastMonthsHistory(6);

    const filteredTx = m.transactions.filter((tx) => {
      if (historyEnvFilter !== 'all' && tx.envelopeId !== historyEnvFilter) return false;
      if (historySearch.trim()) {
        const q = historySearch.trim().toLowerCase();
        const envName = (envMap[tx.envelopeId]?.name || '').toLowerCase();
        const hay = `${tx.label} ${tx.note || ''} ${envName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const spentList = m.envelopes.map((env) => {
      const es = BudgetStore.getEnvelopeStats(st.activeMonth, env.id);
      return { env, spent: es.expenses, cap: es.totalAvailable };
    }).filter((x) => x.spent > 0).sort((a, b) => b.spent - a.spent);
    const maxSpent = Math.max(1, ...spentList.map((x) => x.spent));
    const maxBar = Math.max(1, ...histMonths.map((h) => Math.max(h.income, h.spent)));

    container.innerHTML = `
      <div class="glass-card card-pad" style="margin-bottom:16px">
        <div class="section-header" style="margin-top:0">
          <div>
            <div class="section-title">🎨 12 Thèmes Liquid Glass</div>
            <div class="section-subtitle">Choisis l’ambiance claire ou sombre qui te plaît le plus</div>
          </div>
        </div>
        <div class="themes-grid">
          ${themes.map((t) => `
            <button class="theme-tile ${st.profile.theme === t.id ? 'active' : ''}" onclick="BudgetApp.selectTheme('${t.id}')">
              <div class="theme-swatches">
                ${t.swatch.map((c) => `<span class="theme-swatch-dot" style="background:${c}"></span>`).join('')}
              </div>
              <div class="theme-tile-name">${esc(t.name)}</div>
              <div class="theme-tile-tag">${esc(t.tag)} • ${t.mode === 'dark' ? 'Sombre' : 'Clair'}</div>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="bento-grid" style="margin-bottom:16px">
        <div class="glass-card card-pad">
          <div class="section-title" style="margin-bottom:12px">💛 Personnalisation, Confort &amp; Notifications</div>
          <div class="form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="inpProfileName">Prénom affiché</label>
                <input id="inpProfileName" class="input" type="text" value="${esc(st.profile.name)}" onchange="BudgetApp.saveProfileField('name', this.value)" placeholder="Ex: Maman" />
              </div>
              <div class="field">
                <label for="inpCurrency">Devise</label>
                <select id="inpCurrency" class="select" onchange="BudgetApp.saveProfileField('currency', this.value)">
                  ${['€', 'CHF', '$', '£', 'MAD', 'CAD'].map((c) => `<option value="${c}" ${st.profile.currency === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="item-row">
              <div>
                <div class="item-name">🔍 Mode Confort Visuel</div>
                <div class="item-sub">Agrandit légèrement tous les textes et chiffres</div>
              </div>
              <button class="btn ${st.profile.comfortFont ? 'btn-primary' : 'btn-glass'} btn-sm" onclick="BudgetApp.toggleComfortFont()">
                ${st.profile.comfortFont ? 'Activé ✓' : 'Normal'}
              </button>
            </div>

            <div class="item-row">
              <div>
                <div class="item-name">🔔 Notifications &amp; Rappels</div>
                <div class="item-sub">Factures, enveloppes, mot doux quotidien et rappels persos</div>
              </div>
              <button class="btn btn-soft btn-sm" onclick="BudgetApp.openNotificationsModal()">Régler</button>
            </div>
          </div>
        </div>

        <div class="glass-card card-pad">
          <div class="section-title" style="margin-bottom:8px">💾 Double Sauvegarde Automatique</div>
          <div class="alert-banner ok" style="margin-bottom:12px">
            <span>🛡️ Tout s’enregistre automatiquement à chaque action (double mémoire sécurisée sur ton appareil). Dernière sauvegarde : <strong>${formatTimeHHMM(st.lastSavedAt)}</strong></span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">
            <button class="btn btn-glass btn-sm" onclick="BudgetApp.downloadBackup()">⬇️ Copier sauvegarde (.json)</button>
            <button class="btn btn-glass btn-sm" onclick="document.getElementById('importJsonInput').click()">⬆️ Restaurer</button>
            <button class="btn btn-glass btn-sm" onclick="BudgetApp.downloadCSV()">📊 Export Excel (CSV)</button>
            <button class="btn btn-glass btn-sm" onclick="window.print()">🖨️ Imprimer</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;padding-top:10px;border-top:1px solid var(--glass-border-soft)">
            <button class="btn btn-soft btn-xs" onclick="BudgetApp.confirmCleanStart()">✨ Démarrer mon vrai budget (vider l’exemple)</button>
            <button class="btn btn-glass btn-xs" onclick="BudgetApp.confirmRestoreDemo()">🔄 Recharger l’exemple</button>
          </div>
          <div class="item-sub" style="margin-top:10px;line-height:1.45">
            📱 <strong>Installer sur téléphone :</strong> iPhone (Safari) → <em>Partager → Sur l’écran d’accueil</em> • Android (Chrome) → <em>Menu ⋮ → Installer l’application</em>.
          </div>
        </div>
      </div>

      <div class="bento-grid" style="margin-bottom:16px">
        <div class="glass-card card-pad">
          <div class="section-title" style="margin-bottom:12px">📊 Top dépenses du mois</div>
          ${spentList.length ? `
            <div class="bar-list">
              ${spentList.map((item) => `
                <div>
                  <div class="bar-row-top">
                    <span>${esc(item.env.emoji)} ${esc(item.env.name)}</span>
                    <span class="tabular">${fmt(item.spent)}</span>
                  </div>
                  <div class="liquid-progress" style="margin-bottom:0">
                    <div class="liquid-fill" style="width:${Math.round((item.spent / maxSpent) * 100)}%;--env-color:${esc(item.env.color)}"></div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<div class="section-subtitle">Aucune dépense sur ce mois pour le moment.</div>`}
        </div>

        <div class="glass-card card-pad">
          <div class="section-title" style="margin-bottom:12px">📈 Évolution des mois enregistrés</div>
          <div style="display:flex;align-items:flex-end;justify-content:space-around;gap:10px;height:150px;padding-top:14px">
            ${histMonths.map((h) => {
              const hInc = Math.max(8, Math.round((h.income / maxBar) * 112));
              const hSp = Math.max(8, Math.round((h.spent / maxBar) * 112));
              return `
                <div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex:1">
                  <div style="display:flex;align-items:flex-end;gap:4px;height:116px">
                    <div title="Revenus: ${fmt(h.income)}" style="width:14px;height:${hInc}px;border-radius:7px 7px 3px 3px;background:#4E9A74;opacity:0.88"></div>
                    <div title="Dépenses totales: ${fmt(h.spent)}" style="width:14px;height:${hSp}px;border-radius:7px 7px 3px 3px;background:#D46A8E;opacity:0.92"></div>
                  </div>
                  <span style="font-size:0.72rem;font-weight:700;text-transform:capitalize;color:var(--text-secondary)">${esc(h.label)}</span>
                </div>
              `;
            }).join('')}
          </div>
          <div class="zbb-legend" style="justify-content:center;margin-top:8px">
            <span><i class="zbb-dot" style="background:#4E9A74"></i>Revenus</span>
            <span><i class="zbb-dot" style="background:#D46A8E"></i>Charges + Dépenses</span>
          </div>
        </div>
      </div>

      <div class="glass-card card-pad">
        <div class="section-header" style="margin-top:0">
          <div class="section-title">🧾 Historique complet (${filteredTx.length})</div>
        </div>
        <div class="history-filters">
          <input class="input" style="flex:1;min-width:180px" type="search" placeholder="Rechercher un achat, magasin…" value="${esc(historySearch)}" oninput="BudgetApp.setHistorySearch(this.value)" />
          <select class="select" style="width:auto;min-width:170px" onchange="BudgetApp.setHistoryEnv(this.value)">
            <option value="all" ${historyEnvFilter === 'all' ? 'selected' : ''}>Toutes les enveloppes</option>
            ${m.envelopes.map((e) => `<option value="${e.id}" ${historyEnvFilter === e.id ? 'selected' : ''}>${esc(e.emoji)} ${esc(e.name)}</option>`).join('')}
          </select>
        </div>

        ${filteredTx.length ? `
          <div class="list-stack">
            ${filteredTx.map((tx) => renderTransactionRowHTML(tx, envMap)).join('')}
          </div>
        ` : `<div class="empty-state"><p>Aucune opération ne correspond à cette recherche.</p></div>`}
      </div>
    `;
  }

  function setHistorySearch(val) { historySearch = val; renderSettings(); }
  function setHistoryEnv(val) { historyEnvFilter = val; renderSettings(); }

  /* ==========================================================================
     MODALS (NOTIFICATIONS, TIPS LIBRARY, TRACKER, TX, ATM, ENVELOPE, ROLLOVER)
     ========================================================================== */

  function openModal(html) {
    const backdrop = document.getElementById('modalBackdrop');
    const sheet = document.getElementById('modalSheet');
    sheet.innerHTML = html;
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    const backdrop = document.getElementById('modalBackdrop');
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  function openNotificationsModal() {
    const st = BudgetStore.getState();
    const prefs = st.notifications;
    const active = BudgetStore.getActiveNotifications();
    const permGranted = ('Notification' in window) && Notification.permission === 'granted';

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">🔔 Notifications &amp; Rappels</div>
          <div class="item-sub">Reste sereine avec des petits rappels doux</div>
        </div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>

      <!-- SYSTEM NOTIFICATIONS BANNER -->
      <div class="glass-card card-pad" style="background:var(--glass-bg-subtle);margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <div style="font-weight:800;font-size:0.9rem">Notifications sur cet appareil</div>
            <div class="item-sub">${permGranted && prefs.browserEnabled ? 'Activées ✓ Tu recevras tes rappels doux' : 'Active-les pour recevoir tes rappels et mots encourageants'}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${permGranted && prefs.browserEnabled
              ? `<button class="btn btn-success btn-xs" onclick="BudgetApp.testNotification()">🔔 Tester</button>`
              : `<button class="btn btn-primary btn-xs" onclick="BudgetApp.requestBrowserNotifications()">Activer</button>`
            }
            ${!(permGranted && prefs.browserEnabled) ? `<button class="btn btn-glass btn-xs" onclick="BudgetApp.testNotification()">Aperçu</button>` : ''}
          </div>
        </div>
      </div>

      <!-- ACTIVE NOTIFICATIONS LIST -->
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <div class="section-title" style="font-size:0.9rem">📬 Alertes &amp; Mots doux (${active.length})</div>
        ${(prefs.dismissedIds || []).length ? `<button class="btn btn-glass btn-xs" onclick="BudgetApp.restoreNotifs()">Tout réafficher</button>` : ''}
      </div>

      <div class="list-stack" style="margin-bottom:16px">
        ${active.length ? active.map((n) => `
          <div class="notif-card tone-${n.tone}">
            <div style="display:flex;gap:10px;align-items:flex-start;flex:1">
              <span style="font-size:1.25rem;line-height:1.1">${esc(n.emoji)}</span>
              <div>
                <div style="font-weight:800;font-size:0.86rem">${esc(n.title)}</div>
                <div class="item-sub" style="margin-top:2px;line-height:1.4">${esc(n.body)}</div>
              </div>
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0">
              ${n.actionTab ? `<button class="btn btn-glass btn-xs" onclick="BudgetApp.closeModal();BudgetApp.switchTab('${n.actionTab}')">Voir</button>` : ''}
              <button class="row-del-btn" onclick="BudgetApp.dismissNotif('${esc(n.id)}')" title="Marquer comme lu">✓</button>
            </div>
          </div>
        `).join('') : `<div class="empty-state" style="padding:14px"><p>Tout est calme et à jour ✨</p></div>`}
      </div>

      <!-- NOTIFICATION PREFERENCES -->
      <div class="section-title" style="font-size:0.9rem;margin-bottom:8px">⚙️ Préférences des rappels</div>
      <div class="list-stack" style="margin-bottom:16px">
        <div class="item-row">
          <div><div class="item-name">🏠 Rappels charges fixes</div><div class="item-sub">Alerte 5 jours avant chaque prélèvement</div></div>
          <button class="btn ${prefs.billAlerts ? 'btn-primary' : 'btn-glass'} btn-xs" onclick="BudgetApp.toggleNotifPref('billAlerts')">${prefs.billAlerts ? 'Oui ✓' : 'Non'}</button>
        </div>
        <div class="item-row">
          <div><div class="item-name">✉️ Alertes enveloppes (80%)</div><div class="item-sub">Prévention douce avant de vider une enveloppe</div></div>
          <button class="btn ${prefs.envelopeAlerts ? 'btn-primary' : 'btn-glass'} btn-xs" onclick="BudgetApp.toggleNotifPref('envelopeAlerts')">${prefs.envelopeAlerts ? 'Oui ✓' : 'Non'}</button>
        </div>
        <div class="item-row">
          <div><div class="item-name">🌸 Conseil &amp; mot doux quotidien</div><div class="item-sub">Heure souhaitée : <input type="time" value="${esc(prefs.dailyTime || '19:00')}" onchange="BudgetApp.setNotifTime(this.value)" style="border:none;background:transparent;color:var(--accent);font-weight:800;font-family:inherit" /></div></div>
          <button class="btn ${prefs.dailyEncouragement ? 'btn-primary' : 'btn-glass'} btn-xs" onclick="BudgetApp.toggleNotifPref('dailyEncouragement')">${prefs.dailyEncouragement ? 'Oui ✓' : 'Non'}</button>
        </div>
        <div class="item-row">
          <div><div class="item-name">🎵 Petit carillon doux</div><div class="item-sub">Son discret lors des rappels et réussites</div></div>
          <button class="btn ${prefs.soundEnabled ? 'btn-primary' : 'btn-glass'} btn-xs" onclick="BudgetApp.toggleNotifPref('soundEnabled')">${prefs.soundEnabled ? 'Oui ✓' : 'Non'}</button>
        </div>
      </div>

      <!-- CUSTOM REMINDERS -->
      <div class="section-title" style="font-size:0.9rem;margin-bottom:8px">📅 Mes rappels personnalisés</div>
      <div class="list-stack" style="margin-bottom:12px">
        ${(prefs.customReminders || []).map((r) => `
          <div class="item-row ${!r.active ? 'is-done' : ''}">
            <div class="item-left">
              <button class="check-circle ${r.active ? 'checked' : ''}" onclick="BudgetApp.toggleCustomReminder('${r.id}')">${r.active ? '✓' : ''}</button>
              <div>
                <div class="item-name">${esc(r.title)}</div>
                <div class="item-sub">${esc(r.frequency)} • ${esc(r.time)}</div>
              </div>
            </div>
            <button class="row-del-btn" onclick="BudgetApp.deleteCustomReminder('${r.id}')">✕</button>
          </div>
        `).join('')}
      </div>

      <form class="form-grid" onsubmit="BudgetApp.submitCustomReminder(event)" style="padding-top:10px;border-top:1px solid var(--glass-border-soft)">
        <div class="field">
          <label>Ajouter un rappel personnel</label>
          <input class="input" name="title" type="text" placeholder="Ex: Vérifier mes enveloppes avant les courses" required />
        </div>
        <div class="form-row-2">
          <select class="select" name="frequency">
            <option value="Tous les jours">Tous les jours</option>
            <option value="Chaque dimanche" selected>Chaque dimanche</option>
            <option value="Chaque vendredi">Chaque vendredi</option>
            <option value="Le 1er du mois">Le 1er du mois</option>
          </select>
          <input class="input" name="time" type="time" value="18:30" />
        </div>
        <button class="btn btn-primary btn-sm" type="submit">＋ Ajouter ce rappel</button>
      </form>
    `);
  }

  function openTipsModal(cat = tipsCategoryFilter) {
    tipsCategoryFilter = cat;
    const cats = ['Tous', 'Courses', 'Enveloppes', 'Épargne', 'Factures', 'Shopping', 'Maison'];
    const tips = BudgetStore.SAVING_TIPS.filter((t) => cat === 'Tous' || t.cat === cat);

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">💡 Conseils doux pour économiser</div>
          <div class="item-sub">Des astuces simples, concrètes et sans se priver</div>
        </div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>

      <div class="chip-bar" style="margin-bottom:14px">
        ${cats.map((c) => `
          <button class="filter-chip ${cat === c ? 'active' : ''}" onclick="BudgetApp.openTipsModal('${c}')">${esc(c)}</button>
        `).join('')}
      </div>

      <div class="tips-library-grid">
        ${tips.map((t) => `
          <div class="tip-lib-card">
            <span class="tip-cat-pill">${esc(t.emoji)} ${esc(t.cat)}</span>
            <div style="font-weight:800;font-size:0.9rem;margin-top:2px">${esc(t.title)}</div>
            <div style="font-size:0.8rem;color:var(--text-secondary);line-height:1.45">${esc(t.text)}</div>
          </div>
        `).join('')}
      </div>
    `);
  }

  function openEnvelopeDetail(envId) {
    const st = BudgetStore.getState();
    const m = BudgetStore.getMonth();
    const env = m.envelopes.find((e) => e.id === envId);
    if (!env) return;

    const es = BudgetStore.getEnvelopeStats(st.activeMonth, envId);
    const envTxs = m.transactions
      .filter((t) => t.envelopeId === envId)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));

    let running = (Number(env.budgeted) || 0) + (Number(env.initialCarry) || 0);
    const rows = envTxs.map((t) => {
      const isNeg = t.type === 'expense' || t.type === 'transfer_out';
      running = Math.round((running + (isNeg ? -t.amount : t.amount)) * 100) / 100;
      return { ...t, isNeg, running };
    }).reverse();

    openModal(`
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:10px">
          <div class="env-icon-badge" style="--env-color:${esc(env.color)}">${esc(env.emoji)}</div>
          <div>
            <div class="modal-title">${esc(env.name)}</div>
            <div class="item-sub">${env.mode === 'cash' ? '💵 Enveloppe espèces' : '💳 Enveloppe virtuelle'} • ${env.type === 'savings' ? 'Épargne' : 'Quotidien'}</div>
          </div>
        </div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>

      <div class="glass-card card-pad" style="margin-bottom:14px;background:var(--glass-bg-subtle)">
        <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px">
          <div>
            <div class="hero-label">Solde actuel dans l’enveloppe</div>
            <div style="font-family:var(--font-serif);font-size:2.2rem;line-height:1.1;color:${es.remaining < 0 ? 'var(--danger)' : 'var(--text-primary)'}" class="tabular">${fmt(es.remaining)}</div>
          </div>
          <div style="text-align:right;font-size:0.8rem;color:var(--text-secondary)">
            <div>Budget du mois : <strong class="tabular">${fmt(es.budgeted)}</strong></div>
            ${es.initialCarry ? `<div>Report précédent : <strong class="tabular">+${fmt(es.initialCarry)}</strong></div>` : ''}
            <div>Dépensé : <strong class="tabular">${fmt(es.expenses)}</strong></div>
          </div>
        </div>
        ${env.notes ? `<div class="item-sub" style="margin-top:8px">📝 ${esc(env.notes)}</div>` : ''}
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
        <button class="btn btn-primary btn-sm" onclick="BudgetApp.openQuickTxModal('expense', '${env.id}')">− Dépenser</button>
        <button class="btn btn-success btn-sm" onclick="BudgetApp.openQuickTxModal('deposit', '${env.id}')">＋ Remplir</button>
        <button class="btn btn-glass btn-sm" onclick="BudgetApp.openTransferModal('${env.id}')">⇄ Transférer</button>
        <button class="btn btn-glass btn-sm" onclick="BudgetApp.openEnvelopeFormModal('${env.id}')">✏️ Modifier</button>
        <button class="btn btn-danger btn-sm" onclick="BudgetApp.confirmDeleteEnvelope('${env.id}')">🗑️</button>
      </div>

      <div class="section-title" style="font-size:0.9rem;margin-bottom:6px">📄 Tracker de l’enveloppe</div>
      ${rows.length ? `
        <table class="tracker-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Opération</th>
              <th style="text-align:right">Montant</th>
              <th style="text-align:right">Solde</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td>${formatShortDate(r.date)}</td>
                <td><strong>${esc(r.label)}</strong>${r.note ? `<div class="item-sub">${esc(r.note)}</div>` : ''}</td>
                <td class="num tabular" style="color:${r.isNeg ? 'var(--danger)' : 'var(--success)'}">${r.isNeg ? '−' : '+'}${fmt(r.amount)}</td>
                <td class="num tabular">${fmt(r.running)}</td>
                <td><button class="row-del-btn" onclick="BudgetApp.deleteTxFromDetail('${r.id}', '${env.id}')">✕</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : `<div class="empty-state" style="padding:18px 8px"><p>Aucune opération notée dans cette enveloppe ce mois-ci.</p></div>`}
    `);
  }

  function openQuickTxModal(type = 'expense', preselectedEnvId = '') {
    const m = BudgetStore.getMonth();
    if (!m.envelopes.length) {
      showToast('Crée d’abord une enveloppe !');
      openEnvelopeFormModal();
      return;
    }
    const chosenId = preselectedEnvId || m.envelopes[0].id;
    const isExp = type === 'expense';

    openModal(`
      <div class="modal-header">
        <div class="modal-title">${isExp ? '💸 Noter une dépense' : '💵 Remplir une enveloppe'}</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>

      <form id="txForm" class="form-grid" onsubmit="BudgetApp.submitQuickTx(event)">
        <div style="display:flex;gap:8px">
          <button type="button" class="filter-chip ${isExp ? 'active' : ''}" style="flex:1" onclick="BudgetApp.openQuickTxModal('expense', '${chosenId}')">− Dépense</button>
          <button type="button" class="filter-chip ${!isExp ? 'active' : ''}" style="flex:1" onclick="BudgetApp.openQuickTxModal('deposit', '${chosenId}')">＋ Remplissage / Ajout</button>
        </div>
        <input type="hidden" name="type" value="${type}" />

        <div class="field">
          <label>Enveloppe</label>
          <select class="select" name="envelopeId" required>
            ${m.envelopes.map((e) => {
              const es = BudgetStore.getEnvelopeStats(BudgetStore.getState().activeMonth, e.id);
              return `<option value="${e.id}" ${e.id === chosenId ? 'selected' : ''}>${esc(e.emoji)} ${esc(e.name)} (reste ${fmt(es.remaining)})</option>`;
            }).join('')}
          </select>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label>Montant (${esc(BudgetStore.getState().profile.currency)})</label>
            <input class="input" name="amount" type="number" step="0.01" min="0.01" placeholder="Ex: 24,50" required autofocus />
          </div>
          <div class="field">
            <label>Date</label>
            <input class="input" name="date" type="date" value="${BudgetStore.todayISO()}" required />
          </div>
        </div>

        <div class="field">
          <label>Libellé</label>
          <input class="input" name="label" type="text" placeholder="${isExp ? 'Ex: Boulangerie, Carrefour, Pharmacie…' : 'Ex: Ajout espèces, Monnaie rendue…'}" required />
        </div>

        <div class="field">
          <label>Note (facultatif)</label>
          <input class="input" name="note" type="text" placeholder="Un petit détail utile…" />
        </div>

        <button class="btn btn-primary" type="submit" style="margin-top:4px">${isExp ? 'Enregistrer la dépense' : 'Ajouter à l’enveloppe'}</button>
      </form>
    `);
  }

  function submitQuickTx(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const amount = parseFloat(fd.get('amount'));
    if (!amount || amount <= 0) return;

    const envId = fd.get('envelopeId');
    const type = fd.get('type');
    BudgetStore.addTransaction({
      envelopeId: envId,
      type,
      amount,
      date: fd.get('date'),
      label: fd.get('label'),
      note: fd.get('note')
    });
    closeModal();
    renderAll();

    // Check gentle envelope alert after expense
    if (type === 'expense') {
      const es = BudgetStore.getEnvelopeStats(BudgetStore.getState().activeMonth, envId);
      if (es.remaining < 0) {
        showToast('Dépense enregistrée — petit dépassement sur cette enveloppe, tu peux ajuster 💛');
      } else {
        showToast(`Dépense notée ✓ Il reste ${fmt(es.remaining)} dans cette enveloppe`);
      }
    } else {
      playGentleChime();
      showToast(BudgetStore.pickPositiveToast());
    }
  }

  function openTransferModal(fromPre = '') {
    const m = BudgetStore.getMonth();
    if (m.envelopes.length < 2) {
      showToast('Il faut au moins 2 enveloppes pour faire un transfert.');
      return;
    }
    const fromId = fromPre || m.envelopes[0].id;
    const toId = m.envelopes.find((e) => e.id !== fromId)?.id || m.envelopes[0].id;

    openModal(`
      <div class="modal-header">
        <div class="modal-title">⇄ Transférer entre deux enveloppes</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>
      <div class="section-subtitle" style="margin-bottom:12px">Idéal en fin de semaine pour glisser tes économies de Courses vers Vacances ou Épargne !</div>

      <form class="form-grid" onsubmit="BudgetApp.submitTransfer(event)">
        <div class="field">
          <label>Depuis l’enveloppe</label>
          <select class="select" name="fromId" required>
            ${m.envelopes.map((e) => `<option value="${e.id}" ${e.id === fromId ? 'selected' : ''}>${esc(e.emoji)} ${esc(e.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Vers l’enveloppe</label>
          <select class="select" name="toId" required>
            ${m.envelopes.map((e) => `<option value="${e.id}" ${e.id === toId ? 'selected' : ''}>${esc(e.emoji)} ${esc(e.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label>Montant (${esc(BudgetStore.getState().profile.currency)})</label>
            <input class="input" name="amount" type="number" step="0.01" min="0.01" placeholder="Ex: 35" required autofocus />
          </div>
          <div class="field">
            <label>Date</label>
            <input class="input" name="date" type="date" value="${BudgetStore.todayISO()}" required />
          </div>
        </div>
        <div class="field">
          <label>Libellé (facultatif)</label>
          <input class="input" name="label" type="text" placeholder="Ex: Économie fin de semaine" />
        </div>
        <button class="btn btn-primary" type="submit">Valider le transfert</button>
      </form>
    `);
  }

  function submitTransfer(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const fromId = fd.get('fromId');
    const toId = fd.get('toId');
    const amount = parseFloat(fd.get('amount'));
    if (fromId === toId) { showToast('Choisis deux enveloppes différentes.'); return; }
    if (!amount || amount <= 0) return;

    BudgetStore.transferBetweenEnvelopes({ fromId, toId, amount, date: fd.get('date'), label: fd.get('label') });
    closeModal();
    renderAll();
    playGentleChime();
    showToast('Transfert enregistré ✨ Super réflexe !');
  }

  function openATMModal() {
    const { totals, perEnvelope } = BudgetStore.getATMBreakdown();

    openModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">🏧 Calculateur de billets (Retrait banque)</div>
          <div class="item-sub">Pour remplir tes enveloppes en espèces façon cash stuffing</div>
        </div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>

      <div class="glass-card card-pad" style="background:var(--glass-bg-subtle);text-align:center">
        <div class="hero-label">Total espèces à retirer pour le mois</div>
        <div style="font-family:var(--font-serif);font-size:2.4rem;line-height:1.1;margin-top:4px" class="tabular">${fmt(totals.totalAmount)}</div>
      </div>

      <div class="atm-bill-grid">
        <div class="bill-card">
          <span class="bill-denom bill-50">50 €</span>
          <div class="bill-count tabular">× ${totals.b50}</div>
          <div class="bill-sub tabular">${fmt(totals.b50 * 50)}</div>
        </div>
        <div class="bill-card">
          <span class="bill-denom bill-20">20 €</span>
          <div class="bill-count tabular">× ${totals.b20}</div>
          <div class="bill-sub tabular">${fmt(totals.b20 * 20)}</div>
        </div>
        <div class="bill-card">
          <span class="bill-denom bill-10">10 €</span>
          <div class="bill-count tabular">× ${totals.b10}</div>
          <div class="bill-sub tabular">${fmt(totals.b10 * 10)}</div>
        </div>
        <div class="bill-card">
          <span class="bill-denom bill-5">5 €</span>
          <div class="bill-count tabular">× ${totals.b5}</div>
          <div class="bill-sub tabular">${fmt(totals.b5 * 5)}</div>
        </div>
      </div>

      ${totals.coins > 0 ? `<div class="item-sub" style="text-align:center;margin-bottom:12px">+ ${fmt(totals.coins)} en pièces</div>` : ''}

      <div class="section-title" style="font-size:0.9rem;margin:14px 0 8px">📋 Détail par enveloppe espèces</div>
      <div class="list-stack">
        ${perEnvelope.length ? perEnvelope.map((p) => {
          const parts = [];
          if (p.b50) parts.push(`${p.b50}×50€`);
          if (p.b20) parts.push(`${p.b20}×20€`);
          if (p.b10) parts.push(`${p.b10}×10€`);
          if (p.b5) parts.push(`${p.b5}×5€`);
          if (p.coins) parts.push(`+${fmt(p.coins)}`);
          return `
            <div class="item-row">
              <div class="item-left">
                <span style="font-size:1.25rem">${esc(p.envelope.emoji)}</span>
                <div>
                  <div class="item-name">${esc(p.envelope.name)}</div>
                  <div class="item-sub">${parts.join(' • ') || '—'}</div>
                </div>
              </div>
              <strong class="tabular">${fmt(p.amount)}</strong>
            </div>
          `;
        }).join('') : `<div class="empty-state"><p>Aucune enveloppe en mode « Espèces » avec un budget supérieur à 0.</p></div>`}
      </div>
    `);
  }

  let formEmoji = '🛒';
  let formColor = BudgetStore.ENVELOPE_COLORS[0];

  function openEnvelopeFormModal(editId = '') {
    const m = BudgetStore.getMonth();
    const existing = editId ? m.envelopes.find((e) => e.id === editId) : null;
    formEmoji = existing ? existing.emoji : '🛒';
    formColor = existing ? existing.color : BudgetStore.ENVELOPE_COLORS[0];

    openModal(`
      <div class="modal-header">
        <div class="modal-title">${existing ? '✏️ Modifier l’enveloppe' : '✉️ Nouvelle enveloppe'}</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>

      <form class="form-grid" onsubmit="BudgetApp.submitEnvelopeForm(event)">
        <input type="hidden" name="id" value="${esc(existing?.id || '')}" />
        <input type="hidden" name="emoji" id="envEmojiVal" value="${esc(formEmoji)}" />
        <input type="hidden" name="color" id="envColorVal" value="${esc(formColor)}" />

        <div class="field">
          <label>Nom de la catégorie</label>
          <input class="input" name="name" type="text" value="${esc(existing?.name || '')}" placeholder="Ex: Courses, Coiffeur, Vacances…" required autofocus />
        </div>

        <div class="form-row-2">
          <div class="field">
            <label>Budget mensuel (${esc(BudgetStore.getState().profile.currency)})</label>
            <input class="input" name="budgeted" type="number" step="0.01" min="0" value="${existing ? existing.budgeted : ''}" placeholder="Ex: 150" required />
          </div>
          <div class="field">
            <label>Report / Solde initial</label>
            <input class="input" name="initialCarry" type="number" step="0.01" min="0" value="${existing ? (existing.initialCarry || 0) : 0}" />
          </div>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label>Type d’enveloppe</label>
            <select class="select" name="type">
              <option value="variable" ${existing?.type !== 'savings' ? 'selected' : ''}>🛒 Quotidien (dépenses variables)</option>
              <option value="savings" ${existing?.type === 'savings' ? 'selected' : ''}>🌸 Épargne &amp; Fonds de prévoyance</option>
            </select>
          </div>
          <div class="field">
            <label>Format</label>
            <select class="select" name="mode">
              <option value="cash" ${existing?.mode !== 'virtual' ? 'selected' : ''}>💵 Espèces (classeur physique)</option>
              <option value="virtual" ${existing?.mode === 'virtual' ? 'selected' : ''}>💳 Virtuel / Carte bancaire</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label>Icône</label>
          <div class="emoji-picker-row" id="emojiPicker">
            ${BudgetStore.ENVELOPE_EMOJIS.map((em) => `
              <button type="button" class="emoji-opt ${em === formEmoji ? 'active' : ''}" onclick="BudgetApp.pickEmoji('${em}', this)">${em}</button>
            `).join('')}
          </div>
        </div>

        <div class="field">
          <label>Jolie couleur de l’enveloppe</label>
          <div class="color-picker-row" id="colorPicker">
            ${BudgetStore.ENVELOPE_COLORS.map((col) => `
              <button type="button" class="color-opt ${col === formColor ? 'active' : ''}" style="background:${col}" onclick="BudgetApp.pickColor('${col}', this)"></button>
            `).join('')}
          </div>
        </div>

        <div class="field">
          <label>Petite note (facultatif)</label>
          <input class="input" name="notes" type="text" value="${esc(existing?.notes || '')}" placeholder="Ex: Supermarché, marché, boulangerie" />
        </div>

        <button class="btn btn-primary" type="submit">${existing ? 'Enregistrer les modifications' : 'Créer l’enveloppe'}</button>
      </form>
    `);
  }

  function pickEmoji(em, btn) {
    formEmoji = em;
    const inp = document.getElementById('envEmojiVal');
    if (inp) inp.value = em;
    document.querySelectorAll('#emojiPicker .emoji-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  }

  function pickColor(col, btn) {
    formColor = col;
    const inp = document.getElementById('envColorVal');
    if (inp) inp.value = col;
    document.querySelectorAll('#colorPicker .color-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  }

  function submitEnvelopeForm(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    BudgetStore.saveEnvelope({
      id: fd.get('id') || undefined,
      name: fd.get('name'),
      emoji: fd.get('emoji'),
      color: fd.get('color'),
      type: fd.get('type'),
      mode: fd.get('mode'),
      budgeted: parseFloat(fd.get('budgeted')) || 0,
      initialCarry: parseFloat(fd.get('initialCarry')) || 0,
      notes: fd.get('notes')
    });
    closeModal();
    renderAll();
    showToast(fd.get('id') ? 'Enveloppe mise à jour ✓' : 'Jolie nouvelle enveloppe ajoutée ✨');
  }

  function openAddIncomeModal() {
    openModal(`
      <div class="modal-header">
        <div class="modal-title">💰 Ajouter un revenu</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>
      <form class="form-grid" onsubmit="BudgetApp.submitIncome(event)">
        <div class="field">
          <label>Libellé</label>
          <input class="input" name="name" type="text" placeholder="Ex: Salaire, CAF, Prime, Retraite…" required autofocus />
        </div>
        <div class="form-row-2">
          <div class="field">
            <label>Montant (${esc(BudgetStore.getState().profile.currency)})</label>
            <input class="input" name="amount" type="number" step="0.01" min="0.01" required />
          </div>
          <div class="field">
            <label>Jour du mois</label>
            <input class="input" name="day" type="number" min="1" max="31" value="1" />
          </div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:0.86rem;font-weight:700;cursor:pointer">
          <input type="checkbox" name="received" checked /> Déjà reçu sur le compte
        </label>
        <button class="btn btn-primary" type="submit">Ajouter le revenu</button>
      </form>
    `);
  }

  function submitIncome(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    BudgetStore.addIncome({
      name: fd.get('name'),
      amount: parseFloat(fd.get('amount')) || 0,
      day: parseInt(fd.get('day'), 10) || 1,
      received: fd.get('received') === 'on'
    });
    closeModal();
    renderAll();
    showToast('Revenu enregistré ✓');
  }

  function openAddFixedModal() {
    openModal(`
      <div class="modal-header">
        <div class="modal-title">🏠 Ajouter une charge fixe</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>
      <form class="form-grid" onsubmit="BudgetApp.submitFixed(event)">
        <div class="field">
          <label>Libellé</label>
          <input class="input" name="name" type="text" placeholder="Ex: Loyer, Électricité, Internet, Assurance…" required autofocus />
        </div>
        <div class="form-row-2">
          <div class="field">
            <label>Montant (${esc(BudgetStore.getState().profile.currency)})</label>
            <input class="input" name="amount" type="number" step="0.01" min="0.01" required />
          </div>
          <div class="field">
            <label>Jour de prélèvement</label>
            <input class="input" name="day" type="number" min="1" max="31" value="5" />
          </div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:0.86rem;font-weight:700;cursor:pointer">
          <input type="checkbox" name="paid" /> Déjà payée ce mois-ci
        </label>
        <button class="btn btn-primary" type="submit">Ajouter la charge fixe</button>
      </form>
    `);
  }

  function submitFixed(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    BudgetStore.addFixedBill({
      name: fd.get('name'),
      amount: parseFloat(fd.get('amount')) || 0,
      day: parseInt(fd.get('day'), 10) || 5,
      paid: fd.get('paid') === 'on'
    });
    closeModal();
    renderAll();
    showToast('Charge fixe enregistrée ✓');
  }

  function openAddChallengeModal() {
    openModal(`
      <div class="modal-header">
        <div class="modal-title">✨ Créer un défi d’épargne</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>
      <form class="form-grid" onsubmit="BudgetApp.submitChallenge(event)">
        <div class="form-row-2">
          <div class="field">
            <label>Nom du défi</label>
            <input class="input" name="title" type="text" placeholder="Ex: Défi Vacances 400 €" required autofocus />
          </div>
          <div class="field">
            <label>Icône (emoji)</label>
            <input class="input" name="emoji" type="text" value="🌺" maxlength="4" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label>Objectif total (${esc(BudgetStore.getState().profile.currency)})</label>
            <input class="input" name="targetAmount" type="number" min="10" value="300" required />
          </div>
          <div class="field">
            <label>Nombre de cases</label>
            <input class="input" name="count" type="number" min="4" max="100" value="20" required />
          </div>
        </div>
        <div class="field">
          <label>Description</label>
          <input class="input" name="description" type="text" placeholder="Ex: Une petite case cochée chaque semaine !" />
        </div>
        <button class="btn btn-primary" type="submit">Créer la grille du défi</button>
      </form>
    `);
  }

  function submitChallenge(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    BudgetStore.addChallenge({
      title: fd.get('title'),
      emoji: fd.get('emoji'),
      targetAmount: parseFloat(fd.get('targetAmount')),
      count: parseInt(fd.get('count'), 10),
      description: fd.get('description')
    });
    closeModal();
    renderAll();
    showToast('Nouveau défi créé ✨ Tu vas y arriver !');
  }

  function openAddGoalModal() {
    openModal(`
      <div class="modal-header">
        <div class="modal-title">🎯 Nouvel objectif d’épargne</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>
      <form class="form-grid" onsubmit="BudgetApp.submitGoal(event)">
        <div class="form-row-2">
          <div class="field">
            <label>Nom du projet</label>
            <input class="input" name="name" type="text" placeholder="Ex: Voyage en Italie" required autofocus />
          </div>
          <div class="field">
            <label>Emoji</label>
            <input class="input" name="emoji" type="text" value="✈️" maxlength="4" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label>Montant cible (${esc(BudgetStore.getState().profile.currency)})</label>
            <input class="input" name="target" type="number" min="1" step="0.01" required />
          </div>
          <div class="field">
            <label>Déjà épargné</label>
            <input class="input" name="current" type="number" min="0" step="0.01" value="0" />
          </div>
        </div>
        <div class="field">
          <label>Échéance (facultatif)</label>
          <input class="input" name="deadline" type="text" placeholder="Ex: Été 2027" />
        </div>
        <button class="btn btn-primary" type="submit">Créer l’objectif</button>
      </form>
    `);
  }

  function submitGoal(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    BudgetStore.addGoal({
      name: fd.get('name'),
      emoji: fd.get('emoji'),
      target: parseFloat(fd.get('target')) || 100,
      current: parseFloat(fd.get('current')) || 0,
      color: BudgetStore.ENVELOPE_COLORS[Math.floor(Math.random() * BudgetStore.ENVELOPE_COLORS.length)],
      deadline: fd.get('deadline')
    });
    closeModal();
    renderAll();
    showToast('Beau projet ajouté 🎯');
  }

  function openGoalCustomFund(goalId) {
    openModal(`
      <div class="modal-header">
        <div class="modal-title">🌸 Ajouter à l’objectif</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>
      <form class="form-grid" onsubmit="BudgetApp.submitGoalCustomFund(event, '${goalId}')">
        <div class="field">
          <label>Montant à ajouter (ou négatif pour retirer)</label>
          <input class="input" name="delta" type="number" step="0.01" placeholder="Ex: 50" required autofocus />
        </div>
        <button class="btn btn-primary" type="submit">Mettre à jour</button>
      </form>
    `);
  }

  function submitGoalCustomFund(e, goalId) {
    e.preventDefault();
    const delta = parseFloat(new FormData(e.target).get('delta'));
    if (!delta) return;
    BudgetStore.contributeGoal(goalId, delta);
    closeModal();
    renderAll();
    if (delta > 0) playGentleChime();
    showToast(delta > 0 ? `Bravo ! +${fmt(delta)} ajoutés à ton projet 🌸` : 'Objectif mis à jour');
  }

  function openRolloverModal() {
    const nextKey = BudgetStore.shiftMonthKey(BudgetStore.getState().activeMonth, 1);
    openModal(`
      <div class="modal-header">
        <div class="modal-title">📅 Préparer ${BudgetStore.formatMonthLabel(nextKey)}</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>
      <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:14px">
        Tes revenus, charges fixes et enveloppes seront copiés automatiquement pour le mois suivant. Les enveloppes d’épargne conservent toujours leur solde accumulé !
      </p>
      <div style="display:flex;flex-direction:column;gap:10px">
        <button class="btn btn-primary" onclick="BudgetApp.doRollover(false)">Préparer le mois suivant (remettre le quotidien à zéro)</button>
        <button class="btn btn-glass" onclick="BudgetApp.doRollover(true)">Préparer en reportant aussi les restes du quotidien</button>
      </div>
    `);
  }

  function doRollover(carryVar) {
    const nextKey = BudgetStore.rolloverToNextMonth(carryVar);
    closeModal();
    renderAll();
    playGentleChime();
    showToast(`Mois ${BudgetStore.formatMonthLabel(nextKey)} prêt ✨`);
  }

  function openThemePickerModal() {
    const st = BudgetStore.getState();
    const themes = BudgetThemes.getAll();
    openModal(`
      <div class="modal-header">
        <div class="modal-title">🎨 Choisir un thème Liquid Glass</div>
        <button class="modal-close" onclick="BudgetApp.closeModal()">✕</button>
      </div>
      <div class="themes-grid">
        ${themes.map((t) => `
          <button class="theme-tile ${st.profile.theme === t.id ? 'active' : ''}" onclick="BudgetApp.selectTheme('${t.id}', true)">
            <div class="theme-swatches">
              ${t.swatch.map((c) => `<span class="theme-swatch-dot" style="background:${c}"></span>`).join('')}
            </div>
            <div class="theme-tile-name">${esc(t.name)}</div>
            <div class="theme-tile-tag">${esc(t.tag)} • ${t.mode === 'dark' ? 'Sombre' : 'Clair'}</div>
          </button>
        `).join('')}
      </div>
    `);
  }

  /* ---- ACTIONS ---- */

  function nextTip() {
    BudgetStore.nextTip();
    renderAll();
    showToast('Nouveau conseil affiché 💡');
  }

  function toggleNoSpendToday(btnEl) {
    const added = BudgetStore.toggleNoSpendToday();
    if (added) {
      burstConfetti(btnEl);
      playGentleChime();
    }
    renderAll();
    showToast(added ? 'Bravo ! Journée 0 € validée et enregistrée 🌟' : 'Journée 0 € retirée');
  }

  function dismissNotif(id) {
    BudgetStore.dismissNotification(id);
    updateNotifBadge();
    openNotificationsModal();
  }

  function restoreNotifs() {
    BudgetStore.clearDismissedNotifications();
    updateNotifBadge();
    openNotificationsModal();
  }

  function toggleNotifPref(key) {
    const cur = BudgetStore.getState().notifications[key];
    BudgetStore.updateNotificationPrefs({ [key]: !cur });
    updateNotifBadge();
    openNotificationsModal();
    showToast('Préférence enregistrée ✓');
  }

  function setNotifTime(val) {
    BudgetStore.updateNotificationPrefs({ dailyTime: val || '19:00' });
    showToast(`Rappel quotidien réglé à ${val} 🔔`);
  }

  function submitCustomReminder(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    BudgetStore.addCustomReminder({
      title: fd.get('title'),
      frequency: fd.get('frequency'),
      time: fd.get('time')
    });
    updateNotifBadge();
    openNotificationsModal();
    showToast('Rappel enregistré 🔔');
  }

  function toggleCustomReminder(id) {
    BudgetStore.toggleCustomReminder(id);
    updateNotifBadge();
    openNotificationsModal();
  }

  function deleteCustomReminder(id) {
    BudgetStore.deleteCustomReminder(id);
    updateNotifBadge();
    openNotificationsModal();
  }

  function selectTheme(id, fromModal = false) {
    const th = BudgetThemes.apply(id);
    BudgetStore.updateProfile({ theme: id });
    renderAll();
    if (fromModal) openThemePickerModal();
    showToast(`Thème « ${th.name} » activé et enregistré ✨`);
  }

  function saveProfileField(key, val) {
    BudgetStore.updateProfile({ [key]: val });
    renderAll();
    showToast('Préférence enregistrée ✓');
  }

  function toggleComfortFont() {
    const cur = BudgetStore.getState().profile.comfortFont;
    BudgetStore.updateProfile({ comfortFont: !cur });
    renderAll();
    showToast(!cur ? 'Mode grands textes activé 🔍' : 'Taille de texte normale');
  }

  function toggleIncome(id) { BudgetStore.toggleIncome(id); renderAll(); }
  function deleteIncome(id) { BudgetStore.deleteIncome(id); renderAll(); showToast('Revenu supprimé'); }
  function toggleFixed(id) {
    const paid = BudgetStore.toggleFixedBill(id);
    renderAll();
    if (paid) showToast('Une charge de moins, l’esprit plus léger 💛');
  }
  function deleteFixed(id) { BudgetStore.deleteFixedBill(id); renderAll(); showToast('Charge fixe supprimée'); }

  function deleteTx(id) {
    BudgetStore.deleteTransaction(id);
    renderAll();
    showToast('Opération supprimée');
  }

  function deleteTxFromDetail(txId, envId) {
    BudgetStore.deleteTransaction(txId);
    renderAll();
    openEnvelopeDetail(envId);
  }

  function confirmDeleteEnvelope(envId) {
    if (!confirm('Supprimer cette enveloppe et son historique du mois ?')) return;
    BudgetStore.deleteEnvelope(envId);
    closeModal();
    renderAll();
    showToast('Enveloppe supprimée');
  }

  function toggleChallengeCell(chId, idx, btnEl) {
    const nowDone = BudgetStore.toggleChallengeCell(chId, idx);
    if (nowDone) {
      burstConfetti(btnEl);
      playGentleChime();
    }
    renderAll();
    if (nowDone) showToast(BudgetStore.pickPositiveToast('Magnifique ! Une case de plus pour tes projets ✨'));
  }

  function resetChallenge(chId) {
    if (!confirm('Remettre toutes les cases de ce défi à zéro ?')) return;
    BudgetStore.resetChallenge(chId);
    renderAll();
    showToast('Défi remis à zéro');
  }

  function deleteChallenge(chId) {
    if (!confirm('Supprimer ce défi d’épargne ?')) return;
    BudgetStore.deleteChallenge(chId);
    renderAll();
    showToast('Défi supprimé');
  }

  function addGoalFunds(goalId, amount, btnEl) {
    BudgetStore.contributeGoal(goalId, amount);
    burstConfetti(btnEl);
    playGentleChime();
    renderAll();
    showToast(`Bravo ! +${fmt(amount)} épargnés pour ton projet 🌸`);
  }

  function deleteGoal(goalId) {
    if (!confirm('Supprimer cet objectif ?')) return;
    BudgetStore.deleteGoal(goalId);
    renderAll();
    showToast('Objectif supprimé');
  }

  function confirmCleanStart() {
    if (!confirm('Vider les données d’exemple pour démarrer ton vrai budget ? (Tes catégories d’enveloppes resteront prêtes à 0 €)')) return;
    BudgetStore.startCleanRealBudget();
    renderAll();
    showToast('C’est parti pour ton vrai budget ✨ Tout s’enregistre automatiquement !');
  }

  function confirmRestoreDemo() {
    if (!confirm('Recharger l’exemple de démonstration ? (Cela remplacera les données actuelles)')) return;
    BudgetStore.restoreDemoData();
    renderAll();
    showToast('Exemple rechargé ✓');
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadBackup() {
    const date = BudgetStore.todayISO();
    downloadFile(BudgetStore.exportJSON(), `mon-classeur-sauvegarde-${date}.json`, 'application/json');
    showToast('Copie de sauvegarde téléchargée 💾');
  }

  function downloadCSV() {
    const mk = BudgetStore.getState().activeMonth;
    downloadFile('\uFEFF' + BudgetStore.exportMonthCSV(mk), `mon-classeur-${mk}.csv`, 'text/csv;charset=utf-8');
    showToast('Tableau CSV téléchargé 📊');
  }

  /* ---- INIT ---- */

  function init() {
    const st = BudgetStore.getState();
    BudgetThemes.apply(st.profile.theme || 'champagne');
    BudgetStore.onSave((iso) => updateSaveIndicators(iso));

    // Silent IndexedDB recovery if localStorage was ever wiped
    BudgetStore.restoreFromIDBIfNeeded(() => {
      const recovered = BudgetStore.getState();
      BudgetThemes.apply(recovered.profile.theme || 'champagne');
      renderAll();
    });

    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('btnPrevMonth').addEventListener('click', () => {
      const prev = BudgetStore.shiftMonthKey(BudgetStore.getState().activeMonth, -1);
      BudgetStore.setActiveMonth(prev);
      renderAll();
    });
    document.getElementById('btnNextMonth').addEventListener('click', () => {
      const next = BudgetStore.shiftMonthKey(BudgetStore.getState().activeMonth, 1);
      BudgetStore.setActiveMonth(next);
      renderAll();
    });

    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          BudgetStore.importJSON(reader.result);
          BudgetThemes.apply(BudgetStore.getState().profile.theme || 'champagne');
          renderAll();
          showToast('Sauvegarde restaurée avec succès ✓');
        } catch (err) {
          showToast('Fichier invalide — restauration impossible');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    // Periodic check for daily reminder notification
    setInterval(checkScheduledNotification, 60000);
    setTimeout(checkScheduledNotification, 4000);

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    switchTab,
    setEnvelopeFilter,
    setHistorySearch,
    setHistoryEnv,
    nextTip,
    toggleNoSpendToday,
    openNotificationsModal,
    openTipsModal,
    requestBrowserNotifications,
    testNotification,
    dismissNotif,
    restoreNotifs,
    toggleNotifPref,
    setNotifTime,
    submitCustomReminder,
    toggleCustomReminder,
    deleteCustomReminder,
    openEnvelopeDetail,
    openQuickTxModal,
    submitQuickTx,
    openTransferModal,
    submitTransfer,
    openATMModal,
    openEnvelopeFormModal,
    pickEmoji,
    pickColor,
    submitEnvelopeForm,
    openAddIncomeModal,
    submitIncome,
    openAddFixedModal,
    submitFixed,
    openAddChallengeModal,
    submitChallenge,
    openAddGoalModal,
    submitGoal,
    openGoalCustomFund,
    submitGoalCustomFund,
    openRolloverModal,
    doRollover,
    openThemePickerModal,
    closeModal,
    selectTheme,
    saveProfileField,
    toggleComfortFont,
    toggleIncome,
    deleteIncome,
    toggleFixed,
    deleteFixed,
    deleteTx,
    deleteTxFromDetail,
    confirmDeleteEnvelope,
    toggleChallengeCell,
    resetChallenge,
    deleteChallenge,
    addGoalFunds,
    deleteGoal,
    confirmCleanStart,
    confirmRestoreDemo,
    downloadBackup,
    downloadCSV
  };
})();
