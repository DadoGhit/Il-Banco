/* Il Banco by Salute! — version téléphone : liste des réservations.
   Sans code : noms et numéros masqués (par le serveur), pas d'appel.
   Avec le code d'un Gérant ou d'un Intervenant : tout est visible, appel, note, annulation. */
(function () {
  'use strict';
  const VERSION_APPLI = '1.32';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const pad = (n) => ('0' + n).slice(-2);
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const deIso = (s) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  const decale = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
  const hLabel = (v) => String(v || '').replace(':', 'h');
  const chiffres = (s) => String(s || '').replace(/\D/g, '');
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const JOURS_L = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const JOURS_C = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const SVG = (p, t) => '<svg width="' + (t || 22) + '" height="' + (t || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const IC = {
    loupe: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    cadenas: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    ouvert: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
    retour: '<path d="M15 5l-7 7 7 7"/>',
    tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    corbeille: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    crayon: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
    fleche: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>'
  };

  let toastTimer;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('vu'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('vu'), 3500); }

  /* ---------- Configuration (lien d'installation du téléphone) ---------- */
  const CFG_CLE = 'ilbancotest.tel.config';
  function lireConfig() {
    const p = new URLSearchParams(location.search);
    if (p.get('api') && p.get('cle')) {
      const c = { api: p.get('api'), cle: p.get('cle') };
      localStorage.setItem(CFG_CLE, JSON.stringify(c));
      history.replaceState(null, '', location.pathname);   // la clé ne reste pas dans la barre d'adresse
      return c;
    }
    try { return JSON.parse(localStorage.getItem(CFG_CLE) || 'null'); } catch (e) { return null; }
  }
  const CFG = lireConfig();
  async function api(action, donnees) {
    if (!CFG) throw new Error('Téléphone non configuré');
    let r;
    try { r = await fetch(CFG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ cle: CFG.cle, action: action, donnees: donnees || {} }) }); }
    catch (e) { throw new Error('Pas de connexion internet'); }
    let j; try { j = await r.json(); } catch (e) { throw new Error('Réponse illisible du serveur'); }
    if (!j.ok) { if (j.code === 'CLE') localStorage.removeItem(CFG_CLE); const er = new Error(j.code === 'CLE' ? 'Clé refusée : rouvrez le lien d’installation' : (j.erreur || 'Erreur')); er.code = j.code; throw er; }
    return j;
  }

  /* ---------- État ---------- */
  const S = {
    vue: 'liste',            // liste | recherche | detail
    jour: decale(0), items: [], jours: {}, a: '', charge: false,
    acces: null,             // { code, nom, niveau, peutAnnuler } : en mémoire seulement, jamais enregistré
    sel: null,               // id de la réservation ouverte
    noteEdit: null,          // texte en cours de modification
    attente: {},             // id -> 'annuler' : en attente de Google
    rech: { q: '', filtre: 'avenir', items: null, charge: false },
    pin: null,               // saisie du code
    renvois: {}              // id -> heure du renvoi de l'e-mail
  };
  const INACTIF_MS = 10 * 60 * 1000;
  let dernierGeste = Date.now();

  /* ---------- Calculs ---------- */
  const annulee = (r) => String(r.statut).indexOf('Annulée') === 0;
  function quand(r) {
    // aujourd'hui : « dans 33 min », « dans 1 h 18 » (moins de 2 h), sinon « ce matin » / « cet après-midi » / « ce soir » ; demain : « demain »
    const auj = decale(0);
    if (r.date === decale(1)) return { t: 'demain', c: '' };
    if (r.date !== auj) return null;
    const m = Number(r.heure.slice(0, 2)) * 60 + Number(r.heure.slice(3, 5));
    const n = new Date(), mn = n.getHours() * 60 + n.getMinutes(), d = m - mn;
    if (d < -15) return { t: 'passée', c: 'passe' };
    if (d <= 0) return { t: 'maintenant', c: 'bientot' };
    if (d < 120) return { t: 'dans ' + (d < 60 ? d + ' min' : Math.floor(d / 60) + ' h ' + pad(d % 60)), c: 'bientot' };
    return { t: m < 12 * 60 ? 'ce matin' : m < 18 * 60 ? 'cet après-midi' : 'ce soir', c: '' };
  }
  function dateLongue(dIso) { const d = deIso(dIso); return JOURS_L[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()]; }
  function nomJour(dIso) { const i = Math.round((deIso(dIso) - deIso(decale(0))) / 864e5); return i === 0 ? "Aujourd'hui" : i === 1 ? 'Demain' : i === -1 ? 'Hier' : dateLongue(dIso); }
  const CLS = { 'À préparer': 'st-a', 'Prête': 'st-p', 'Retirée': 'st-r' };
  const pastille = (r) => '<span class="st ' + (annulee(r) ? 'st-x' : CLS[r.statut] || 'st-a') + '">' + esc(annulee(r) ? 'Annulée' : r.statut) + '</span>';
  function lignesHtml(r, hl) {
    if (!r.lignes.length) return '<div class="lignes vide">Aucun produit : voir la note</div>';
    return '<div class="lignes">' + r.lignes.map((l) => '<div>' + mark(l.libelle, hl) + (l.options && l.options.length ? ' <small>(' + mark(l.options.join(', '), hl) + ')</small>' : '') + ' · <b>' + esc(l.qte) + '</b></div>').join('') + '</div>';
  }
  function mark(txt, q) {
    const t = String(txt || ''); if (!q) return esc(t);
    const i = norm(t).indexOf(q); if (i < 0) return esc(t);
    return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length));
  }

  /* ---------- Chargement ---------- */
  async function charger(silencieux) {
    S.charge = true; if (!silencieux) rendre();
    try {
      const r = await api('tel.lister', { du: decale(0), au: decale(3), code: S.acces && S.acces.code });
      S.items = r.reservations; S.jours = r.jours; S.a = r.a;
      if (S.acces && !r.complet) fermerAcces('L’accès complet a été refermé');
    } catch (e) { toast(e.message); if (S.acces && /code/i.test(e.message)) fermerAcces(); }
    S.charge = false; rendre();
  }
  async function chargerRecherche() {
    const R = S.rech; R.charge = true; rendre();
    try { const r = await api('tel.lister', { du: decale(-60), au: decale(180), code: S.acces && S.acces.code }); R.items = r.reservations; }
    catch (e) { toast(e.message); }
    R.charge = false; rendre();
  }
  function trouver(id) { return S.items.find((x) => x.id === id) || (S.rech.items || []).find((x) => x.id === id); }

  /* ---------- Rendu ---------- */
  function entete(titre, sous, gauche, droite) {
    return '<header class="tete">' + gauche + '<div class="tt"><h1>' + titre + '</h1><div class="sous">' + sous + '</div></div>' + droite + '</header>';
  }
  const sousTitre = () => S.acces ? '<span class="complet">Accès complet · ' + esc(S.acces.nom) + '</span>' : 'Lecture seule';
  const btnCode = () => S.acces
    ? '<button class="ico txt" data-a="verrouiller" aria-label="Refermer l’accès complet">' + SVG(IC.ouvert, 18) + 'Fermer</button>'
    : '<button class="ico txt" data-a="code" aria-label="Accès complet avec un code">' + SVG(IC.cadenas, 18) + 'Code</button>';

  function rendre() {
    const el = $('#tel');
    if (!CFG) { el.innerHTML = '<div class="vide-ecran"><img src="icons/icon-192.png?v=2" alt="" width="72" height="72"><h1>Il Banco · Réservations</h1><p>Ce téléphone n’est pas encore relié à la boutique. Collez ici le lien d’installation « téléphone » reçu du gérant.</p>' +
      '<label for="lien" class="cache">Lien d’installation</label><input id="lien" class="champ-lien" type="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…/tel.html?api=…&cle=…">' +
      '<button class="btn plein" data-a="installer">Relier ce téléphone</button><p class="version">v' + VERSION_APPLI + '</p></div>'; return; }
    if (S.vue === 'detail') return rendreDetail();
    if (S.vue === 'recherche') return rendreRecherche();
    rendreListe();
  }

  function carte(r, hl) {
    const q = quand(r), att = S.attente[r.id], an = annulee(r);
    if (att) {
      return '<div class="carte attente" aria-busy="true"><div class="haut"><b class="h">' + hLabel(r.heure) + '</b><div class="qui"><b>' + esc(r.nom) + '</b><div class="num">' + esc(r.telephone || 'sans téléphone') + ' · Réf. ' + esc(r.id) + '</div>' +
        '<div class="att-msg"><span class="roue rouge" aria-hidden="true"></span>Annulation en cours… · envoi à Google</div></div></div>' + lignesHtml(r) + '</div>';
    }
    return '<button class="carte' + (an ? ' annulee' : '') + '" data-a="ouvrir" data-v="' + esc(r.id) + '"><div class="haut"><b class="h">' + hLabel(r.heure) + '</b><div class="qui">' +
      '<b class="' + (S.acces ? '' : 'masque') + '">' + mark(r.nom, S.acces ? hl : '') + '</b><div class="num">' + (r.telephone ? mark(r.telephone, S.acces ? hl : '') : 'sans téléphone') + ' · Réf. ' + mark(r.id, hl) + '</div>' +
      '<div class="quand ' + (q ? q.c : '') + '">' + (an ? '' : q ? q.t : '') + pastille(r) + '</div>' +
      (an && r.annule_par ? '<div class="num">annulée par ' + esc(r.annule_par) + '</div>' : '') + '</div></div>' +
      lignesHtml(r, hl) + (r.note ? '<div class="note">Note : ' + mark(r.note, hl) + '</div>' : '') + '</button>';
  }

  function rendreListe() {
    const jours = [0, 1, 2, 3].map(decale);
    const items = S.items.filter((r) => r.date === S.jour);
    const actives = items.filter((r) => !annulee(r)), ann = items.filter(annulee);
    const n = actives.length;
    $('#tel').innerHTML = entete('Réservations', sousTitre(), '<img class="logo" src="icons/icon-192.png?v=2" alt="">',
      '<button class="ico" data-a="recherche" aria-label="Rechercher une réservation">' + SVG(IC.loupe) + '</button>' + btnCode()) +
      '<nav class="jours">' + jours.map((d, i) => {
        const k = S.jours[d] || 0, dd = deIso(d);
        return '<button class="jour' + (S.jour === d ? ' on' : k ? ' avec' : '') + '" data-a="jour" data-v="' + d + '"><b>' + (i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : JOURS_C[dd.getDay()] + ' ' + dd.getDate()) + '</b><span>' + (k ? k + ' retrait' + (k > 1 ? 's' : '') : 'aucun') + '</span></button>';
      }).join('') + '</nav>' +
      '<div class="info"><span>' + dateLongue(S.jour) + ' · ' + n + ' retrait' + (n > 1 ? 's' : '') + '</span><span>' + (S.charge ? 'actualisation…' : S.a ? 'à jour à ' + esc(S.a) : '') + '</span></div>' +
      '<main class="liste">' + (S.charge && !S.items.length ? '<div class="rien">Chargement…</div>' : items.length ? actives.concat(ann).map((r) => carte(r)).join('') : '<div class="rien">Aucun retrait ce jour-là.</div>') +
      (S.acces ? '' : '<p class="pied">Lecture seule : noms et numéros masqués. Le code d’un gérant ou d’un intervenant affiche tout.</p>') +
      '<p class="version"><img src="icons/icon-192.png?v=2" alt="" width="28" height="28">Il Banco by Salute! · v' + VERSION_APPLI + '</p></main>';
  }

  function rendreRecherche() {
    const R = S.rech, q = norm(R.q.trim()), qc = chiffres(R.q);
    const filtres = [['avenir', 'À venir'], ['passees', 'Passées'], ['annulees', 'Annulées']];
    let res = [];
    if (R.items && q.length >= 2) {
      res = R.items.filter((r) => {
        const an = annulee(r), avenir = r.date >= decale(0);
        if (R.filtre === 'annulees' ? !an : an || (R.filtre === 'avenir' ? !avenir : avenir)) return false;
        const champs = [r.id].concat(r.lignes.map((l) => l.libelle + ' ' + (l.options || []).join(' ')), [r.note]);
        if (S.acces) champs.push(r.nom);
        return champs.some((c) => norm(c).indexOf(q) >= 0) || (S.acces && qc.length >= 2 && chiffres(r.telephone).indexOf(qc) >= 0);
      });
      if (R.filtre === 'passees') res.reverse();
    }
    let h = '', prec = '';
    res.slice(0, 60).forEach((r) => { if (r.date !== prec) { h += '<div class="sep-jour">' + esc(nomJour(r.date)) + '</div>'; prec = r.date; } h += carte(r, q); });
    $('#tel').innerHTML = entete('Rechercher', sousTitre(), '<button class="ico" data-a="retour" aria-label="Retour à la liste">' + SVG(IC.retour) + '</button>', btnCode()) +
      '<div class="zone-rech"><label for="q" class="cache">Rechercher</label><input id="q" type="search" autocomplete="off" placeholder="' + (S.acces ? 'Nom, téléphone, référence ou produit' : 'Produit ou référence (R-0142)') + '" value="' + esc(R.q) + '">' +
      '<div class="filtres">' + filtres.map((f) => '<button class="' + (R.filtre === f[0] ? 'on' : '') + '" data-a="filtre" data-v="' + f[0] + '">' + f[1] + '</button>').join('') + '</div></div>' +
      '<main class="liste">' + (R.charge ? '<div class="rien">Chargement…</div>' : q.length < 2 ? '<div class="rien">' + (S.acces ? 'Tapez au moins 2 lettres ou chiffres.' : 'Sans code, la recherche porte sur les produits, les notes et les références.') + '</div>' : h || '<div class="rien">Aucune réservation trouvée.</div>') + '</main>';
    const i = $('#q'); if (i && document.activeElement !== i && !S._focusFait) { i.focus(); S._focusFait = true; }
  }

  function rendreDetail() {
    const r = trouver(S.sel);
    if (!r) { S.vue = 'liste'; return rendreListe(); }
    const A = S.acces, an = annulee(r), att = S.attente[r.id], q = quand(r);
    let h = entete(hLabel(r.heure) + ' · ' + esc(nomJour(r.date)), sousTitre(), '<button class="ico" data-a="retour" aria-label="Retour à la liste">' + SVG(IC.retour) + '</button>', btnCode());
    h += '<main class="detail' + (att ? ' attente' : '') + '"' + (att ? ' aria-busy="true"' : '') + '>';
    h += '<section class="bloc"><div class="qui-d"><b class="' + (A ? '' : 'masque') + '">' + esc(r.nom) + '</b><div class="num">' + esc(r.telephone || 'sans téléphone') + '</div>' +
      '<div class="quand ' + (q ? q.c : '') + '">' + (!an && q ? q.t : '') + pastille(r) + '</div></div>' +
      (A && r.telephone && !att ? '<button class="appel" data-a="appeler" data-v="' + esc(r.id) + '">' + SVG(IC.tel, 20) + 'Appeler</button>' : '') + '</section>';
    if (att) h += '<div class="att-msg grand"><span class="roue rouge" aria-hidden="true"></span>Annulation en cours… · envoi à Google</div>';
    h += '<section class="bloc"><div class="etq">Commande · Réf. ' + esc(r.id) + '</div>' + (r.lignes.length ? r.lignes.map((l) =>
      '<div class="ligne-d"><span class="fam" style="background:' + esc(l.fond) + ';color:' + esc(l.texte) + '"></span><span class="lib">' + esc(l.libelle) + (l.options && l.options.length ? '<small>' + esc(l.options.join(', ')) + '</small>' : '') + '</span><b>' + esc(l.qte) + '</b></div>').join('')
      : '<div class="lignes vide">Aucun produit : voir la note</div>') + '</section>';
    // note : visible sans code ; modifiable avec le code, sur place
    if (S.noteEdit != null) {
      h += '<section class="bloc note-bloc"><div class="etq">Note</div><label for="note-edit" class="cache">Note</label><textarea id="note-edit" rows="4" maxlength="500">' + esc(S.noteEdit) + '</textarea>' +
        '<div class="deux"><button class="btn" data-a="note-annuler">Annuler</button><button class="btn plein" data-a="note-ok">Enregistrer</button></div></section>';
    } else {
      h += '<section class="bloc note-bloc"><div class="etq">Note' + (A && !an && !att ? '<button class="lien" data-a="note-modif">' + SVG(IC.crayon, 16) + 'Modifier</button>' : '') + '</div>' +
        (r.note ? '<div class="note">' + esc(r.note) + '</div>' : '<div class="sans-note">Pas de note.</div>') + '</section>';
    }
    h += '<section class="bloc petit">' + (A ? 'Prise par <b>' + esc(r.employe) + '</b>' + (an && r.annule_par ? ' · annulée par <b>' + esc(r.annule_par) + '</b>' : '') + '<br>' : '') +
      'Panier, date et heure se modifient sur la tablette.</section>';
    if (A && A.peutRenvoyer && !att && S.noteEdit == null) h += '<button class="renvoyer-cmd" data-a="renvoyer" data-v="' + esc(r.id) + '">' + SVG(IC.mail, 20) + '<span>Renvoyer l’e-mail ' + (an ? 'd’annulation' : 'de confirmation') + '</span></button>' +
      (S.renvois[r.id] ? '<div class="renvoye">E-mail renvoyé à ' + esc(S.renvois[r.id]) + '</div>' : '');
    if (A && A.peutAnnuler && !an && !att && S.noteEdit == null) h += '<button class="annuler-cmd" data-a="annuler" data-v="' + esc(r.id) + '">' + SVG(IC.corbeille, 20) + 'Annuler la commande</button>';
    if (!A) h += '<p class="pied">Lecture seule. <button class="lien" data-a="code">Entrer un code</button> pour voir le nom et appeler.</p>';
    h += '</main>';
    $('#tel').innerHTML = h;
  }

  /* ---------- Fenêtres ---------- */
  function fenetre(html) { $('#calque').innerHTML = '<div class="calque"><div class="boite" role="dialog">' + html + '</div></div>'; }
  function fermer() { $('#calque').innerHTML = ''; S.pin = null; }
  function rendrePin() {
    const P = S.pin;
    fenetre('<h2>Votre code</h2><p>Code d’un gérant ou d’un intervenant, pour voir les noms, appeler et annuler.</p>' +
      '<div class="points' + (P.verif ? ' verif' : '') + '">' + [0, 1, 2, 3].map((i) => '<span class="' + (i < P.s.length ? 'plein' : '') + '"></span>').join('') + '</div>' +
      '<div class="msg" id="pin-msg">' + (P.verif ? '<span class="roue" aria-hidden="true"></span>Vérification…' : esc(P.msg || '')) + '</div>' +
      '<div class="clavier">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => '<button data-a="pin" data-v="' + k + '"' + (P.verif ? ' disabled' : '') + '>' + k + '</button>').join('') + '</div>' +
      '<div class="deux"><button class="btn" data-a="fermer">Annuler</button></div>');
  }
  async function touchePin(k) {
    const P = S.pin; if (!P || P.verif) return;
    if (k === 'C') P.s = ''; else if (k === '⌫') P.s = P.s.slice(0, -1); else if (P.s.length < 4) P.s += k;
    P.msg = '';
    if (P.s.length < 4) return rendrePin();
    P.verif = true; rendrePin();
    try {
      const r = await api('tel.acces', { code: P.s });
      S.acces = { code: P.s, nom: r.nom, niveau: r.niveau, peutAnnuler: !!r.peutAnnuler, peutRenvoyer: !!r.peutRenvoyer };
      dernierGeste = Date.now(); fermer(); toast('Accès complet · ' + r.nom);
      S.rech.items = null; await charger(true); if (S.vue === 'recherche') chargerRecherche();
    } catch (e) { P.verif = false; P.s = ''; P.msg = e.message; rendrePin(); }
  }
  function fermerAcces(msg) {
    S.acces = null; S.noteEdit = null; S.rech.items = null; fermer();
    if (msg) toast(msg);
    if (CFG) { charger(true); if (S.vue === 'recherche') chargerRecherche(); }
  }

  /* ---------- Actions ---------- */
  async function action(a, v) {
    switch (a) {
      case 'installer': {
        // sur iPhone, l'appli de l'écran d'accueil ne voit pas toujours ce que Safari a enregistré : on recolle le lien ici
        let u; try { u = new URL(($('#lien').value || '').trim()); } catch (e) { toast('Lien non reconnu'); return; }
        const a2 = u.searchParams.get('api'), k2 = u.searchParams.get('cle');
        if (!a2 || !k2) { toast('Le lien doit contenir api= et cle='); return; }
        localStorage.setItem(CFG_CLE, JSON.stringify({ api: a2, cle: k2 }));
        location.reload(); return;
      }
      case 'jour': S.jour = v; rendre(); return;
      case 'ouvrir': S.sel = v; S.noteEdit = null; S.vue = 'detail'; window.scrollTo(0, 0); rendre(); return;
      case 'retour': S.vue = S.vue === 'detail' && S.depuisRecherche ? 'recherche' : 'liste'; S.noteEdit = null; rendre(); return;
      case 'recherche': S.vue = 'recherche'; S._focusFait = false; rendre(); if (!S.rech.items) return chargerRecherche(); return;
      case 'filtre': S.rech.filtre = v; rendre(); return;
      case 'code': S.pin = { s: '', msg: '' }; rendrePin(); return;
      case 'pin': return touchePin(v);
      case 'fermer': fermer(); return;
      case 'verrouiller': fermerAcces('Accès complet refermé'); return;
      case 'appeler': {
        const r = trouver(v); if (!r || !S.acces) return;
        fenetre('<h2>Appeler ' + esc(r.nom) + ' ?</h2><p class="gros">' + esc(r.telephone) + '</p><div class="deux"><button class="btn" data-a="fermer">Non</button><a class="btn plein" href="tel:' + esc(chiffres(r.telephone)) + '" data-a="fermer">' + SVG(IC.tel, 18) + 'Appeler</a></div>');
        return;
      }
      case 'note-modif': { const r = trouver(S.sel); S.noteEdit = r.note || ''; rendre(); const t = $('#note-edit'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } return; }
      case 'note-annuler': S.noteEdit = null; rendre(); return;
      case 'note-ok': {
        const r = trouver(S.sel), t = $('#note-edit'), note = (t ? t.value : S.noteEdit).trim();
        try {
          const res = await api('tel.note', { code: S.acces.code, id: r.id, note: note });
          [S.items, S.rech.items || []].forEach((l) => l.forEach((x) => { if (x.id === r.id) x.note = res.note; }));
          S.noteEdit = null; toast('Note enregistrée' + ((res.avertissements || []).length ? ' · ' + res.avertissements.join(' · ') : ''));
        } catch (e) { toast('Non enregistrée : ' + e.message); }
        rendre(); return;
      }
      case 'renvoyer': {
        const r = trouver(v); if (!r || !S.acces) return;
        fenetre('<h2>Renvoyer l’e-mail ' + (annulee(r) ? 'd’annulation' : 'de confirmation') + ' ?</h2><p>' + esc(r.nom) + ' · ' + esc(nomJour(r.date)) + ' à ' + hLabel(r.heure) + ' · Réf. ' + esc(r.id) + '</p>' +
          '<p>Il part à l’adresse du gérant, avec la commande telle qu’elle est maintenant.' + (r.email_le || S.renvois[r.id] ? '<br><small>Dernier renvoi : ' + esc(S.renvois[r.id] ? 'aujourd’hui à ' + S.renvois[r.id] : r.email_le) + '</small>' : '') + '</p>' +
          '<div class="deux"><button class="btn" data-a="fermer">Non</button><button class="btn bleu" data-a="renvoyer-oui" data-v="' + esc(r.id) + '">' + SVG(IC.mail, 18) + 'Renvoyer</button></div>');
        return;
      }
      case 'renvoyer-oui': {
        fermer();
        const b = document.querySelector('[data-a="renvoyer"][data-v="' + v + '"]'); if (b) b.classList.add('en-cours');
        try { const res = await api('tel.renvoyer', { code: S.acces.code, id: v }); S.renvois[v] = res.heure; toast('E-mail renvoyé à ' + res.a); }
        catch (e) { toast('E-mail non envoyé : ' + e.message); }
        rendre(); return;
      }
      case 'annuler': {
        const r = trouver(v); if (!r) return;
        fenetre('<h2>Annuler la commande ' + esc(r.id) + ' ?</h2><p>' + esc(r.nom) + ' · ' + esc(nomJour(r.date)) + ' à ' + hLabel(r.heure) + '. Elle sera retirée de l’agenda Google.</p>' +
          '<p><b>À la demande du client ?</b></p><div class="deux"><button class="btn danger" data-a="annuler-oui" data-v="' + esc(r.id) + '">Oui</button><button class="btn danger" data-a="annuler-non" data-v="' + esc(r.id) + '">Non</button></div>' +
          '<button class="btn" data-a="fermer">Ne pas annuler</button>');
        return;
      }
      case 'annuler-oui': case 'annuler-non': {
        fermer();
        S.attente[v] = 'annuler'; rendre();   // ligne bloquée, roue, jusqu'à la réponse de Google
        try {
          const res = await api('tel.annuler', { code: S.acces.code, id: v, demandeClient: a === 'annuler-oui' });
          toast('Commande ' + v + ' annulée · retirée de l’agenda' + ((res.avertissements || []).length ? ' · ' + res.avertissements.join(' · ') : ''));
          delete S.attente[v];
          await charger(true); if (S.rech.items) await chargerRecherche();
        } catch (e) { delete S.attente[v]; toast('Non enregistré : réessayez · ' + e.message); }
        rendre(); return;
      }
    }
  }

  /* Pendant une opération qui attend le serveur, les autres boutons sont bloqués. */
  let occupe = 0;
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    dernierGeste = Date.now();
    if (occupe) { if (el) { e.preventDefault(); e.stopPropagation(); } return; }
    if (!el || el.disabled) return;
    if (el.tagName === 'A' && el.getAttribute('href')) { setTimeout(fermer, 50); return; }   // lien « tel: »
    if (el.dataset.a === 'ouvrir') S.depuisRecherche = S.vue === 'recherche';
    const p = action(el.dataset.a, el.dataset.v);
    // la note et le chargement de la recherche bloquent l'écran ; une annulation ne bloque que sa ligne
    if (p && typeof p.then === 'function' && ['note-ok', 'recherche', 'renvoyer-oui'].indexOf(el.dataset.a) >= 0) {
      occupe++; document.body.classList.add('occupe'); if (el.isConnected) el.classList.add('en-cours');
      const fin = () => { occupe = Math.max(0, occupe - 1); if (!occupe) { document.body.classList.remove('occupe'); document.querySelectorAll('.en-cours').forEach((x) => x.classList.remove('en-cours')); } };
      p.then(fin, fin);
    }
  }, true);
  document.addEventListener('input', (e) => {
    dernierGeste = Date.now();
    if (e.target.id === 'q') {
      S.rech.q = e.target.value;
      const pos = e.target.selectionStart; rendre(); const i = $('#q'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (er) { /* ignoré */ } }
    } else if (e.target.id === 'note-edit') S.noteEdit = e.target.value;
  });

  // l'accès complet se referme tout seul après 10 minutes sans toucher l'écran
  setInterval(() => {
    if (S.acces && Date.now() - dernierGeste > INACTIF_MS) fermerAcces('Accès complet refermé (10 minutes sans activité)');
  }, 15000);
  // actualisation : chaque minute, et au retour sur l'appli
  setInterval(() => { if (!document.hidden && CFG && S.vue === 'liste' && !Object.keys(S.attente).length) charger(true); }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (S.acces && Date.now() - dernierGeste > INACTIF_MS) fermerAcces('Accès complet refermé (10 minutes sans activité)');
    else if (CFG) charger(true);
  });
  // le texte « dans xx min » avance avec l'heure
  setInterval(() => { if (S.vue === 'liste' && !document.hidden) rendre(); }, 30000);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => { try { reg.update(); } catch (e) { /* ignoré */ } }).catch(() => {});
    let recharge = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (recharge) return; recharge = true; location.reload(); });
  }
  window.ILBANCO_TEL = { S: S, version: VERSION_APPLI };
  rendre();
  if (CFG) charger();
})();
