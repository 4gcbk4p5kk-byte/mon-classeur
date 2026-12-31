/* ==========================================================================
   MON CLASSEUR — MOTEUR MULTI-COMPTES, BUDGET, ENVELOPPES & DOUBLE SAUVEGARDE
   ========================================================================== */

window.BudgetStore = (() => {
  const ACCOUNTS_KEY = 'mon_classeur_accounts_v2';
  const LEGACY_KEY = 'mon_classeur_budget_v1';
  const IDB_NAME = 'MonClasseurBudgetDB';
  const IDB_STORE = 'backup';

  const ENVELOPE_COLORS = [
    '#4E9A74', // Sauge Émeraude
    '#D46A8E', // Rose Pivoine
    '#E07A5F', // Corail Pêche
    '#5288C8', // Bleu Azur Doux
    '#8E72CC', // Lavande Royale
    '#D99B38', // Miel Doré
    '#3BA09E', // Menthe Lagon
    '#CF5C70', // Framboise Douce
    '#79A353', // Olive Printemps
    '#A86495'  // Prune Velours
  ];

  const ENVELOPE_EMOJIS = [
    '🛒', '⛽', '🍽️', '🛍️', '💊', '💇‍♀️', '🎁', '✈️',
    '🎄', '🏠', '🛡️', '👶', '🐾', '☕', '🎬', '💐',
    '🚗', '📚', '🎉', '💶'
  ];

  const AVATAR_EMOJIS = ['🌸', '👑', '🌷', '🦋', '✨', '💛', '🌺', '🌿', '🧸', '🎀', '☀️', '💎'];

  const SAVING_TIPS = [
    { id: 't1', cat: 'Courses', emoji: '🛒', title: 'La liste + le ventre plein', text: 'Fais toujours tes courses après avoir mangé avec une liste précise : on évite jusqu’à 25 % d’achats impulsifs !' },
    { id: 't2', cat: 'Courses', emoji: '🥗', title: 'Menu de la semaine', text: 'Planifier 5 repas avant d’aller au supermarché réduit le gaspillage et fait économiser 30 à 50 € par mois.' },
    { id: 't3', cat: 'Courses', emoji: '🏷️', title: 'Regarde le prix au kilo', text: 'Compare toujours le petit prix au kilo/litre sur l’étiquette : les formats « promo » ne sont pas toujours les moins chers.' },
    { id: 't4', cat: 'Enveloppes', emoji: '💶', title: 'Le secret du billet de 5 €', text: 'Chaque fois qu’on te rend un billet de 5 €, ne le dépense pas : glisse-le dans ton Défi 5 € ! À la fin de l’année, c’est une belle surprise.' },
    { id: 't5', cat: 'Enveloppes', emoji: '✨', title: 'Transfère tes restes le dimanche', text: 'S’il te reste 10 € ou 15 € dans l’enveloppe Courses en fin de semaine, transfère-les directement vers Vacances ou Épargne.' },
    { id: 't6', cat: 'Enveloppes', emoji: '👛', title: 'Prends seulement l’enveloppe du jour', text: 'Quand tu sors faire un achat précis, n’emporte que l’enveloppe correspondante : impossible de dépasser !' },
    { id: 't7', cat: 'Shopping', emoji: '⏳', title: 'La règle des 48 heures', text: 'Envie d’un achat non prévu de plus de 30 € ? Attends 48 heures. Si tu y penses encore, fonce ; sinon, tu viens d’économiser !' },
    { id: 't8', cat: 'Épargne', emoji: '🌱', title: 'Paie-toi en premier', text: 'Dès que ton revenu arrive, mets tout de suite ta part d’épargne de côté, même 20 € : c’est la régularité qui compte, pas la taille.' },
    { id: 't9', cat: 'Épargne', emoji: '🌟', title: 'La journée 0 € dépensé', text: 'Choisis 2 jours par semaine sans aucune dépense (cuisine avec les placards, balade, lecture) et coche ton compteur « Journée 0 € » !' },
    { id: 't10', cat: 'Factures', emoji: '📱', title: 'Chasse aux petits abonnements', text: 'Une fois par trimestre, vérifie tes prélèvements fixes : annuler un abonnement oublié de 12 €/mois = 144 € économisés par an !' },
    { id: 't11', cat: 'Factures', emoji: '⚡', title: 'Heures creuses & couvercles', text: 'Mettre un couvercle sur la casserole divise par 3 l’énergie utilisée, et lancer le lave-linge à 30 °C protège le linge et la facture.' },
    { id: 't12', cat: 'Maison', emoji: '☕', title: 'Le café plaisir à la maison', text: 'Un café emporté à 3,50 € 4 fois par semaine coûte plus de 700 € par an. Garde les sorties café pour les vrais moments avec les amis !' },
    { id: 't13', cat: 'Épargne', emoji: '🎄', title: 'Anticipe Noël dès janvier', text: 'Mettre seulement 25 € par mois dans l’enveloppe Cadeaux & Noël te donne 300 € sans aucun stress en décembre.' },
    { id: 't14', cat: 'Courses', emoji: '🧺', title: 'L’inventaire du frigo', text: 'Une fois par semaine, fais un « repas vide-frigo » créatif (quiche, soupe, poêlée) : zéro gaspillage et une économie immédiate.' },
    { id: 't15', cat: 'Enveloppes', emoji: '🛡️', title: 'L’enveloppe Imprévus te protège', text: 'Même avec 30 € par mois, l’enveloppe Précaution t’évite de piocher dans ton épargne quand une petite panne arrive.' },
    { id: 't16', cat: 'Shopping', emoji: '♻️', title: 'Vends ce qui dort dans les placards', text: 'Un tri de saison sur Vinted ou Leboncoin peut remplir ton enveloppe Vacances ou Shopping en un week-end !' }
  ];

  const POSITIVE_TOASTS = [
    'Bravo ! Chaque petit geste compte 🌸',
    'Super gestion, continue comme ça ✨',
    'Enregistré avec soin ! Tu gères comme une cheffe 💛',
    'Un pas de plus vers tes jolis projets 🌷',
    'Parfait ! Ton classeur est bien à jour 💫'
  ];

  function pickPositiveToast(fallback) {
    return fallback || POSITIVE_TOASTS[Math.floor(Math.random() * POSITIVE_TOASTS.length)];
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function currentMonthKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  function shiftMonthKey(monthKey, delta) {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMonthLabel(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }

  function todayISO() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function buildDefaultMonth(monthKey, withDemoTx = false) {
    const envCourses = { id: 'env_courses', name: 'Courses & Alimentation', emoji: '🛒', color: '#4E9A74', type: 'variable', mode: 'cash', budgeted: 450, initialCarry: 0, notes: 'Supermarché, marché, boulangerie' };
    const envEssence = { id: 'env_essence', name: 'Essence & Transport', emoji: '⛽', color: '#5288C8', type: 'variable', mode: 'virtual', budgeted: 140, initialCarry: 0, notes: 'Carburant, péages, parking' };
    const envSorties = { id: 'env_sorties', name: 'Sorties & Resto', emoji: '🍽️', color: '#E07A5F', type: 'variable', mode: 'cash', budgeted: 100, initialCarry: 0, notes: 'Cafés, restaurants, cinéma' };
    const envShopping = { id: 'env_shopping', name: 'Shopping & Maison', emoji: '🛍️', color: '#D46A8E', type: 'variable', mode: 'cash', budgeted: 90, initialCarry: 0, notes: 'Vêtements, déco, petits achats' };
    const envSante = { id: 'env_sante', name: 'Santé & Pharmacie', emoji: '💊', color: '#3BA09E', type: 'variable', mode: 'virtual', budgeted: 60, initialCarry: 0, notes: 'Pharmacie, reste à charge' };
    const envBeaute = { id: 'env_beaute', name: 'Beauté & Coiffeur', emoji: '💇‍♀️', color: '#8E72CC', type: 'variable', mode: 'cash', budgeted: 60, initialCarry: 0, notes: 'Coiffeur, soins, parfumerie' };
    const envDivers = { id: 'env_divers', name: 'Divers & Imprévus', emoji: '🎁', color: '#D99B38', type: 'variable', mode: 'cash', budgeted: 60, initialCarry: 0, notes: 'Petits imprévus du mois' };

    const envVacances = { id: 'env_vacances', name: 'Vacances', emoji: '✈️', color: '#5288C8', type: 'savings', mode: 'cash', budgeted: 120, initialCarry: 260, notes: 'Fonds pour les prochaines vacances' };
    const envCadeaux = { id: 'env_cadeaux', name: 'Cadeaux & Noël', emoji: '🎄', color: '#CF5C70', type: 'savings', mode: 'cash', budgeted: 50, initialCarry: 90, notes: 'Anniversaires & fêtes de fin d’année' };
    const envSecurite = { id: 'env_securite', name: 'Enveloppe Précaution', emoji: '🛡️', color: '#A86495', type: 'savings', mode: 'virtual', budgeted: 150, initialCarry: 650, notes: 'Enveloppe noire — épargne de sécurité' };

    const envelopes = [
      envCourses, envEssence, envSorties, envShopping, envSante, envBeaute, envDivers,
      envVacances, envCadeaux, envSecurite
    ];

    const incomes = withDemoTx ? [
      { id: uid('inc'), name: 'Salaire principal', amount: 2350, received: true, day: 1 },
      { id: uid('inc'), name: 'Allocations / Complément', amount: 220, received: true, day: 5 }
    ] : [];

    const fixedBills = withDemoTx ? [
      { id: uid('fix'), name: 'Loyer / Crédit maison', amount: 850, day: 5, paid: true },
      { id: uid('fix'), name: 'Électricité & Gaz', amount: 135, day: 8, paid: true },
      { id: uid('fix'), name: 'Internet & Mobile', amount: 58, day: 12, paid: true },
      { id: uid('fix'), name: 'Assurance Habitation & Auto', amount: 112, day: 15, paid: false },
      { id: uid('fix'), name: 'Mutuelle santé', amount: 75, day: 18, paid: false },
      { id: uid('fix'), name: 'Eau & Abonnements', amount: 60, day: 22, paid: false }
    ] : [];

    if (!withDemoTx) {
      envelopes.forEach((e) => { e.budgeted = 0; e.initialCarry = 0; });
    }

    const transactions = [];
    const noSpendDays = [];
    if (withDemoTx) {
      const prefix = monthKey;
      transactions.push(
        { id: uid('tx'), date: `${prefix}-03`, envelopeId: 'env_courses', type: 'expense', amount: 118.40, label: 'Courses semaine 1', note: 'Supermarché' },
        { id: uid('tx'), date: `${prefix}-06`, envelopeId: 'env_essence', type: 'expense', amount: 62.00, label: 'Plein essence', note: '' },
        { id: uid('tx'), date: `${prefix}-09`, envelopeId: 'env_courses', type: 'expense', amount: 94.20, label: 'Marché & primeur', note: '' },
        { id: uid('tx'), date: `${prefix}-11`, envelopeId: 'env_sorties', type: 'expense', amount: 34.50, label: 'Déjeuner avec copines', note: '' },
        { id: uid('tx'), date: `${prefix}-14`, envelopeId: 'env_sante', type: 'expense', amount: 21.80, label: 'Pharmacie', note: '' },
        { id: uid('tx'), date: `${prefix}-16`, envelopeId: 'env_shopping', type: 'expense', amount: 39.90, label: 'Pull doux', note: '' },
        { id: uid('tx'), date: `${prefix}-19`, envelopeId: 'env_courses', type: 'expense', amount: 105.60, label: 'Courses semaine 3', note: '' },
        { id: uid('tx'), date: `${prefix}-21`, envelopeId: 'env_beaute', type: 'expense', amount: 42.00, label: 'Coiffeur', note: '' }
      );
      noSpendDays.push(`${prefix}-02`, `${prefix}-04`, `${prefix}-08`, `${prefix}-13`);
    }

    return { incomes, fixedBills, envelopes, transactions, noSpendDays };
  }

  function buildDefaultChallenges(withDemoProgress = true) {
    const cells5 = Array.from({ length: 30 }, (_, i) => ({
      amount: 5,
      done: withDemoProgress && i < 7,
      doneDate: withDemoProgress && i < 7 ? todayISO() : null
    }));

    const amounts500 = [
      5, 10, 15, 20, 10, 25, 15, 20,
      30, 10, 15, 25, 20, 10, 30, 15,
      20, 25, 10, 30, 15, 20, 25, 30,
      15, 10, 20, 15
    ];
    const cells500 = amounts500.map((amt, i) => ({
      amount: amt,
      done: withDemoProgress && i < 5,
      doneDate: withDemoProgress && i < 5 ? todayISO() : null
    }));

    const amountsNoel = [
      10, 10, 15, 10, 15, 15,
      10, 15, 10, 15, 15, 10,
      15, 10, 15, 15, 10, 15,
      10, 15, 15, 10, 10, 10
    ];
    const cellsNoel = amountsNoel.map((amt, i) => ({
      amount: amt,
      done: withDemoProgress && i < 4,
      doneDate: withDemoProgress && i < 4 ? todayISO() : null
    }));

    const cells52 = Array.from({ length: 52 }, (_, i) => ({
      amount: i + 1,
      done: withDemoProgress && i < 4,
      doneDate: withDemoProgress && i < 4 ? todayISO() : null
    }));

    return [
      { id: 'ch_5eur', title: 'Défi des billets de 5 €', emoji: '💶', description: 'Dès que tu reçois un billet de 5 €, glisse-le dans l’enveloppe et touche une case !', cells: cells5 },
      { id: 'ch_500', title: 'Défi 500 € à mon rythme', emoji: '🌸', description: 'Coche le montant de ton choix quand il te reste un peu de monnaie en fin de semaine.', cells: cells500 },
      { id: 'ch_noel', title: 'Défi Noël & Cadeaux (300 €)', emoji: '🎄', description: '24 petites cases pour préparer les fêtes sereinement toute l’année.', cells: cellsNoel },
      { id: 'ch_52w', title: 'Défi 52 Semaines (1 378 €)', emoji: '🗓️', description: 'Une case par semaine, dans l’ordre que tu veux !', cells: cells52 }
    ];
  }

  function buildDefaultGoals() {
    return [
      { id: uid('goal'), name: 'Vacances au soleil', emoji: '☀️', category: 'Vacances', target: 1500, current: 420, color: '#5288C8', deadline: 'Juillet', note: 'Billets, logement & petits plaisirs sur place' },
      { id: uid('goal'), name: 'Fonds de sérénité', emoji: '🛡️', category: 'Sécurité', target: 2000, current: 800, color: '#4E9A74', deadline: 'Permanent', note: 'Matelas de sécurité pour dormir tranquille' },
      { id: uid('goal'), name: 'Déco & Maison', emoji: '🏡', category: 'Maison', target: 600, current: 185, color: '#E07A5F', deadline: 'Automne', note: 'Nouveau tapis, rideaux & coin cocooning' }
    ];
  }

  function defaultNotificationPrefs() {
    return {
      browserEnabled: false,
      soundEnabled: true,
      billAlerts: true,
      envelopeAlerts: true,
      dailyEncouragement: true,
      weeklyReview: true,
      dailyTime: '19:00',
      lastNotifiedDate: null,
      dismissedIds: [],
      customReminders: [
        { id: 'rem_sun', title: 'Faire le point du dimanche sur mes enveloppes', frequency: 'Chaque dimanche', time: '18:30', active: true },
        { id: 'rem_atm', title: 'Retirer mes billets à la banque pour le mois', frequency: 'Le 1er du mois', time: '10:00', active: true }
      ]
    };
  }

  function createBudgetData({ name = 'Maman', email = '', avatar = '🌸', avatarColor = '#D46A8E', theme = 'rose-blush', withDemo = true } = {}) {
    const mk = currentMonthKey();
    const prev1 = shiftMonthKey(mk, -1);
    const prev2 = shiftMonthKey(mk, -2);

    const months = withDemo
      ? {
          [prev2]: buildDefaultMonth(prev2, true),
          [prev1]: buildDefaultMonth(prev1, true),
          [mk]: buildDefaultMonth(mk, true)
        }
      : { [mk]: buildDefaultMonth(mk, false) };

    return {
      version: 2,
      lastSavedAt: new Date().toISOString(),
      profile: {
        name,
        email,
        avatar,
        avatarColor,
        currency: '€',
        theme,
        comfortFont: false,
        isDemo: withDemo,
        tipIndex: 0
      },
      notifications: defaultNotificationPrefs(),
      activeMonth: mk,
      months,
      challenges: buildDefaultChallenges(withDemo),
      goals: withDemo ? buildDefaultGoals() : []
    };
  }

  function migrateBudgetData(parsed) {
    if (!parsed.activeMonth) parsed.activeMonth = currentMonthKey();
    if (!parsed.profile) parsed.profile = { name: 'Maman', currency: '€', theme: 'rose-blush', comfortFont: false };
    if (!parsed.profile.avatar) parsed.profile.avatar = '🌸';
    if (!parsed.profile.avatarColor) parsed.profile.avatarColor = '#D46A8E';
    if (typeof parsed.profile.email !== 'string') parsed.profile.email = '';
    if (!parsed.notifications) parsed.notifications = defaultNotificationPrefs();
    if (!parsed.notifications.customReminders) parsed.notifications.customReminders = defaultNotificationPrefs().customReminders;
    if (!parsed.notifications.dismissedIds) parsed.notifications.dismissedIds = [];
    if (typeof parsed.profile.tipIndex !== 'number') parsed.profile.tipIndex = 0;
    if (!parsed.lastSavedAt) parsed.lastSavedAt = new Date().toISOString();
    Object.values(parsed.months || {}).forEach((m) => {
      if (!Array.isArray(m.noSpendDays)) m.noSpendDays = [];
    });
    return parsed;
  }

  /* ---- MULTI-ACCOUNT VAULT + INDEXEDDB DOUBLE PERSISTENCE ---- */

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('No IDB'));
      const req = indexedDB.open(IDB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function mirrorVaultToIDB(snapshot) {
    openIDB().then((db) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(snapshot, 'vault_v2');
    }).catch(() => {});
  }

  function createInitialVault() {
    // Migrate legacy single-user data if it already existed!
    let firstData = null;
    try {
      const legacyRaw = localStorage.getItem(LEGACY_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (parsed && parsed.months) firstData = migrateBudgetData(parsed);
      }
    } catch (e) {}

    if (!firstData) firstData = createBudgetData({ name: 'Maman', avatar: '🌸', avatarColor: '#D46A8E', theme: 'rose-blush', withDemo: true });

    const accId = 'acc_maman';
    return {
      version: 2,
      activeAccountId: accId,
      accounts: [
        {
          id: accId,
          name: firstData.profile.name || 'Maman',
          email: firstData.profile.email || '',
          avatar: firstData.profile.avatar || '🌸',
          avatarPhoto: '',
          avatarColor: firstData.profile.avatarColor || '#D46A8E',
          pin: '', // 4-digit optional PIN
          createdAt: new Date().toISOString()
        }
      ],
      dataByAccount: {
        [accId]: firstData
      }
    };
  }

  let vault = loadVault();
  const saveListeners = [];

  function onSave(fn) {
    saveListeners.push(fn);
  }

  function loadVault() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      if (!raw) {
        const init = createInitialVault();
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(init));
        mirrorVaultToIDB(init);
        return init;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.accounts) || !parsed.accounts.length) {
        return createInitialVault();
      }
      if (!parsed.activeAccountId || !parsed.dataByAccount?.[parsed.activeAccountId]) {
        parsed.activeAccountId = parsed.accounts[0].id;
      }
      Object.keys(parsed.dataByAccount).forEach((id) => {
        parsed.dataByAccount[id] = migrateBudgetData(parsed.dataByAccount[id]);
      });
      return parsed;
    } catch (e) {
      return createInitialVault();
    }
  }

  function saveVault() {
    const activeData = getState();
    activeData.lastSavedAt = new Date().toISOString();
    // Sync account metadata with profile
    const acc = getActiveAccount();
    if (acc) {
      acc.name = activeData.profile.name || acc.name;
      acc.email = activeData.profile.email ?? acc.email;
      acc.avatar = activeData.profile.avatar || acc.avatar;
      acc.avatarColor = activeData.profile.avatarColor || acc.avatarColor;
    }
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(vault));
    } catch (e) {
      console.warn('Erreur sauvegarde localStorage', e);
    }
    mirrorVaultToIDB(vault);
    saveListeners.forEach((fn) => {
      try { fn(activeData.lastSavedAt); } catch (e) {}
    });
  }

  function restoreFromIDBIfNeeded(callback) {
    try {
      if (localStorage.getItem(ACCOUNTS_KEY)) return;
    } catch (e) {}
    openIDB().then((db) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('vault_v2');
      req.onsuccess = () => {
        if (req.result && req.result.accounts?.length) {
          vault = req.result;
          try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(vault)); } catch (e) {}
          if (callback) callback();
        }
      };
    }).catch(() => {});
  }

  /* ---- ACCOUNT MANAGEMENT API ---- */

  function getAccounts() {
    return vault.accounts;
  }

  function getActiveAccount() {
    return vault.accounts.find((a) => a.id === vault.activeAccountId) || vault.accounts[0];
  }

  function getState() {
    const id = vault.activeAccountId;
    if (!vault.dataByAccount[id]) {
      vault.dataByAccount[id] = createBudgetData();
    }
    return vault.dataByAccount[id];
  }

  function createAccount({ name, email = '', avatar = '🌸', avatarColor = '#D46A8E', pin = '', theme = 'rose-blush', withDemo = false }) {
    const id = uid('acc');
    const cleanName = (name || 'Mon Compte').trim();
    const cleanPin = String(pin || '').replace(/\D/g, '').slice(0, 4);
    const acc = {
      id,
      name: cleanName,
      email: (email || '').trim(),
      avatar: avatar || '🌸',
      avatarPhoto: '',
      avatarColor: avatarColor || '#D46A8E',
      pin: cleanPin.length === 4 ? cleanPin : '',
      createdAt: new Date().toISOString()
    };
    vault.accounts.push(acc);
    vault.dataByAccount[id] = createBudgetData({
      name: cleanName,
      email: acc.email,
      avatar: acc.avatar,
      avatarColor: acc.avatarColor,
      theme,
      withDemo
    });
    vault.activeAccountId = id;
    saveVault();
    return acc;
  }

  function switchAccount(accountId) {
    if (!vault.accounts.some((a) => a.id === accountId)) return false;
    vault.activeAccountId = accountId;
    saveVault();
    return true;
  }

  function updateActiveAccount({ name, email, avatar, avatarColor, avatarPhoto, pin }) {
    const acc = getActiveAccount();
    const st = getState();
    if (!acc) return;
    if (typeof name === 'string' && name.trim()) {
      acc.name = name.trim();
      st.profile.name = name.trim();
    }
    if (typeof email === 'string') {
      acc.email = email.trim();
      st.profile.email = email.trim();
    }
    if (typeof avatar === 'string' && avatar) {
      acc.avatar = avatar;
      st.profile.avatar = avatar;
    }
    if (typeof avatarColor === 'string' && avatarColor) {
      acc.avatarColor = avatarColor;
      st.profile.avatarColor = avatarColor;
    }
    if (typeof avatarPhoto === 'string') {
      acc.avatarPhoto = avatarPhoto;
    }
    if (typeof pin === 'string') {
      const cleanPin = pin.replace(/\D/g, '').slice(0, 4);
      acc.pin = cleanPin.length === 4 ? cleanPin : '';
    }
    saveVault();
  }

  function verifyAccountPin(accountId, enteredPin) {
    const acc = vault.accounts.find((a) => a.id === accountId);
    if (!acc || !acc.pin) return true;
    return acc.pin === String(enteredPin || '');
  }

  function deleteAccount(accountId) {
    if (vault.accounts.length <= 1) return false;
    vault.accounts = vault.accounts.filter((a) => a.id !== accountId);
    delete vault.dataByAccount[accountId];
    if (vault.activeAccountId === accountId) {
      vault.activeAccountId = vault.accounts[0].id;
    }
    saveVault();
    return true;
  }

  /* ---- MONTH & BUDGET HELPERS ---- */

  function ensureMonth(monthKey) {
    const state = getState();
    if (!state.months[monthKey]) {
      const existingKeys = Object.keys(state.months).sort();
      const prevKey = existingKeys.filter((k) => k < monthKey).pop() || existingKeys[existingKeys.length - 1];
      if (prevKey) {
        const src = state.months[prevKey];
        state.months[monthKey] = {
          incomes: src.incomes.map((i) => ({ ...i, id: uid('inc'), received: false })),
          fixedBills: src.fixedBills.map((f) => ({ ...f, id: uid('fix'), paid: false })),
          envelopes: src.envelopes.map((env) => {
            const st = getEnvelopeStats(prevKey, env.id);
            const carry = env.type === 'savings' ? Math.max(0, round2(st.remaining)) : 0;
            return { ...env, initialCarry: carry };
          }),
          transactions: [],
          noSpendDays: []
        };
      } else {
        state.months[monthKey] = buildDefaultMonth(monthKey, false);
      }
      saveVault();
    }
    if (!Array.isArray(state.months[monthKey].noSpendDays)) {
      state.months[monthKey].noSpendDays = [];
    }
    return state.months[monthKey];
  }

  function getMonth(monthKey = getState().activeMonth) {
    return ensureMonth(monthKey);
  }

  function setActiveMonth(monthKey) {
    const state = getState();
    state.activeMonth = monthKey;
    ensureMonth(monthKey);
    saveVault();
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function formatMoney(amount, showSign = false) {
    const val = Number(amount) || 0;
    const absStr = Math.abs(val).toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    const cur = getState().profile.currency || '€';
    if (val < 0) return `-${absStr} ${cur}`;
    if (showSign && val > 0) return `+${absStr} ${cur}`;
    return `${absStr} ${cur}`;
  }

  /* ---- ENVELOPE & BUDGET CALCULATIONS ---- */

  function getEnvelopeStats(monthKey, envelopeId) {
    const m = getMonth(monthKey);
    const env = m.envelopes.find((e) => e.id === envelopeId);
    if (!env) {
      return { budgeted: 0, initialCarry: 0, deposits: 0, expenses: 0, transfersIn: 0, transfersOut: 0, totalAvailable: 0, spent: 0, remaining: 0, percentUsed: 0, status: 'ok', txCount: 0 };
    }
    const txs = m.transactions.filter((t) => t.envelopeId === envelopeId);
    let deposits = 0, expenses = 0, transfersIn = 0, transfersOut = 0;

    txs.forEach((t) => {
      const a = Number(t.amount) || 0;
      if (t.type === 'deposit') deposits += a;
      else if (t.type === 'expense') expenses += a;
      else if (t.type === 'transfer_in') transfersIn += a;
      else if (t.type === 'transfer_out') transfersOut += a;
    });

    const budgeted = Number(env.budgeted) || 0;
    const initialCarry = Number(env.initialCarry) || 0;
    const totalAvailable = round2(budgeted + initialCarry + deposits + transfersIn);
    const spent = round2(expenses + transfersOut);
    const remaining = round2(totalAvailable - spent);
    const percentUsed = totalAvailable > 0 ? Math.min(100, Math.round((spent / totalAvailable) * 100)) : (spent > 0 ? 100 : 0);

    let status = 'ok';
    if (remaining < 0 || percentUsed >= 100) status = 'danger';
    else if (percentUsed >= 80) status = 'warn';

    return {
      budgeted, initialCarry, deposits: round2(deposits), expenses: round2(expenses),
      transfersIn: round2(transfersIn), transfersOut: round2(transfersOut),
      totalAvailable, spent, remaining, percentUsed, status, txCount: txs.length
    };
  }

  function getMonthSummary(monthKey = getState().activeMonth) {
    const state = getState();
    const m = getMonth(monthKey);
    const totalIncome = round2(m.incomes.reduce((s, i) => s + (Number(i.amount) || 0), 0));
    const receivedIncome = round2(m.incomes.filter((i) => i.received).reduce((s, i) => s + (Number(i.amount) || 0), 0));
    const totalFixed = round2(m.fixedBills.reduce((s, f) => s + (Number(f.amount) || 0), 0));
    const paidFixed = round2(m.fixedBills.filter((f) => f.paid).reduce((s, f) => s + (Number(f.amount) || 0), 0));
    const remainingFixed = round2(totalFixed - paidFixed);
    const resteAVivre = round2(totalIncome - totalFixed);

    let totalBudgetedVariable = 0, totalBudgetedSavings = 0;
    let totalVariableRemaining = 0, totalSavingsRemaining = 0;
    let totalSpentVariable = 0, totalSpentAll = 0, overspentCount = 0;

    m.envelopes.forEach((env) => {
      const st = getEnvelopeStats(monthKey, env.id);
      if (env.type === 'savings') {
        totalBudgetedSavings += st.budgeted;
        totalSavingsRemaining += st.remaining;
      } else {
        totalBudgetedVariable += st.budgeted;
        totalVariableRemaining += st.remaining;
        totalSpentVariable += st.expenses;
        if (st.remaining < 0) overspentCount++;
      }
      totalSpentAll += st.expenses;
    });

    const totalBudgetedEnvelopes = round2(totalBudgetedVariable + totalBudgetedSavings);
    const unallocated = round2(resteAVivre - totalBudgetedEnvelopes);

    const challengesSaved = round2(
      state.challenges.reduce((sum, ch) => sum + ch.cells.filter((c) => c.done).reduce((s, c) => s + c.amount, 0), 0)
    );

    const noSpendCount = (m.noSpendDays || []).length;

    return {
      totalIncome, receivedIncome, totalFixed, paidFixed, remainingFixed, resteAVivre,
      totalBudgetedVariable: round2(totalBudgetedVariable),
      totalBudgetedSavings: round2(totalBudgetedSavings),
      totalBudgetedEnvelopes, unallocated,
      totalVariableRemaining: round2(totalVariableRemaining),
      totalSavingsRemaining: round2(totalSavingsRemaining),
      totalSpentVariable: round2(totalSpentVariable),
      totalSpentAll: round2(totalSpentAll),
      challengesSaved, overspentCount, noSpendCount
    };
  }

  /* ---- ENCOURAGEMENT & DAILY SAVING TIPS ---- */

  function getEncouragement() {
    const state = getState();
    const name = state.profile.name || 'Maman';
    const sum = getMonthSummary();
    const savedTotal = round2(sum.totalSavingsRemaining + sum.challengesSaved);

    if (sum.overspentCount > 0) {
      return {
        badge: '💛 Tout en douceur',
        title: `Pas de panique ${name}, on ajuste ensemble !`,
        message: `Une enveloppe a un petit dépassement, mais tu gardes la main. Un petit transfert depuis « Divers » ou quelques journées 0 € et tout rentre dans l’ordre.`
      };
    }
    if (savedTotal >= 500) {
      return {
        badge: '🌟 Bravo championne',
        title: `Tu es incroyable ${name} !`,
        message: `Déjà ${formatMoney(savedTotal)} mis de côté entre tes enveloppes d’épargne et tes défis ! Chaque petit effort construit ta sérénité.`
      };
    }
    if (sum.noSpendCount >= 3) {
      return {
        badge: '🌸 Super rythme',
        title: `${sum.noSpendCount} journées sans dépense ce mois-ci !`,
        message: `Bravo ${name} ! Prendre soin de son budget avec douceur, c’est s’offrir plus de liberté pour les moments qui comptent vraiment.`
      };
    }
    return {
      badge: '✨ Mot doux du jour',
      title: `Tu gères ton budget à merveille, ${name} !`,
      message: `Même les petits pas mènent loin : continue de remplir tes enveloppes avec plaisir et fierté. Tu maîtrises parfaitement ton mois !`
    };
  }

  function getDailyTip() {
    const idx = (getState().profile.tipIndex || 0) % SAVING_TIPS.length;
    return SAVING_TIPS[idx];
  }

  function nextTip() {
    const state = getState();
    state.profile.tipIndex = ((state.profile.tipIndex || 0) + 1) % SAVING_TIPS.length;
    saveVault();
    return getDailyTip();
  }

  function toggleNoSpendToday() {
    const m = getMonth();
    const today = todayISO();
    const idx = m.noSpendDays.indexOf(today);
    let added = false;
    if (idx === -1) { m.noSpendDays.push(today); added = true; }
    else { m.noSpendDays.splice(idx, 1); }
    saveVault();
    return added;
  }

  /* ---- NOTIFICATIONS ---- */

  function getActiveNotifications() {
    const state = getState();
    const m = getMonth();
    const prefs = state.notifications;
    const items = [];
    const todayDay = new Date().getDate();

    if (prefs.billAlerts) {
      m.fixedBills.filter((f) => !f.paid).forEach((f) => {
        const diff = (f.day || 1) - todayDay;
        if (diff <= 5) {
          const when = diff < 0 ? `prévue le ${f.day}` : diff === 0 ? 'aujourd’hui' : `dans ${diff} jour${diff > 1 ? 's' : ''} (le ${f.day})`;
          items.push({
            id: `bill_${f.id}`, kind: 'bill', tone: diff <= 1 ? 'warn' : 'info', emoji: '🏠',
            title: `Facture à venir : ${f.name}`,
            body: `${formatMoney(f.amount)} — ${when}. Pense à la cocher une fois prélevée !`,
            actionTab: 'planner'
          });
        }
      });
    }

    if (prefs.envelopeAlerts) {
      m.envelopes.filter((e) => e.type === 'variable').forEach((env) => {
        const es = getEnvelopeStats(state.activeMonth, env.id);
        if (es.remaining < 0) {
          items.push({
            id: `env_over_${env.id}`, kind: 'envelope', tone: 'danger', emoji: env.emoji,
            title: `Enveloppe « ${env.name} » dépassée`,
            body: `Dépassement de ${formatMoney(Math.abs(es.remaining))}. Tu peux transférer un peu depuis une autre enveloppe.`,
            actionTab: 'envelopes'
          });
        } else if (es.percentUsed >= 80) {
          items.push({
            id: `env_warn_${env.id}`, kind: 'envelope', tone: 'warn', emoji: env.emoji,
            title: `Attention douce sur « ${env.name} »`,
            body: `Déjà ${es.percentUsed}% utilisés — il reste ${formatMoney(es.remaining)} pour finir le mois.`,
            actionTab: 'envelopes'
          });
        }
      });
    }

    if (prefs.dailyEncouragement) {
      const tip = getDailyTip();
      items.push({
        id: `tip_${todayISO()}`, kind: 'tip', tone: 'ok', emoji: tip.emoji,
        title: `Conseil du jour : ${tip.title}`,
        body: tip.text,
        actionTab: 'dashboard'
      });
    }

    (prefs.customReminders || []).filter((r) => r.active).forEach((r) => {
      items.push({
        id: `rem_${r.id}`, kind: 'reminder', tone: 'info', emoji: '🔔',
        title: r.title,
        body: `${r.frequency} à ${r.time}`,
        actionTab: 'envelopes'
      });
    });

    const dismissed = new Set(prefs.dismissedIds || []);
    return items.filter((it) => !dismissed.has(it.id));
  }

  function dismissNotification(id) {
    const prefs = getState().notifications;
    if (!prefs.dismissedIds.includes(id)) { prefs.dismissedIds.push(id); saveVault(); }
  }

  function clearDismissedNotifications() {
    getState().notifications.dismissedIds = [];
    saveVault();
  }

  function updateNotificationPrefs(patch) {
    const state = getState();
    state.notifications = { ...state.notifications, ...patch };
    saveVault();
  }

  function addCustomReminder({ title, frequency, time }) {
    getState().notifications.customReminders.push({
      id: uid('rem'),
      title: title.trim(),
      frequency: frequency || 'Chaque semaine',
      time: time || '19:00',
      active: true
    });
    saveVault();
  }

  function toggleCustomReminder(id) {
    const r = getState().notifications.customReminders.find((x) => x.id === id);
    if (r) { r.active = !r.active; saveVault(); }
  }

  function deleteCustomReminder(id) {
    const prefs = getState().notifications;
    prefs.customReminders = prefs.customReminders.filter((x) => x.id !== id);
    saveVault();
  }

  /* ---- ATM CASH-STUFFING CALCULATOR ---- */

  function decomposeBills(amount) {
    let rem = Math.max(0, Math.floor(Number(amount) || 0));
    const b50 = Math.floor(rem / 50); rem %= 50;
    const b20 = Math.floor(rem / 20); rem %= 20;
    const b10 = Math.floor(rem / 10); rem %= 10;
    const b5 = Math.floor(rem / 5); rem %= 5;
    const coins = round2((Number(amount) || 0) - (b50 * 50 + b20 * 20 + b10 * 10 + b5 * 5));
    return { b50, b20, b10, b5, coins };
  }

  function getATMBreakdown(monthKey = getState().activeMonth) {
    const m = getMonth(monthKey);
    const cashEnvelopes = m.envelopes.filter((e) => e.mode === 'cash' && (Number(e.budgeted) || 0) > 0);
    const totals = { b50: 0, b20: 0, b10: 0, b5: 0, coins: 0, totalAmount: 0 };

    const perEnvelope = cashEnvelopes.map((env) => {
      const amt = Number(env.budgeted) || 0;
      const d = decomposeBills(amt);
      totals.b50 += d.b50; totals.b20 += d.b20; totals.b10 += d.b10; totals.b5 += d.b5;
      totals.coins = round2(totals.coins + d.coins);
      totals.totalAmount = round2(totals.totalAmount + amt);
      return { envelope: env, amount: amt, ...d };
    });

    return { totals, perEnvelope };
  }

  /* ---- MUTATIONS ---- */

  function updateProfile(patch) {
    const state = getState();
    state.profile = { ...state.profile, ...patch };
    saveVault();
  }

  function addIncome(item) {
    const m = getMonth();
    m.incomes.push({ id: uid('inc'), name: item.name.trim(), amount: round2(item.amount), day: Number(item.day) || 1, received: Boolean(item.received) });
    saveVault();
  }

  function toggleIncome(id) {
    const it = getMonth().incomes.find((i) => i.id === id);
    if (it) { it.received = !it.received; saveVault(); }
  }

  function deleteIncome(id) {
    const m = getMonth();
    m.incomes = m.incomes.filter((i) => i.id !== id);
    saveVault();
  }

  function addFixedBill(item) {
    const m = getMonth();
    m.fixedBills.push({ id: uid('fix'), name: item.name.trim(), amount: round2(item.amount), day: Number(item.day) || 5, paid: Boolean(item.paid) });
    m.fixedBills.sort((a, b) => (a.day || 1) - (b.day || 1));
    saveVault();
  }

  function toggleFixedBill(id) {
    const it = getMonth().fixedBills.find((f) => f.id === id);
    if (it) { it.paid = !it.paid; saveVault(); return it.paid; }
    return false;
  }

  function deleteFixedBill(id) {
    const m = getMonth();
    m.fixedBills = m.fixedBills.filter((f) => f.id !== id);
    saveVault();
  }

  function saveEnvelope(data) {
    const m = getMonth();
    if (data.id) {
      const idx = m.envelopes.findIndex((e) => e.id === data.id);
      if (idx !== -1) {
        m.envelopes[idx] = {
          ...m.envelopes[idx],
          name: data.name.trim(),
          emoji: data.emoji || '💶',
          color: data.color || ENVELOPE_COLORS[0],
          type: data.type === 'savings' ? 'savings' : 'variable',
          mode: data.mode === 'virtual' ? 'virtual' : 'cash',
          budgeted: round2(data.budgeted),
          initialCarry: round2(data.initialCarry || 0),
          notes: (data.notes || '').trim()
        };
      }
    } else {
      m.envelopes.push({
        id: uid('env'),
        name: data.name.trim(),
        emoji: data.emoji || '💶',
        color: data.color || ENVELOPE_COLORS[0],
        type: data.type === 'savings' ? 'savings' : 'variable',
        mode: data.mode === 'virtual' ? 'virtual' : 'cash',
        budgeted: round2(data.budgeted),
        initialCarry: round2(data.initialCarry || 0),
        notes: (data.notes || '').trim()
      });
    }
    saveVault();
  }

  function deleteEnvelope(id) {
    const m = getMonth();
    m.envelopes = m.envelopes.filter((e) => e.id !== id);
    m.transactions = m.transactions.filter((t) => t.envelopeId !== id);
    saveVault();
  }

  function addTransaction({ envelopeId, type, amount, label, date, note }) {
    const m = getMonth();
    const tx = {
      id: uid('tx'),
      date: date || todayISO(),
      envelopeId,
      type: type || 'expense',
      amount: round2(amount),
      label: (label || (type === 'deposit' ? 'Remplissage' : 'Dépense')).trim(),
      note: (note || '').trim()
    };
    m.transactions.unshift(tx);
    saveVault();
    return tx;
  }

  function transferBetweenEnvelopes({ fromId, toId, amount, label, date }) {
    if (fromId === toId) return;
    const m = getMonth();
    const fromEnv = m.envelopes.find((e) => e.id === fromId);
    const toEnv = m.envelopes.find((e) => e.id === toId);
    if (!fromEnv || !toEnv) return;

    const amt = round2(amount);
    const d = date || todayISO();
    const linkId = uid('trf');

    m.transactions.unshift({
      id: uid('tx'), date: d, envelopeId: fromId, type: 'transfer_out', amount: amt,
      label: label ? `${label} → ${toEnv.name}` : `Transfert vers ${toEnv.name}`, note: '', relatedId: linkId
    });
    m.transactions.unshift({
      id: uid('tx'), date: d, envelopeId: toId, type: 'transfer_in', amount: amt,
      label: label ? `${label} ← ${fromEnv.name}` : `Reçu de ${fromEnv.name}`, note: '', relatedId: linkId
    });
    saveVault();
  }

  function deleteTransaction(txId) {
    const m = getMonth();
    const target = m.transactions.find((t) => t.id === txId);
    if (!target) return;
    if (target.relatedId) {
      m.transactions = m.transactions.filter((t) => t.relatedId !== target.relatedId);
    } else {
      m.transactions = m.transactions.filter((t) => t.id !== txId);
    }
    saveVault();
  }

  /* ---- CHALLENGES & GOALS ---- */

  function toggleChallengeCell(challengeId, cellIndex) {
    const ch = getState().challenges.find((c) => c.id === challengeId);
    if (!ch || !ch.cells[cellIndex]) return false;
    const cell = ch.cells[cellIndex];
    cell.done = !cell.done;
    cell.doneDate = cell.done ? todayISO() : null;
    saveVault();
    return cell.done;
  }

  function addChallenge({ title, emoji, description, targetAmount, count }) {
    const num = Math.max(4, Math.min(100, Number(count) || 20));
    const perCell = Math.max(1, Math.round((Number(targetAmount) || 200) / num));
    const cells = Array.from({ length: num }, () => ({ amount: perCell, done: false, doneDate: null }));
    getState().challenges.unshift({
      id: uid('ch'),
      title: title.trim(),
      emoji: emoji || '✨',
      description: (description || 'Mon défi personnalisé à cocher au fil du temps.').trim(),
      cells
    });
    saveVault();
  }

  function deleteChallenge(challengeId) {
    const st = getState();
    st.challenges = st.challenges.filter((c) => c.id !== challengeId);
    saveVault();
  }

  function resetChallenge(challengeId) {
    const ch = getState().challenges.find((c) => c.id === challengeId);
    if (!ch) return;
    ch.cells.forEach((c) => { c.done = false; c.doneDate = null; });
    saveVault();
  }

  function addGoal({ id, name, emoji, category, target, current, color, deadline, note }) {
    const goals = getState().goals;
    if (id) {
      const idx = goals.findIndex((g) => g.id === id);
      if (idx !== -1) {
        goals[idx] = {
          ...goals[idx],
          name: name.trim(),
          emoji: emoji || '🎯',
          category: (category || 'Personnel').trim(),
          target: round2(target),
          current: round2(current || 0),
          color: color || goals[idx].color || '#4E9A74',
          deadline: (deadline || '').trim(),
          note: (note || '').trim()
        };
        saveVault();
        return;
      }
    }
    goals.push({
      id: uid('goal'),
      name: name.trim(),
      emoji: emoji || '🎯',
      category: (category || 'Personnel').trim(),
      target: round2(target),
      current: round2(current || 0),
      color: color || '#4E9A74',
      deadline: (deadline || '').trim(),
      note: (note || '').trim()
    });
    saveVault();
  }

  function contributeGoal(goalId, delta) {
    const g = getState().goals.find((x) => x.id === goalId);
    if (!g) return;
    g.current = Math.max(0, round2(g.current + Number(delta)));
    saveVault();
  }

  function deleteGoal(goalId) {
    const st = getState();
    st.goals = st.goals.filter((x) => x.id !== goalId);
    saveVault();
  }

  /* ---- ROLLOVER, CLEAR, BACKUP & EXPORT ---- */

  function rolloverToNextMonth(carryVariableLeftovers = false) {
    const state = getState();
    const fromKey = state.activeMonth;
    const toKey = shiftMonthKey(fromKey, 1);
    const src = getMonth(fromKey);

    state.months[toKey] = {
      incomes: src.incomes.map((i) => ({ ...i, id: uid('inc'), received: false })),
      fixedBills: src.fixedBills.map((f) => ({ ...f, id: uid('fix'), paid: false })),
      envelopes: src.envelopes.map((env) => {
        const st = getEnvelopeStats(fromKey, env.id);
        let carry = 0;
        if (env.type === 'savings') carry = Math.max(0, round2(st.remaining));
        else if (carryVariableLeftovers) carry = Math.max(0, round2(st.remaining));
        return { ...env, initialCarry: carry };
      }),
      transactions: [],
      noSpendDays: []
    };
    state.activeMonth = toKey;
    saveVault();
    return toKey;
  }

  function startCleanRealBudget() {
    const state = getState();
    const mk = currentMonthKey();
    state.profile.isDemo = false;
    state.activeMonth = mk;
    state.months = { [mk]: buildDefaultMonth(mk, false) };
    state.challenges.forEach((ch) => ch.cells.forEach((c) => { c.done = false; c.doneDate = null; }));
    state.goals = [];
    saveVault();
  }

  function restoreDemoData() {
    const state = getState();
    const fresh = createBudgetData({
      name: state.profile.name,
      email: state.profile.email,
      avatar: state.profile.avatar,
      avatarColor: state.profile.avatarColor,
      theme: state.profile.theme,
      withDemo: true
    });
    fresh.profile.comfortFont = state.profile.comfortFont;
    vault.dataByAccount[vault.activeAccountId] = fresh;
    saveVault();
  }

  function exportJSON() {
    return JSON.stringify(vault, null, 2);
  }

  function importJSON(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    if (parsed && Array.isArray(parsed.accounts) && parsed.dataByAccount) {
      // Full vault backup
      vault = parsed;
      Object.keys(vault.dataByAccount).forEach((id) => {
        vault.dataByAccount[id] = migrateBudgetData(vault.dataByAccount[id]);
      });
      saveVault();
      return;
    }
    if (parsed && parsed.months && parsed.profile) {
      // Single-account legacy backup -> import into active account
      vault.dataByAccount[vault.activeAccountId] = migrateBudgetData(parsed);
      saveVault();
      return;
    }
    throw new Error('Fichier de sauvegarde invalide');
  }

  function exportMonthCSV(monthKey = getState().activeMonth) {
    const m = getMonth(monthKey);
    const envMap = Object.fromEntries(m.envelopes.map((e) => [e.id, e.name]));
    const rows = [['Date', 'Enveloppe', 'Type', 'Libellé', 'Montant', 'Note']];
    m.transactions.forEach((t) => {
      const sign = (t.type === 'expense' || t.type === 'transfer_out') ? -1 : 1;
      rows.push([
        t.date,
        envMap[t.envelopeId] || '—',
        t.type,
        `"${(t.label || '').replace(/"/g, '""')}"`,
        (sign * t.amount).toFixed(2),
        `"${(t.note || '').replace(/"/g, '""')}"`
      ]);
    });
    return rows.map((r) => r.join(';')).join('\n');
  }

  function getLastMonthsHistory(count = 6) {
    const state = getState();
    const res = [];
    for (let i = count - 1; i >= 0; i--) {
      const k = shiftMonthKey(state.activeMonth, -i);
      if (state.months[k]) {
        const s = getMonthSummary(k);
        const [y, m] = k.split('-').map(Number);
        const shortLabel = new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'short' });
        res.push({ key: k, label: shortLabel, income: s.totalIncome, spent: round2(s.totalFixed + s.totalSpentAll), saved: round2(s.totalBudgetedSavings) });
      }
    }
    return res;
  }

  return {
    ENVELOPE_COLORS,
    ENVELOPE_EMOJIS,
    AVATAR_EMOJIS,
    SAVING_TIPS,
    pickPositiveToast,
    currentMonthKey,
    shiftMonthKey,
    formatMonthLabel,
    todayISO,
    formatMoney,
    onSave,
    restoreFromIDBIfNeeded,
    getAccounts,
    getActiveAccount,
    createAccount,
    switchAccount,
    updateActiveAccount,
    verifyAccountPin,
    deleteAccount,
    getState,
    getMonth,
    setActiveMonth,
    getEnvelopeStats,
    getMonthSummary,
    getEncouragement,
    getDailyTip,
    nextTip,
    toggleNoSpendToday,
    getActiveNotifications,
    dismissNotification,
    clearDismissedNotifications,
    updateNotificationPrefs,
    addCustomReminder,
    toggleCustomReminder,
    deleteCustomReminder,
    getATMBreakdown,
    getLastMonthsHistory,
    updateProfile,
    addIncome,
    toggleIncome,
    deleteIncome,
    addFixedBill,
    toggleFixedBill,
    deleteFixedBill,
    saveEnvelope,
    deleteEnvelope,
    addTransaction,
    transferBetweenEnvelopes,
    deleteTransaction,
    toggleChallengeCell,
    addChallenge,
    deleteChallenge,
    resetChallenge,
    addGoal,
    contributeGoal,
    deleteGoal,
    rolloverToNextMonth,
    startCleanRealBudget,
    restoreDemoData,
    exportJSON,
    importJSON,
    exportMonthCSV
  };
})();
