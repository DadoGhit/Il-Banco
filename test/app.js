/* Il Banco by Salute! — interface tablette · version 1, étape 1 */
(function () {
  'use strict';

  /* ---------------- Outils ---------------- */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const chiffres = (s) => String(s || '').replace(/\D/g, '');
  const parDeux = (s) => (String(s).match(/.{1,2}/g) || []).join(' ');
  const pad = (n) => ('0' + n).slice(-2);
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const deIso = (s) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  const hLabel = (v) => v.replace(':', 'h');
  const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const JOURS_L = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const PREFIXES = { plat: 'Plateau ', lasa: 'Lasagnes ', foca: 'Focaccia ', vins: 'Vin ' };
  const SVG = (p, t) => '<svg width="' + (t || 28) + '" height="' + (t || 28) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' + p + '</svg>';
  const ICONES = {
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    nouvelle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    production: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
    reservations: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    demandes: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    clients: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.6 3 2.4 3 5.2"/>',
    catalogue: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    corbeille: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    crayon: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4"/>',
    alerte: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'
  };
  const NAV = [['nouvelle', 'Nouvelle'], ['production', 'Production'], ['reservations', 'Réservations'], ['demandes', 'Site web'], ['clients', 'Clients'], ['catalogue', 'Catalogue'], ['reglages', 'Réglages']];
  const ETAPES = { catalogue: 4, reglages: 4 };

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('vu');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('vu'), 3500);
  }

  /* ---------------- Configuration de l'appareil ---------------- */
  const CFG_CLE = 'ilbancotest.config';
  function lireConfig() {
    const p = new URLSearchParams(location.search);
    if (p.get('api') && p.get('cle')) {
      const c = { api: p.get('api'), cle: p.get('cle') };
      localStorage.setItem(CFG_CLE, JSON.stringify(c));
      return c;
    }
    try { return JSON.parse(localStorage.getItem(CFG_CLE) || 'null'); } catch (e) { return null; }
  }
  const CFG = lireConfig();

  async function api(action, donnees) {
    if (!CFG) throw new Error('Appareil non configuré');
    let r;
    try {
      r = await fetch(CFG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ cle: CFG.cle, action: action, donnees: donnees || {} }) });
    } catch (e) { throw new Error('Pas de connexion internet'); }
    let j;
    try { j = await r.json(); } catch (e) { throw new Error('Réponse illisible du serveur'); }
    if (!j.ok) {
      if (j.code === 'CLE') { localStorage.removeItem(CFG_CLE); }
      const err = new Error(j.code === 'CLE' ? 'Clé refusée : recollez le lien d’installation' : (j.erreur || 'Erreur')); err.code = j.code; throw err;
    }
    return j;
  }

  /* ---------------- État ---------------- */
  const S = {
    vue: 'nouvelle', donnees: null, employe: '', // au démarrage, on demande toujours qui utilise la tablette
    cmd: null
  };
  function commandeVide() {
    return { onglet: 'client', fam: null, pend: null, panier: [], nid: 1, tel: '', client: null, suggestions: [], recherche: false,
      nom: '', sansTel: false, demandeVide: false, date: null, autreDate: false, heure: null, garder: false, compte: {}, compteDate: null, note: '', envoi: false };
  }
  S.cmd = commandeVide();

  /* ---------------- Calculs ---------------- */
  const PAS_PERMIS = [10, 15, 20, 30, 60];
  function pasCreneaux() { const n = Number(S.donnees && S.donnees.reglages.pas_creneaux); return PAS_PERMIS.indexOf(n) >= 0 ? n : 15; }
  const hhmm = (t) => pad(Math.floor(t / 60)) + ':' + pad(t % 60);
  const PLAGES_DEPART = [['10:00', '14:00'], ['16:00', '20:00']];
  const enMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const libH = (h) => { const t = enMin(h); return Math.floor(t / 60) + 'h' + (t % 60 ? pad(t % 60) : ''); };
  /** Horaires [matin, après-midi] du jour de la semaine d'une date (début et fin compris). */
  function horairesJour(dateIso) {
    const H = (S.donnees && S.donnees.reglages.horaires) || [];
    return H[(deIso(dateIso).getDay() + 6) % 7] || PLAGES_DEPART;
  }
  /** Créneaux d'un jour : de l'ouverture à la fermeture comprises, selon la fréquence réglée. */
  function creneauxJour(dateIso, garderHeure) {
    const p = pasCreneaux(), H = horairesJour(dateIso);
    const out = H.map((pl) => {
      const l = [], a = enMin(pl[0]), b = enMin(pl[1]);
      for (let t = a; t <= b; t += p) l.push(hhmm(t));
      if (l[l.length - 1] !== pl[1]) l.push(pl[1]);
      return l;
    });
    // une réservation prise avant un changement d'horaires ou de fréquence garde son heure
    const h = garderHeure && S.cmd && S.cmd.heure;
    if (h && out[0].indexOf(h) < 0 && out[1].indexOf(h) < 0) { const k = enMin(h) < enMin(H[1][0]) ? 0 : 1; out[k].push(h); out[k].sort(); }
    return out;
  }
  /** 0 = matin, 1 = après-midi, -1 = hors horaires. */
  function demiDe(dateIso, h) {
    const C = creneauxJour(dateIso, true);
    return C[0].indexOf(h) >= 0 ? 0 : (C[1].indexOf(h) >= 0 ? 1 : -1);
  }
  /** Créneau complet : vibration, puis fenêtre « … est complet » (une fois par jour et heure). */
  function signalerConflit(force) {
    const c = S.cmd, E = etat();
    if (!E.conflit) return;
    const cle = c.date + ' ' + c.heure;
    if (c.alerteVue === cle && !force) return;
    c.alerteVue = cle;
    if (navigator.vibrate) { try { navigator.vibrate([60, 50, 60]); } catch (er) { /* ignoré */ } }
    ouvrirComplet(c.heure);
  }
  /** Les heures libres (sous la limite) les plus proches d'une heure, sur le jour choisi. */
  function heuresLibresProches(v, nb) {
    const c = S.cmd, seuil = S.donnees.reglages.seuil_alerte, CJ = creneauxJour(c.date, true);
    const maintenant = new Date(), estAuj = c.date === iso(maintenant), minNow = maintenant.getHours() * 60 + maintenant.getMinutes();
    const cible = enMin(v);
    return CJ[0].concat(CJ[1]).filter((x) => x !== v && ouvert(c.date, CJ[0].indexOf(x) >= 0 ? 0 : 1) && compteDe(x) < seuil && !(estAuj && enMin(x) <= minNow))
      .sort((a, b) => Math.abs(enMin(a) - cible) - Math.abs(enMin(b) - cible)).slice(0, nb).sort();
  }
  function ouvrirComplet(v) {
    const c = S.cmd, n = compteDe(v), seuil = S.donnees.reglages.seuil_alerte, alts = heuresLibresProches(v, 3);
    $('#calque').innerHTML = '<div class="calque"><div class="boite complet-boite" role="alertdialog" aria-labelledby="complet-titre">' +
      '<div class="complet-tete"><span class="complet-ico">' + SVG(ICONES.alerte, 28) + '</span><div><h2 id="complet-titre">' + hLabel(v) + ' est complet</h2>' +
      '<p>' + esc(libelleDate(c.date)) + ' : déjà <b>' + n + ' réservation' + (n > 1 ? 's' : '') + '</b> (limite : ' + seuil + ')</p></div></div>' +
      (alts.length ? '<div class="etiquette">Heures libres les plus proches</div><div class="grille g3">' +
        alts.map((x) => '<button class="alt-libre" data-a="complet-alt" data-v="' + x + '"><b>' + hLabel(x) + '</b><span>' + (compteDe(x) ? compteDe(x) + ' rés.' : 'libre') + '</span></button>').join('') + '</div>'
        : '<p>Aucune autre heure libre ce jour-là.</p>') +
      '<div class="actions"><button class="btn" data-a="complet-autre">Autre heure</button><button class="btn garder-rouge" data-a="complet-garder" data-v="' + v + '">Garder ' + hLabel(v) + ' quand même</button></div></div></div>';
  }
  function ouvert(dateIso, demi) {
    const R = S.donnees.reglages;
    if ((R.fermetures || []).indexOf(dateIso) >= 0) return false;
    const o = R.ouverture[(deIso(dateIso).getDay() + 6) % 7] || [1, 1];
    return demi == null ? !!(o[0] || o[1]) : !!o[demi];
  }
  function famille(id) { return S.donnees.familles.find((f) => f.id === id); }
  /** Unité accordée : « 2 plats entiers », « 3 demies », « 1 carton de 6 », « 12 pers. » */
  function uniteAff(q, u) {
    u = String(u || '');
    if (Number(q) <= 1 || /^(pers\.|g|kg|gr|ml|cl)$/i.test(u)) return u;
    let fini = false;
    return u.split(' ').map((m) => { if (m === 'de' || m === 'd’' || /^\d/.test(m)) fini = true; return fini || /[sxz.]$/.test(m) ? m : m + 's'; }).join(' ');
  }

  /** Lignes de commande lisibles : « Tiramisù · 1 plaque », options comprises. */
  function htmlLignes(r, sep) {
    if (!r.lignes || !r.lignes.length) return r.note ? '<span class="sans-panier">Aucun produit : voir la note</span>' : esc(r.resume || '');
    return r.lignes.map((l) => '<span class="lp">' + esc((PREFIXES[l.famille_id] || '') + l.type) + (l.options && l.options.length ? ' <i>(' + esc(l.options.join(', ')) + ')</i>' : '') +
      ' · <b>' + l.quantite + ' ' + esc(uniteAff(l.quantite, l.unite)) + '</b></span>').join(sep);
  }

  function compteDe(v) {
    const c = S.cmd;
    const n = c.compte[v] || 0;
    return c.editId && c.orig && c.date === c.orig.date && v === c.orig.heure ? Math.max(0, n - 1) : n;
  }
  function etat() {
    const c = S.cmd;
    const nom = c.client ? c.client.nom : c.nom.trim();
    const telOk = c.sansTel || chiffres(c.tel).length === 10;
    const noteOk = !!(c.note || '').trim();
    const nb = c.heure ? compteDe(c.heure) : 0;
    const seuil = S.donnees.reglages.seuil_alerte;
    const complet = !!(c.date && c.heure && c.compteDate === c.date && nb >= seuil);
    const conflit = complet && !c.garder;
    const manque = [];
    if (!nom) manque.push('nom du client');
    if (!telOk) manque.push('téléphone (10 chiffres)');
    if (!c.date) manque.push('date');
    if (!c.heure) manque.push('heure');
    if (!c.panier.length && !noteOk) manque.push('au moins un produit (ou une note)');
    return { nom, telOk, nb, seuil, complet, conflit, manque,
      client: !!nom && telOk, retrait: !!(c.date && c.heure), panier: c.panier.length > 0 || noteOk, noteOk };
  }

  function libelleDate(dIso) {
    const d = deIso(dIso), auj = iso(new Date()), dem = iso(new Date(Date.now() + 864e5));
    const base = JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
    return dIso === auj ? "Aujourd'hui · " + base : (dIso === dem ? 'Demain · ' + base : base);
  }

  /* ---------------- Rendu : rail ---------------- */
  function rendreRail() {
    const e = S.donnees ? S.donnees.employes.find((x) => x.nom === S.employe) : null;
    $('#rail').innerHTML =
      (e ? '<button class="moi" data-a="changer-employe" aria-label="Utilisateur : ' + esc(e.nom) + '. Toucher pour changer"><span class="avatar" style="background:' + esc(e.couleur) + '">' + esc(e.initiales) + '</span><b>' + esc(e.nom) + '</b><span class="changer">changer</span></button>' : '') +
      NAV.filter((n) => n[0] !== 'demandes' || (S.donnees && S.donnees.site)).map((n) => { const nb = n[0] === 'demandes' ? enAttente().length + S.dem.items.filter((d) => d.etat === 'Devis à faire').length : 0;
        return '<button class="nav' + (S.vue === n[0] ? ' actif' : '') + '" data-a="nav" data-v="' + n[0] + '">' + SVG(ICONES[n[0]]) + n[1] + (nb ? '<span class="nav-nb" aria-label="' + nb + ' en attente">' + nb + '</span>' : '') + '</button>'; }).join('') +
      '<div class="espace"></div>' +
      '<div class="logo"><img src="icons/icon-192.png?v=2" alt="" width="56" height="56"><span>Il Banco<br>by Salute!</span><small class="version">v' + VERSION_APPLI + '</small></div>';
  }

  /** Une commande est en cours dès qu'il y a un nom, un téléphone, un produit, une date ou une note (ou une modification ouverte). */
  function commandeEnCours() {
    const c = S.cmd;
    return !!(c && (c.editId || (c.nom || '').trim() || chiffres(c.tel) || c.client || c.sansTel || c.panier.length || c.date || (c.note || '').trim()));
  }
  function avertirCommandeEnCours() {
    const c = S.cmd, E = etat();
    const qui = E.nom || (chiffres(c.tel) ? parDeux(chiffres(c.tel)) : '');
    const detail = [qui, c.panier.length ? c.panier.length + ' article' + (c.panier.length > 1 ? 's' : '') : '', c.date ? libelleDate(c.date) + (c.heure ? ' · ' + hLabel(c.heure) : '') : ''].filter(Boolean).join(' · ');
    $('#calque').innerHTML = '<div class="calque"><div class="boite" role="alertdialog" aria-label="Commande en cours"><h2>Attention : commande en cours</h2>' +
      '<p>' + (c.editId ? 'La modification de la réservation ' + esc(c.editId) + ' n’est pas enregistrée.' : 'Une commande a été commencée et n’est pas encore enregistrée.') + '</p>' +
      (detail ? '<p class="note-rappel" style="font-style:normal">' + esc(detail) + '</p>' : '') +
      '<div class="actions"><button class="btn" data-a="encours-nouvelle">' + (c.editId ? 'Abandonner la modification' : 'Effacer et recommencer') + '</button>' +
      '<button class="btn plein" data-a="encours-continuer">Continuer</button></div></div></div>';
  }

  const VERSION_APPLI = '1.33 TEST';   // affichée en bas du menu : permet de vérifier qu'une tablette a bien la dernière version

  /* ---------------- Rendu : vues ---------------- */
  function rendre() {
    if (!CFG) return rendreInstallation();
    if (!S.donnees) return;
    if (!S.employe || !S.donnees.employes.some((x) => x.nom === S.employe)) return rendreEmployes();
    $('#calque').innerHTML = '';
    rendreRail();
    if (S.vue === 'nouvelle') rendreNouvelle();
    else if (S.vue === 'reservations') { rendreReservations(); chargerListe(); }
    else if (S.vue === 'demandes') { rendreDemandes(); chargerDemandes(); }
    else if (S.vue === 'production') { rendreProduction(); chargerProd(); }
    else if (S.vue === 'clients' || S.vue === 'catalogue' || S.vue === 'reglages') { if (accesOk(S.vue)) rendreEcranProtege(); else ouvrirVerrou(S.vue); }
    else rendreBientot();
  }

  function rendreInstallation() {
    $('#calque').innerHTML = '<div class="ecran"><div class="marque">Il Banco by Salute!</div><h1>Tablette non configurée</h1>' +
      '<p>Collez ici le lien d’installation (il contient l’adresse du moteur et la clé de l’appli).</p>' +
      '<label for="lien-install" class="cache">Lien d’installation</label>' +
      '<input id="lien-install" class="champ" style="max-width:720px;color:#1C1B19" placeholder="https://dadoghit.github.io/il-banco/?api=…&cle=…" autocomplete="off">' +
      '<button class="btn plein" data-a="installer-lien" style="min-width:240px">Enregistrer</button></div>';
  }

  function rendreEmployes() {
    $('#calque').innerHTML = '<div class="ecran"><div class="marque">Il Banco by Salute!</div><h1>Qui prend la commande ?</h1><div class="equipe">' +
      S.donnees.employes.map((e) => '<button data-a="choisir-employe" data-v="' + esc(e.nom) + '"><span class="avatar" style="background:' + esc(e.couleur) + '">' + esc(e.initiales) + '</span><b>' + esc(e.nom) + '</b><span>' + esc(e.niveau) + '</span></button>').join('') +
      '</div><p>Un toucher suffit, sans code. Le nom est enregistré sur chaque réservation et dans l’agenda.</p></div>';
  }

  function rendreBientot() {
    const n = NAV.find((x) => x[0] === S.vue);
    $('#vue').innerHTML = '<div class="entete"><h1>' + n[1] + '</h1></div><div class="bientot">' + SVG(ICONES[S.vue], 48) +
      '<div>Cet écran arrive à l’étape ' + ETAPES[S.vue] + ' de la construction.</div>' +
      '<div>En attendant, les réservations sont visibles dans Google Agenda et dans le Google Sheet.</div></div>';
  }

  /** Petits écrans (8 à 10 pouces) : pas de colonne de droite, une 4e étape « Vérifier » à la place. */
  const PETIT_ECRAN = window.matchMedia('(max-width:1100px), (max-height:720px)');
  const modeEtapes = () => PETIT_ECRAN.matches;
  const surChangementEcran = () => {
    if (S.cmd && !modeEtapes() && S.cmd.onglet === 'verifier') S.cmd.onglet = 'retrait';
    if (S.vue === 'nouvelle' && S.donnees && S.employe && $('#onglets')) rendreNouvelle();
  };
  if (PETIT_ECRAN.addEventListener) PETIT_ECRAN.addEventListener('change', surChangementEcran); else if (PETIT_ECRAN.addListener) PETIT_ECRAN.addListener(surChangementEcran);

  function rendreNouvelle() {
    const etapes = modeEtapes();
    if (!etapes && S.cmd.onglet === 'verifier') S.cmd.onglet = 'retrait';
    $('#vue').innerHTML =
      '<div class="entete" id="entete"></div>' +
      '<div class="onglets' + (etapes ? ' quatre' : '') + '" id="onglets"></div>' +
      '<div class="corps"><section class="travail" id="travail"></section>' +
      (etapes ? '' : '<aside class="recap" id="recap"></aside>') + '</div>';
    rendreEntete(); rendreOnglets(); rendreTravail(); rendreRecap(true);
  }

  function rendreEntete() {
    if (S.cmd.editId) {
      $('#entete').innerHTML = '<h1>Modifier la réservation ' + esc(S.cmd.editId) + '</h1><span class="info">Modifiée par <strong style="color:var(--encre)">' + esc(S.employe) + '</strong></span>' +
        '<button class="btn" data-a="abandonner">Abandonner la modification</button>';
      return;
    }
    $('#entete').innerHTML = '<h1>Nouvelle commande</h1><span class="info">Prise par <strong style="color:var(--encre)">' + esc(S.employe) + '</strong></span>' +
      (S.cmd.demandeEffacer
        ? '<span class="alerte-txt">Effacer toute la saisie ?</span><button class="btn" data-a="effacer-non">Non</button><button class="btn danger" data-a="effacer-oui">Oui, tout effacer</button>'
        : '<button class="btn" data-a="effacer">Tout effacer</button>');
  }

  function rendreOnglets() {
    const c = S.cmd, E = etat();
    const resumeClient = E.nom && E.telOk ? E.nom + (c.sansTel ? ' · sans tél.' : '') : (E.nom ? E.nom + ' · tél. ?' : (E.telOk ? parDeux(chiffres(c.tel)) + ' · nom ?' : '— à saisir'));
    const resumeRetrait = c.date ? libelleDate(c.date) + ' · ' + (c.heure ? hLabel(c.heure) : 'heure ?') : '— à saisir';
    const resumePanier = c.panier.length ? c.panier.length + ' article' + (c.panier.length > 1 ? 's' : '') : (E.noteOk ? 'vide · note seule' : '— vide');
    // l'étape 2 sert à ajouter des produits ; le contenu du panier se voit dans l'onglet « Panier » (petits écrans) ou dans la colonne de droite (iPad)
    const def = [['client', 'Client', resumeClient, E.client], ['panier', 'Produits', '+ Ajouter un produit', E.panier], ['retrait', 'Retrait', resumeRetrait, E.retrait]];
    if (modeEtapes()) def.push(['verifier', 'Panier', resumePanier + (E.manque.length ? ' · ' + E.manque.length + ' à compléter' : ' · prêt'), E.manque.length === 0]);
    $('#onglets').innerHTML = def.map((d, i) => {
      const charge = d[0] === 'retrait' && E.complet;
      const badge = d[0] === 'verifier' ? '' : (charge ? '<span class="badge complet">créneau complet</span>' : (d[3] ? '<span class="badge ok">ok</span>' : '<span class="badge non">à faire</span>'));
      const pret = d[0] === 'verifier' && d[3];
      return '<button class="onglet' + (c.onglet === d[0] ? ' actif' : '') + (pret ? ' pret' : '') + '" data-a="onglet" data-v="' + d[0] + '"><span class="t">' + (i + 1) + ' · ' + d[1] + badge + '</span><span class="r">' + esc(d[2]) + '</span></button>';
    }).join('');
  }

  function rendreTravail() {
    const c = S.cmd;
    const el = $('#travail');
    if (c.onglet === 'verifier' && modeEtapes()) { el.innerHTML = '<div class="recap recap-etape" id="recap"></div>'; rendreRecap(true); return; }
    if (c.onglet === 'client') el.innerHTML = htmlClient();
    else if (c.onglet === 'retrait') el.innerHTML = htmlRetrait();
    else el.innerHTML = htmlPanier();
  }

  function htmlClient() {
    const c = S.cmd;
    const touches = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];
    let h = '<div class="client"><div class="clavier">' +
      touches.map((k) => '<button data-a="touche" data-v="' + k + '" aria-label="' + (k === '⌫' ? 'Effacer un chiffre' : k === 'C' ? 'Effacer le numéro' : k) + '">' + k + '</button>').join('') +
      '</div><div class="col" id="col-client">' + htmlColClient() + '</div></div>';
    return h;
  }
  function rendreColClient() { const el = $('#col-client'); if (el) el.innerHTML = htmlColClient(); else rendreTravail(); }
  function rendreSuggestions() { const el = $('#sugg'); if (el) el.innerHTML = htmlSuggestions(); }
  function htmlColClient() {
    const c = S.cmd, t = chiffres(c.tel);
    let h = '<div class="etiquette">Téléphone</div><div class="ligne-flex tel-ligne"><div class="affichage' + (c.sansTel ? ' sans' : '') + '">' +
      (c.sansTel ? 'Sans téléphone' : (t ? parDeux(t) : '<span class="vide">Tapez le numéro</span>')) + '</div>' +
      '<button class="btn' + (c.sansTel ? ' plein' : '') + '" data-a="sans-tel" aria-pressed="' + !!c.sansTel + '">' + (c.sansTel ? 'Saisir un numéro' : 'Sans téléphone') + '</button></div>';
    if (!c.client) {
      h += '<label for="nom" class="etiquette">Nom du client : tapez-le pour retrouver un client connu, ou pour en créer un nouveau</label>' +
        '<input id="nom" class="champ" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Nom (ex. Dupont)" value="' + esc(c.nom) + '">';
    }
    return h + '<div id="sugg" class="col">' + htmlSuggestions() + '</div>';
  }
  function htmlSuggestions() {
    const c = S.cmd, t = chiffres(c.tel), n = (c.nom || '').trim();
    let titre;
    if (c.client) titre = 'Client choisi · touchez C sur le clavier pour changer';
    else if (c.recherche) titre = 'Recherche…';
    else if (c.suggestions.length) titre = 'Clients trouvés · touchez pour choisir';
    else if (c.modeRecherche === 'tel' && t.length >= 2) titre = t.length === 10 ? 'Numéro inconnu : nouveau client, tapez son nom' : 'Aucun client avec ce début de numéro';
    else if (c.sansTel && n.length >= 2) titre = 'Nouveau client sans téléphone (ou choisissez un client connu en tapant son nom)';
    else if (c.modeRecherche === 'nom' && n.length >= 2) titre = 'Aucun client à ce nom : nouveau client, tapez son numéro';
    else titre = 'Tapez le numéro ou le nom : les clients connus apparaissent';
    const liste = c.client ? [c.client] : c.suggestions;
    return '<div class="etiquette">' + titre + '</div>' + liste.map((s, i) => '<button class="suggestion' + (c.client && c.client.id === s.id ? ' on' : '') + '" data-a="choisir-client" data-v="' + i + '"' + (c.client ? ' disabled' : '') + '><b>' + esc(s.nom) + '</b><span>' + esc(s.telephone || 'sans téléphone') + ' · ' + (s.nb || 0) + ' réservation' + (s.nb > 1 ? 's' : '') + '</span></button>').join('');
  }

  function htmlRetrait() {
    const c = S.cmd;
    const auj = new Date(); auj.setHours(0, 0, 0, 0);
    const jours = [];
    for (let i = 0; i < 7; i++) jours.push(iso(new Date(auj.getTime() + i * 864e5)));
    let h = '<div class="etiquette">Jour de retrait</div><div class="grille g4">' +
      jours.map((d, i) => {
        const dd = deIso(d), ok = ouvert(d);
        const titre = i === 0 ? "Aujourd'hui" : (i === 1 ? 'Demain' : JOURS_L[dd.getDay()]);
        return '<button class="puce jour' + (c.date === d && !c.autreDate ? ' on' : '') + '" data-a="jour" data-v="' + d + '"' + (ok ? '' : ' disabled') + '><b>' + titre + '</b><span>' + (ok ? dd.getDate() + ' ' + MOIS[dd.getMonth()] : 'Fermé') + '</span></button>';
      }).join('') +
      '<label class="puce jour' + (c.autreDate ? ' on' : '') + '" style="position:relative"><b>Autre date</b><span>' + (c.autreDate && c.date ? esc(libelleDate(c.date)) : 'calendrier') + '</span>' +
      '<input type="date" id="autre-date" min="' + iso(auj) + '" value="' + (c.autreDate && c.date ? c.date : '') + '" style="position:absolute;inset:0;opacity:0;width:100%;height:100%"></label></div>';
    if (!c.date) return h + '<div class="ferme">Choisissez d’abord le jour : les créneaux et leur remplissage s’affichent ensuite.</div>';
    if (!ouvert(c.date)) return h + '<div class="ferme">La boutique est fermée ce jour-là.</div>';
    const maintenant = new Date(), estAuj = c.date === iso(maintenant);
    const minNow = maintenant.getHours() * 60 + maintenant.getMinutes();
    const charge = c.compteDate !== c.date;
    const bloc = (titre, liste, demi) => {
      if (!ouvert(c.date, demi)) return '<div class="etiquette">' + titre + '</div><div class="ferme">Fermé</div>';
      return '<div class="etiquette">' + titre + '</div><div class="grille g9' + (charge ? ' chargement' : '') + '">' + liste.map((v) => {
        const n = charge ? 0 : compteDe(v), plein = !charge && n >= S.donnees.reglages.seuil_alerte;
        const passe = estAuj && (Number(v.slice(0, 2)) * 60 + Number(v.slice(3))) <= minNow;
        return '<button class="puce creneau' + (plein ? ' complet' : '') + (c.heure === v ? ' on' : '') + '" data-a="heure" data-v="' + v + '"' + (passe ? ' disabled' : '') +
          ' aria-label="' + hLabel(v) + (plein ? ', complet, ' + n + ' réservations' : n ? ', ' + n + ' réservation' + (n > 1 ? 's' : '') : ', libre') + '"><b>' + hLabel(v) + '</b><span>' + (plein ? 'complet' : n ? n + ' rés.' : '') + '</span></button>';
      }).join('') + '</div>';
    };
    const lim = S.donnees.reglages.seuil_alerte;
    h += '<div class="legende-cr"><b>Limite : ' + lim + ' réservation' + (lim > 1 ? 's' : '') + ' par créneau</b><span><i class="lg-libre"></i>libre</span><span><i class="lg-libre">1</i>déjà réservé</span><span><i class="lg-complet">!</i>complet</span>' + (charge ? '<span class="verif">Vérification…</span>' : '') + '</div>';
    const CJ = creneauxJour(c.date, true), HJ = horairesJour(c.date), CR = CJ[0].concat(CJ[1]);
    h += bloc('Matin · ' + libH(HJ[0][0]) + ' – ' + libH(HJ[0][1]), CJ[0], 0);
    h += bloc('Après-midi · ' + libH(HJ[1][0]) + ' – ' + libH(HJ[1][1]), CJ[1], 1);
    const E = etat();
    if (E.complet && c.garder)
      h += '<div class="garde-complet" role="status">' + SVG(ICONES.alerte, 20) + '<span><b>' + hLabel(c.heure) + ' est complet</b> · gardé quand même (' + E.nb + ' autre' + (E.nb > 1 ? 's' : '') + ' réservation' + (E.nb > 1 ? 's' : '') + ')</span><button class="lien" data-a="voir-conflit">Changer</button></div>';
    if (modeEtapes() && c.date && c.heure && !E.conflit)
      h += '<div class="barre-ajout"><button class="suivant" data-a="onglet" data-v="verifier">Voir le panier et enregistrer ›</button></div>';
    return h;
  }

  function htmlPanier() {
    const c = S.cmd, F = S.donnees.familles;
    if (!c.fam && F.length) c.fam = F[0].id;
    const f = famille(c.fam);
    const parLigne = Math.min(10, Math.max(3, Number(S.donnees.reglages.familles_par_ligne) || 7));
    let h = '<div class="grille familles' + (parLigne >= 8 ? ' serre' : '') + '" style="grid-template-columns:repeat(' + Math.min(Math.max(F.length, 1), parLigne) + ',minmax(0,1fr))">' + F.map((x) => '<button class="famille" data-a="famille" data-v="' + x.id + '" style="background:' + esc(x.fond) + ';color:' + esc(x.texte) + ';border-color:' + (x.id === c.fam ? esc(x.texte) : 'transparent') + '">' + esc(x.nom) + '</button>').join('') + '</div>';
    if (!f) return h;
    h += '<div class="etiquette">' + esc(f.nom) + ' — choisir le type</div><div class="grille g3">' +
      f.types.map((t, i) => '<button class="puce type' + (c.pend && c.pend.type === t.nom ? ' on' : '') + '" data-a="type" data-v="' + i + '">' + esc(t.nom) + '</button>').join('') + '</div>';
    const p = c.pend;
    if (f.saisie === 'clavier') {
      h += '<div class="etiquette astuce">Touchez un type : une fenêtre s’ouvre pour taper la quantité.</div>';
    } else if (p) {
      const t = f.types.find((x) => x.nom === p.type) || { options: [] };
      h += '<div class="reglage"><div class="ligne-flex"><b style="font-size:17px;margin-right:6px">' + esc(p.type) + '</b>' +
        f.unites.map((u, i) => '<button class="puce' + (p.unite === i ? ' on' : '') + '" data-a="unite" data-v="' + i + '">' + esc(u) + '</button>').join('') + '</div>' +
        '<div class="ligne-flex"><button class="pm" data-a="moins" aria-label="Moins">−</button><div class="qte">' + p.qte + '</div><button class="pm" data-a="plus" aria-label="Plus">+</button><span style="width:12px"></span>' +
        f.raccourcis.map((n) => '<button class="puce rapide' + (p.qte === n ? ' on' : '') + '" data-a="qte" data-v="' + n + '">' + n + '</button>').join('') + '</div>';
      if (t.options.length) {
        h += '<div class="ligne-flex"><span class="etiquette">Options (plusieurs possibles)</span>' +
          t.options.map((o, i) => '<button class="puce' + (p.opts.indexOf(o) >= 0 ? ' on' : '') + '" data-a="option" data-v="' + i + '">' + esc(o) + '</button>').join('') + '</div>';
      }
      h += '</div>';
      const detail = p.qte + ' ' + uniteAff(p.qte, UNITE_P(f, p)) + ' · ' + (PREFIXES[f.id] || '') + p.type + (p.opts.length ? ' (' + p.opts.join(', ') + ')' : '');
      h += '<div class="barre-ajout">' + (p.editId ? '<button class="btn annuler-modif" data-a="annuler-modif">Annuler</button>' : '') +
        '<button class="ajouter" data-a="ajouter" style="background:' + esc(f.texte) + '">' +
        '<span class="plus" aria-hidden="true">' + (p.editId ? '✓' : '+') + '</span><span class="txt"><b>' + (p.editId ? 'Mettre à jour le panier' : 'Ajouter au panier') + '</b><span>' + esc(detail) + '</span></span></button></div>';
    }
    return h;
  }

  function rendreRecap(complet) {
    if (!$('#recap')) return;
    const c = S.cmd, E = etat();
    const retrait = c.date ? libelleDate(c.date) + (c.heure ? ' · ' + hLabel(c.heure) : ' · heure ?') : '— à saisir';
    const pret = E.manque.length === 0 && !c.envoi;
    const haut = '<h2>' + ($('#recap').classList.contains('recap-etape') ? 'Panier' : 'Récapitulatif') + '</h2><div class="qui"><span>Client · </span><strong>' + esc(E.nom || '— à saisir') + '</strong>' + (c.sansTel ? ' · sans téléphone' : (E.telOk ? ' · ' + parDeux(chiffres(c.tel)) : '')) +
      '<br><span>Retrait · </span><strong>' + esc(retrait) + '</strong></div>' +
      (E.complet ? '<button class="alerte-recap rouge" data-a="voir-conflit">' + SVG(ICONES.alerte, 20) + '<span><b>Créneau complet</b> · déjà ' + E.nb + ' réservation' + (E.nb > 1 ? 's' : '') + ' à ' + hLabel(c.heure) + (c.garder ? ', gardé quand même' : '') + '. Toucher pour changer.</span></button>' : '') +
      '<div class="lignes">' + (c.panier.length ? c.panier.map((l) => '<div class="ligne' + (c.pend && c.pend.editId === l.id ? ' en-modif' : '') + '"><div class="txt"><b>' + esc((PREFIXES[l.famille_id] || '') + l.type) + '</b><span>' + l.quantite + ' ' + esc(uniteAff(l.quantite, l.unite)) + (l.options.length ? ' · ' + esc(l.options.join(', ')) : '') + '</span></div>' +
        '<button class="crayon" data-a="modif-ligne" data-v="' + l.id + '" aria-label="Modifier la ligne">' + SVG(ICONES.crayon, 22) + '</button>' +
        '<button class="corbeille" data-a="retirer" data-v="' + l.id + '" aria-label="Retirer la ligne">' + SVG(ICONES.corbeille, 22) + '</button></div>').join('') : '<div class="etiquette">Panier vide</div>') + '</div>';
    const bas = c.demandeVide
      ? '<div class="question-vide" role="alertdialog"><b>Le panier est vide.</b> Valider la commande avec la note seule ?' +
        '<div class="ligne-flex"><button class="btn" data-a="vide-non">Non</button><button class="btn plein" data-a="vide-oui">Oui</button></div></div>'
      : (modeEtapes() && E.manque.length
        ? '<div class="manque" id="manque">À compléter :</div><div class="ligne-flex aller">' + E.manque.map((m) => {
            const o = /nom|téléphone/.test(m) ? 'client' : (/produit/.test(m) ? 'panier' : 'retrait');
            return '<button class="btn" data-a="onglet" data-v="' + o + '">' + esc(m.charAt(0).toUpperCase() + m.slice(1)) + ' ›</button>';
          }).join('') + '</div>'
        : '<div class="manque" id="manque">' + (E.manque.length ? 'À compléter : ' + E.manque.join(', ') : '') + '</div>') +
      '<button class="enregistrer' + (pret ? ' pret' : '') + '" id="enregistrer" data-a="enregistrer">' + (c.envoi ? 'Enregistrement…' : (c.editId ? 'Enregistrer les modifications' : 'Enregistrer la réservation')) + '</button>';
    if (complet || !$('#note')) {
      const champNote = '<label for="note" class="etiquette">Note (facultatif)</label><textarea id="note" class="note" placeholder="Allergie, message, emballage…">' + esc(c.note) + '</textarea>';
      if ($('#recap').classList.contains('recap-etape'))
        $('#recap').innerHTML = '<div class="col-g"><div id="recap-haut" style="display:contents">' + haut + '</div></div>' +
          '<div class="col-d">' + champNote + '<div id="recap-bas" style="display:contents">' + bas + '</div></div>';
      else
        $('#recap').innerHTML = '<div id="recap-haut" style="display:contents">' + haut + '</div>' + champNote +
          '<div id="recap-bas" style="display:contents">' + bas + '</div>';
    } else {
      $('#recap-haut').innerHTML = haut;
      $('#recap-bas').innerHTML = bas;
    }
  }

  function majPartielle() { rendreOnglets(); rendreRecap(false); }
  function majTout() { rendreEntete(); rendreOnglets(); rendreTravail(); rendreRecap(false); }


  /* ---------------- Étape 2 : Réservations ---------------- */
  const FILTRES = [['auj', "Aujourd'hui"], ['demain', 'Demain'], ['semaine', '7 jours'], ['avenir', 'Tout à venir'], ['passees', '30 derniers jours']];
  const STATUTS = ['À préparer', 'Prête', 'Retirée'];
  const CLS_STATUT = { 'À préparer': 'st-a', 'Prête': 'st-p', 'Retirée': 'st-r' };
  S.liste = { filtre: 'semaine', q: '', items: [], charge: false, confirm: null, occupe: {}, renvois: {} };
  S.prod = { date: null, data: null, charge: false };

  function niveauMoi() { const e = S.donnees.employes.find((x) => x.nom === S.employe); return e ? e.niveau : ''; }
  function peutRenvoyer() { const n = niveauMoi(); if (n === 'Gérant') return true; const d = S.donnees.reglages.droits; return !!(d && d.renvoyer && d.renvoyer[n]); }
  function peutAnnuler() { const n = niveauMoi(); if (n === 'Gérant') return true; const d = S.donnees.reglages.droits; return !!(d && d.annuler && d.annuler[n]); }
  function decale(n) { const d = new Date(); d.setHours(0, 0, 0, 0); return iso(new Date(d.getTime() + n * 864e5)); }
  function periode(f) {
    return { auj: [decale(0), decale(0)], demain: [decale(1), decale(1)], semaine: [decale(0), decale(6)], avenir: [decale(0), decale(400)], passees: [decale(-30), decale(-1)] }[f];
  }
  function annulee(r) { return String(r.statut).indexOf('Annulée') === 0; }

  /* ---------------- Demandes du site internet ---------------- */
  S.dem = { items: [], charge: false, occupe: {}, confirm: null, vus: null };
  /* Un devis suit son propre chemin : Devis à faire → Devis envoyé → Client d'accord (réservation) ou refus */
  const ETAPES_DEVIS = ['Devis à faire', 'Devis envoyé'];
  const GENRES_DEM = { devis: ['DEVIS', 'devis'], midi: ['MENU DU MIDI', 'midi'], commande: ['COMMANDE', 'commande'] };
  function enAttente() { return S.dem.items.filter((d) => d.etat === 'En attente' || d.etat === 'En cours'); }
  /** « 2026-12-30 10:30 » → « demain à 10h30 » ou « 30/12 à 10h30 ». */
  function quand(v) {
    const j = v.slice(0, 10), h = hLabel(v.slice(11, 16));
    return (j === decale(0) ? 'aujourd’hui' : j === decale(1) ? 'demain' : j === decale(-1) ? 'hier' : 'le ' + j.slice(8) + '/' + j.slice(5, 7)) + ' à ' + h;
  }
  async function chargerDemandes(discret) {
    if (!S.donnees || !S.donnees.site) return;
    const D = S.dem;
    if (!discret) { D.charge = true; rendreListeDemandes(); }
    try {
      const r = await api('demandes.lister');
      D.items = r.demandes;
      const ids = enAttente().map((d) => d.id), neuves = D.vus ? ids.filter((i) => D.vus.indexOf(i) < 0).length : 0;
      if (neuves) toast(neuves > 1 ? neuves + ' nouvelles demandes du site' : 'Nouvelle demande du site');
      D.vus = ids;
    } catch (e) { if (!discret) toast(e.message); }
    D.charge = false;
    if (S.employe) rendreRail();
    rendreListeDemandes();
  }
  function rendreDemandes() {
    $('#vue').innerHTML = '<div class="entete"><h1>Demandes du site</h1><button class="btn" data-a="dem-actualiser">Actualiser</button></div>' +
      '<p class="dem-aide">Le client doit envoyer lui-même un WhatsApp ou un e-mail avec sa référence. À la réception, vérifiez la <b>référence</b> et le <b>numéro</b>, puis touchez « Message reçu ». Une commande devient une réservation ; un <b>devis</b> attend la réponse du gérant.</p><div id="liste-dem" class="liste"></div>';
    rendreListeDemandes();
  }
  function carteDemande(d) {
    const D = S.dem, attente = d.etat === 'En attente' || d.etat === 'En cours', suivi = ETAPES_DEVIS.indexOf(d.etat) >= 0, occ = D.occupe[d.id], g = GENRES_DEM[d.genre] || GENRES_DEM.commande;
    let h = '<div class="resa demande g-' + g[1] + (attente || suivi ? '' : ' passee') + '"><div class="heure">' + hLabel(d.heure) + '</div><div class="infos"><div class="nom"><b class="dem-genre">' + (suivi ? esc(d.etat.toUpperCase()) : g[0]) + '</b> ' + esc(d.nom) + ' <span>· ' + esc(d.telephone) + '</span></div>' +
      '<div class="dem-ref">Réf. <b>' + esc(d.id) + '</b> · retrait ' + esc(libelleDate(d.date)) + '</div>' +
      '<div class="resume">' + htmlLignes(d, '<span class="sep"> + </span>') + '</div>' + (d.prix ? '<div class="dem-prix">' + esc(d.prix) + '</div>' : '') +
      '<div class="meta">Reçue ' + quand(d.cree_le) + (d.note ? ' · <b>Note :</b> ' + esc(d.note) : '') + (attente ? ' · <b>expire ' + quand(d.expire_le) + '</b>' : '') + (attente && d.complet ? ' · <b class="dem-plein">créneau déjà complet</b>' : '') +
      (d.etat === 'Devis à faire' ? ' · Le gérant prépare le devis à part, puis touche « Devis envoyé ».' : '') + '</div></div>';
    if (occ) h += '<span class="attente-msg vert"><span class="roue" aria-hidden="true"></span>Enregistrement…<small>envoi à Google</small></span>';
    else if (D.confirm === d.id) h += '<span class="question">Refuser cette demande ?</span><button class="btn" data-a="dem-garder">Non</button><button class="btn danger" data-a="dem-refuser-oui" data-v="' + d.id + '">Oui, refuser</button>';
    else if (attente) h += '<button class="btn" data-a="dem-refuser" data-v="' + d.id + '">Refuser</button><button class="btn plein" data-a="dem-recu" data-v="' + d.id + '">Message reçu</button>';
    else if (d.etat === 'Devis à faire') h += '<button class="btn violet" data-a="dem-devis" data-v="' + d.id + '|envoye">Devis envoyé</button>';
    else if (d.etat === 'Devis envoyé') h += '<button class="btn" data-a="dem-devis" data-v="' + d.id + '|refus">Client refuse</button>' + (d.passee ? '' : '<button class="btn violet" data-a="dem-devis" data-v="' + d.id + '|accord">Client d’accord</button>');
    else if (d.etat === 'Expirée' && !d.passee) h += '<span class="statut st-x">Expirée</span><button class="btn" data-a="dem-recu" data-v="' + d.id + '">Message reçu en retard</button>';
    else h += '<span class="statut ' + (d.etat === 'Message reçu' ? 'st-p' : 'st-x') + '">' + esc(d.etat === 'Message reçu' ? d.resa_id + (d.traite_par ? ' · ' + d.traite_par : '') : d.etat) + '</span>';
    return h + '</div>';
  }
  function rendreListeDemandes() {
    const el = $('#liste-dem'); if (!el) return;
    const D = S.dem, A = enAttente(), V = ETAPES_DEVIS.map((x) => D.items.filter((d) => d.etat === x)), B = D.items.filter((d) => A.indexOf(d) < 0 && ETAPES_DEVIS.indexOf(d.etat) < 0);
    if (D.charge && !D.items.length) { el.innerHTML = '<div class="bientot">Chargement…</div>'; return; }
    el.innerHTML = '<div class="sep-jour">En attente du message (' + A.length + ')</div>' + (A.length ? A.map(carteDemande).join('') : '<div class="bientot">Aucune demande en attente.</div>') +
      (V[0].length ? '<div class="sep-jour">Devis à faire (' + V[0].length + ')</div>' + V[0].map(carteDemande).join('') : '') +
      (V[1].length ? '<div class="sep-jour">Devis envoyés (' + V[1].length + ')</div>' + V[1].map(carteDemande).join('') : '') +
      (B.length ? '<div class="sep-jour">7 derniers jours</div>' + B.map(carteDemande).join('') : '');
  }
  /** Code demandé pour suivre un devis : gérant pour « Devis envoyé », et selon les Réglages pour la réponse du client. */
  function devisSansCode(etape) { const d = S.donnees.reglages.droits; return etape !== 'envoye' && !!(d && d.devis && d.devis['Employé']); }
  function suivreDevis(v, forcer) {
    const p = v.split('|'), d = S.dem.items.find((x) => x.id === p[0]); if (!d) return;
    if (devisSansCode(p[1])) return traiterDemande(d.id, 'demandes.devis', forcer, { etape: p[1] });
    const t = { envoye: 'Devis envoyé', accord: 'Client d’accord', refus: 'Client refuse' }[p[1]];
    const qui = p[1] !== 'envoye' && S.donnees.reglages.droits.devis && S.donnees.reglages.droits.devis['Intervenant'] ? 'd’un gérant ou d’un intervenant' : 'du gérant';
    $('#calque').innerHTML = '<div class="calque"><form class="boite" role="dialog" aria-label="' + t + '" id="dem-code" data-v="' + esc(v) + '"><h2>' + t + '</h2><p><strong>' + esc(d.nom + ' · réf. ' + d.id) + '</strong></p><label for="dem-pin">Code ' + qui + '</label>' +
      '<input id="dem-pin" class="champ code" type="password" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" required><div class="actions"><button type="button" class="btn" data-a="dem-fermer">Revenir</button><button type="submit" class="btn plein">Valider</button></div></form></div>';
    $('#dem-pin').focus();
  }
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'dem-code') return;
    e.preventDefault();
    const p = e.target.dataset.v.split('|'), code = $('#dem-pin').value;
    $('#calque').innerHTML = '';
    traiterDemande(p[0], 'demandes.devis', false, { etape: p[1], code: code });
  });
  async function traiterDemande(id, act, forcer, plus) {
    const D = S.dem, d = D.items.find((x) => x.id === id); if (!d) return;
    D.confirm = null; D.occupe[id] = true; rendreListeDemandes();
    try {
      const r = await api(act, Object.assign({ id: id, employe: S.employe, forcer: !!forcer }, plus));
      if (r.complet) { D.suite = { act: act, plus: plus }; ouvrirDemandeComplete(d, r); }
      else if (r.devis) toast(r.avertissements && r.avertissements.length ? r.avertissements[0] : 'Devis à faire : le gérant est prévenu par e-mail');
      else if (plus && plus.etape === 'envoye') toast('Devis noté comme envoyé');
      else if (plus && plus.etape === 'refus') toast('Refus du client noté');
      else if (act === 'demandes.recu' || plus) {
        const tel = '33' + chiffres(d.telephone).slice(1), msg = 'Bonjour ' + d.nom + ', votre réservation ' + d.id + ' est confirmée : retrait ' + JOURS_L[deIso(d.date).getDay()].toLowerCase() + ' ' + Number(d.date.slice(8)) + ' ' + MOIS[Number(d.date.slice(5, 7)) - 1] + ' à ' + hLabel(d.heure) + '. À bientôt chez Salute !';
        $('#calque').innerHTML = '<div class="calque"><div class="boite" role="dialog" aria-label="Réservation enregistrée"><h2>Réservation ' + esc(r.id) + ' enregistrée</h2><p><strong>' + esc(d.nom + ' · ' + libelleDate(d.date) + ' · ' + hLabel(d.heure)) + '</strong></p>' +
          (r.avertissements || []).map((a) => '<p style="color:var(--ambre);font-weight:600">' + esc(a) + '</p>').join('') +
          '<p>Répondez au client pour confirmer.</p><p class="note-rappel" style="font-style:normal">' + esc(msg) + '</p>' +
          '<div class="actions"><button class="btn" data-a="dem-fermer">Fermer</button><a class="btn plein dem-wa" href="https://wa.me/' + tel + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">Ouvrir WhatsApp</a></div></div></div>';
      } else toast('Demande refusée');
    } catch (e) { toast('Non enregistré : ' + e.message); }
    delete D.occupe[id];
    await chargerDemandes(true);
  }
  function ouvrirDemandeComplete(d, r) {
    $('#calque').innerHTML = '<div class="calque"><div class="boite complet-boite" role="alertdialog" aria-labelledby="complet-titre"><div class="complet-tete"><span class="complet-ico">' + SVG(ICONES.alerte, 28) + '</span><div><h2 id="complet-titre">' + hLabel(d.heure) + ' est complet</h2>' +
      '<p>' + esc(libelleDate(d.date)) + ' : déjà <b>' + r.deja + ' réservation' + (r.deja > 1 ? 's' : '') + '</b> (limite : ' + r.seuil + ')</p></div></div><p>Proposez une autre heure au client, ou gardez celle-ci. L’heure se change ensuite dans Réservations › Modifier.</p>' +
      '<div class="actions"><button class="btn" data-a="dem-fermer">Revenir</button><button class="btn garder-rouge" data-a="dem-forcer" data-v="' + d.id + '">Garder ' + hLabel(d.heure) + ' quand même</button></div></div></div>';
  }
  setInterval(() => { if (!document.hidden && S.employe) chargerDemandes(true); }, 2 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.employe) chargerDemandes(true); });

  async function chargerListe() {
    const L = S.liste, p = periode(L.filtre);
    L.charge = true; if (S.vue === 'reservations') rendreListe();
    try { const r = await api('resa.lister', { du: p[0], au: p[1] }); L.items = r.reservations; if (L.filtre === 'passees') L.items.reverse(); }
    catch (e) { toast(e.message); }
    L.charge = false; if (S.vue === 'reservations') rendreListe();
  }

  function rendreReservations() {
    $('#vue').innerHTML = '<div class="entete"><h1>Réservations</h1><button class="btn" data-a="rafraichir" aria-label="Actualiser">Actualiser</button><button class="btn plein" data-a="nouvelle-directe">+ Nouvelle commande</button></div>' +
      '<div class="ligne-flex"><label for="q" class="cache">Rechercher</label><input id="q" class="champ" style="flex:1;min-width:220px;min-height:56px;font-size:18px" placeholder="Nom ou chiffres du téléphone" value="' + esc(S.liste.q) + '" autocomplete="off">' +
      '<div id="filtres" class="ligne-flex"></div></div><div id="liste" class="liste"></div>';
    rendreListe();
  }

  function rendreListe() {
    const L = S.liste;
    const f = $('#filtres'); if (!f) return;
    f.innerHTML = FILTRES.map((x) => '<button class="puce' + (L.filtre === x[0] ? ' on' : '') + '" data-a="filtre" data-v="' + x[0] + '" style="min-height:56px">' + x[1] + '</button>').join('');
    const q = L.q.trim().toLowerCase(), qn = chiffres(q);
    const items = L.items.filter((r) => !q || r.nom.toLowerCase().indexOf(q) >= 0 || (qn && chiffres(r.telephone).indexOf(qn) >= 0));
    if (L.charge && !L.items.length) { $('#liste').innerHTML = '<div class="bientot">Chargement…</div>'; return; }
    if (!items.length) { $('#liste').innerHTML = '<div class="bientot">Aucune réservation sur cette période.</div>'; return; }
    let h = '', jourPrec = '';
    items.forEach((r) => {
      if (r.date !== jourPrec) { h += '<div class="sep-jour">' + esc(libelleDate(r.date)) + '</div>'; jourPrec = r.date; }
      const an = annulee(r), occ = L.occupe[r.id];
      if (occ) {   // en attente de Google : ligne non accessible, roue et texte
        const ret = occ === 'retablir';
        h += '<div class="resa attente" aria-busy="true"><div class="heure">' + hLabel(r.heure) + '</div>' +
          '<div class="infos"><div class="nom">' + esc(r.nom) + ' <span>· ' + esc(r.telephone || 'sans téléphone') + '</span>' + (r.origine === 'midi' ? ' <span class="g-midi"><b class="dem-genre">MIDI</b></span>' : '') + '</div>' +
          '<div class="resume">' + htmlLignes(r, '<span class="sep"> + </span>') + '</div></div>' +
          '<span class="attente-msg' + (ret ? ' vert' : '') + '"><span class="roue' + (ret ? '' : ' rouge') + '" aria-hidden="true"></span>' + (ret ? 'Rétablissement en cours…' : 'Annulation en cours…') + '<small>envoi à Google</small></span></div>';
        return;
      }
      h += '<div class="resa' + (an ? ' annulee' : '') + '">' +
        '<div class="heure">' + hLabel(r.heure) + '</div>' +
        '<div class="infos"><div class="nom">' + esc(r.nom) + ' <span>· ' + esc(r.telephone || 'sans téléphone') + '</span>' + (r.origine === 'midi' ? ' <span class="g-midi"><b class="dem-genre">MIDI</b></span>' : '') + '</div>' +
        '<div class="resume">' + htmlLignes(r, '<span class="sep"> + </span>') + '</div>' +
        '<div class="meta">Réf. ' + esc(r.id) + ' · prise par ' + esc(r.employe) + (r.note ? ' · <b>Note :</b> ' + esc(r.note) : '') + (an && r.annule_par ? ' · annulée par ' + esc(r.annule_par) : '') +
          (L.renvois[r.id] ? ' · <b class="renvoye">e-mail renvoyé à ' + esc(L.renvois[r.id]) + '</b>' : '') + '</div></div>';
      const btnMail = peutRenvoyer() ? '<button class="btn renvoyer" data-a="renvoyer" data-v="' + r.id + '">' + SVG(ICONES.mail, 20) + '<span>Renvoyer</span></button>' : '';
      if (L.confirm === r.id) {
        h += '<span class="question">Annulation à la demande du client ?</span>' +
          '<button class="btn danger" data-a="annuler-oui" data-v="' + r.id + '">Oui</button>' +
          '<button class="btn danger" data-a="annuler-non" data-v="' + r.id + '">Non</button>' +
          '<button class="btn" data-a="annuler-retour">Ne pas annuler</button>';
      } else if (an) {
        h += '<span class="statut st-x">' + esc(r.statut) + '</span><div class="actions-resa">' + btnMail + '<button class="btn" data-a="retablir" data-v="' + r.id + '">Rétablir</button></div>';
      } else {
        h += '<button class="statut ' + (CLS_STATUT[r.statut] || 'st-a') + '" data-a="statut" data-v="' + r.id + '" aria-label="Changer le statut">' + esc(r.statut) + '</button>' +
          '<div class="actions-resa"><button class="btn" data-a="modifier" data-v="' + r.id + '">Modifier</button>' + btnMail +
          '<button class="corbeille grand" data-a="annuler" data-v="' + r.id + '" aria-label="Annuler la réservation">' + SVG(ICONES.corbeille, 24) + '</button></div>';
      }
      h += '</div>';
    });
    $('#liste').innerHTML = h;
  }

  /** Annulation ou rétablissement : la ligne reste bloquée jusqu'à la réponse de Google et la liste rechargée.
      En cas d'échec, elle reprend son état d'avant. */
  async function actionResa(id, act, donnees, okMsg) {
    const L = S.liste;
    L.occupe[id] = act === 'resa.retablir' ? 'retablir' : 'annuler'; rendreListe();
    let ok = false;
    try {
      const r = await api(act, Object.assign({ id: id, employe: S.employe }, donnees || {}));
      ok = true;
      if (okMsg) toast(okMsg + ((r.avertissements || []).length ? ' · ' + r.avertissements.join(' · ') : ''));
    } catch (e) { toast('Non enregistré : réessayez · ' + e.message); }
    if (ok) await chargerListe();
    delete L.occupe[id]; rendreListe();
  }

  function ouvrirModification(id) {
    const r = S.liste.items.find((x) => x.id === id);
    if (!r) return;
    const c = commandeVide();
    c.editId = r.id; c.orig = { date: r.date, heure: r.heure };
    c.onglet = 'panier'; c.tel = chiffres(r.telephone); c.sansTel = !c.tel; c.nom = r.nom; c.client = null;
    c.date = r.date; c.autreDate = r.date > decale(6); c.heure = r.heure; c.note = r.note || '';
    c.panier = r.lignes.map((l) => ({ id: c.nid++, famille_id: l.famille_id, type: l.type, quantite: Number(l.quantite), unite: l.unite, options: l.options || [] }));
    S.cmd = c; S.vue = 'nouvelle'; rendre(); chargerCompte(r.date);
  }

  /* ---------------- Étape 2 : Production ---------------- */
  function qteTexte(unites) {
    return Object.keys(unites).map((u) => unites[u] + ' ' + uniteAff(unites[u], u)).join(' + ');
  }
  async function chargerProd() {
    const P = S.prod; if (!P.date) P.date = decale(0);
    P.charge = true; if (S.vue === 'production') rendreProd();
    try { P.data = await api('production', { date: P.date }); } catch (e) { toast(e.message); }
    P.charge = false; if (S.vue === 'production') rendreProd();
  }
  function rendreProduction() {
    $('#vue').innerHTML = '<div class="entete"><h1>À préparer</h1><span class="info" id="prod-info"></span><button class="btn" data-a="rafraichir">Actualiser</button></div>' +
      '<div class="grille g7" id="prod-jours"></div><div class="corps"><section class="prod-blocs" id="prod-blocs"></section><aside class="recap" id="prod-retraits"></aside></div>';
    rendreProd();
  }
  function rendreProd() {
    const P = S.prod, D = P.data;
    if (!$('#prod-jours')) return;
    const jours = []; for (let i = 0; i < 7; i++) jours.push(decale(i));
    $('#prod-jours').innerHTML = jours.map((d, i) => {
      const dd = deIso(d), n = D && D.jours ? (D.jours[d] || 0) : '';
      return '<button class="puce jour' + (P.date === d ? ' on' : '') + (n ? ' avec-resa' : '') + '" data-a="prod-jour" data-v="' + d + '"><b>' + (i === 0 ? "Aujourd'hui" : i === 1 ? 'Demain' : JOURS_L[dd.getDay()]) + '</b><span>' + dd.getDate() + ' ' + MOIS[dd.getMonth()] + (n ? ' · ' + n + ' rés.' : '') + '</span></button>';
    }).join('');
    if (!D) { $('#prod-blocs').innerHTML = '<div class="bientot">Chargement…</div>'; $('#prod-retraits').innerHTML = ''; return; }
    $('#prod-info').textContent = D.retraits.length + ' réservation' + (D.retraits.length > 1 ? 's' : '') + ' · ' + libelleDate(P.date) + (P.charge ? ' · actualisation…' : '');
    $('#prod-blocs').innerHTML = D.blocs.length ? D.blocs.map((b) =>
      '<div class="bloc"><div class="bloc-tete" style="background:' + esc(b.fond) + ';color:' + esc(b.texte) + '"><span>' + esc(b.nom) + '</span><span>' + esc(qteTexte(b.total)) + '</span></div>' +
      b.lignes.map((l) => '<div class="bloc-ligne"><span>' + esc(l.type) + (l.options ? '<small> · ' + esc(l.options) + '</small>' : '') + '</span><b>' + esc(qteTexte(l.unites)) + '</b></div>').join('') + '</div>'
    ).join('') : '<div class="bientot">Rien à préparer ce jour-là.</div>';
    $('#prod-retraits').innerHTML = '<h2>Retraits de la journée</h2><div class="lignes">' + (D.retraits.length ? D.retraits.map((r) =>
      '<button class="retrait" data-a="voir-resa" data-v="' + esc(r.nom) + '"><span class="h">' + hLabel(r.heure) + '</span><span class="t"><b>' + esc(r.nom) + '</b><span class="lignes-prod">' + htmlLignes(r, '') + '</span>' + (r.note ? '<span class="note-prod">Note : ' + esc(r.note) + '</span>' : '') + '</span><span class="statut mini ' + (CLS_STATUT[r.statut] || 'st-a') + '">' + esc(r.statut) + '</span></button>').join('')
      : '<div class="etiquette">Aucun retrait.</div>') + '</div>';
  }

  setInterval(() => {
    if (document.hidden || !S.donnees) return;
    if (S.vue === 'production') chargerProd();
    else if (S.vue === 'reservations' && !S.liste.confirm && !Object.keys(S.liste.occupe).length) chargerListe();
  }, 60000);


  /* ---------------- Étape 3 : Clients (Gérant) ---------------- */
  const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
  S.cli = { items: [], charge: false, q: '', tri: 'fid', sel: null, fiche: null, ficheCharge: false, modal: null, form: {}, imp: null, bandeauVu: false, info: '' };

  function dateCourte(dIso) { if (!dIso) return '—'; const d = deIso(dIso); return d.getDate() + ' ' + MOIS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); }

  async function chargerClients() {
    const C = S.cli; C.charge = true;
    try { const r = await api('clients.lister', { employe: S.employe, code: S.acces.code }); C.items = r.clients; }
    catch (e) { toast(e.message); }
    C.charge = false;
    if (!C.sel && C.items.length) C.sel = triClients()[0] ? triClients()[0].id : null;
    if (S.vue === 'clients') { rendreClientsListe(); if (C.sel && (!C.fiche || C.fiche.client.id !== C.sel)) chargerFiche(C.sel); }
  }
  async function chargerFiche(id) {
    const C = S.cli; C.sel = id; C.ficheCharge = true; rendreClientsListe(); rendreFiche();
    try { const r = await api('clients.fiche', { employe: S.employe, code: S.acces.code, id: id }); if (C.sel === id) C.fiche = r; }
    catch (e) { toast(e.message); }
    C.ficheCharge = false; if (S.vue === 'clients') rendreFiche();
  }
  function triClients() {
    const C = S.cli, q = C.q.trim().toLowerCase(), qn = chiffres(q);
    const l = C.items.filter((c) => (!C.effaces || c.aEffacer) && (!q || c.nom.toLowerCase().indexOf(q) >= 0 || (qn && chiffres(c.telephone).indexOf(qn) >= 0)));
    return l.sort((a, b) => C.tri === 'fid' ? b.r - a.r || a.nom.localeCompare(b.nom) : C.tri === 'rec' ? (b.derniere || b.cree_le).localeCompare(a.derniere || a.cree_le) : a.nom.localeCompare(b.nom, 'fr'));
  }

  function rendreClients() {
    $('#vue').innerHTML = '<div class="entete"><h1>Clients <span class="info" id="cli-nb"></span></h1>' +
      '<button class="btn plein" data-a="cli-nouveau">+ Nouveau client</button><button class="btn" data-a="cli-importer">Importer un fichier</button></div>' +
      '<div id="cli-bandeau"></div>' +
      '<div class="corps"><section class="cli-col"><div class="ligne-flex"><label for="cq" class="cache">Rechercher un client</label>' +
      '<input id="cq" class="champ" style="flex:1;min-width:160px;min-height:56px;font-size:18px" placeholder="Nom ou téléphone" value="' + esc(S.cli.q) + '" autocomplete="off"><div id="cli-tris" class="ligne-flex"></div></div>' +
      '<div class="cli-entetes"><span style="flex:1">Client</span><span>Réserv.</span><span>Annul.</span><span style="width:96px">Dernière</span></div>' +
      '<div id="cli-liste" class="liste"></div></section><aside class="fiche" id="cli-fiche"></aside></div>';
    rendreClientsListe(); rendreFiche();
  }

  function rendreClientsListe() {
    const C = S.cli;
    if (!$('#cli-liste')) return;
    $('#cli-nb').textContent = C.items.length ? '· ' + C.items.length + ' fiche' + (C.items.length > 1 ? 's' : '') : '';
    $('#cli-tris').innerHTML = [['fid', 'Plus fidèles'], ['rec', 'Récents'], ['az', 'A–Z']].map((t) => '<button class="puce' + (C.tri === t[0] ? ' on' : '') + '" style="min-height:56px" data-a="cli-tri" data-v="' + t[0] + '">' + t[1] + '</button>').join('') +
      (C.effaces ? '<button class="puce on" style="min-height:56px;background:var(--ambre);border-color:var(--ambre)" data-a="cli-effaces-off">Effacements proches ✕</button>' : '');
    const bientot = C.items.filter((c) => c.aEffacer);
    $('#cli-bandeau').innerHTML = (C.info ? '<div class="info-ok" role="status">' + esc(C.info) + '</div>' : '') +
      (bientot.length && !C.bandeauVu ? '<div class="bandeau-ligne" role="status"><span><strong>' + bientot.length + ' client' + (bientot.length > 1 ? 's seront effacés' : ' sera effacé') + ' dans les 30 jours</strong> (aucune réservation depuis 11 mois) : ' +
        esc(bientot.slice(0, 3).map((c) => c.nom).join(', ')) + (bientot.length > 3 ? '…' : '') + '</span><button class="btn" data-a="cli-voir-effaces">Voir la liste</button><button class="btn" data-a="cli-bandeau-ok">OK</button></div>' : '');
    const l = triClients();
    $('#cli-liste').innerHTML = C.charge && !C.items.length ? '<div class="bientot">Chargement…</div>' : (l.length ? l.map((c) =>
      '<button class="cli-ligne' + (c.id === C.sel ? ' on' : '') + '" data-a="cli-choisir" data-v="' + c.id + '">' +
      '<span class="n"><b>' + esc(c.nom) + (c.aEffacer ? ' <em>effacement proche</em>' : '') + '</b><span>' + esc(c.telephone) + '</span></span>' +
      '<span class="c">' + c.r + '</span><span class="c' + (c.ac + c.ab ? ' rouge' : ' gris') + '">' + (c.ac + c.ab) + '</span><span class="d">' + dateCourte(c.derniere) + '</span></button>').join('')
      : '<div class="bientot">Aucun client.</div>');
  }

  function rendreFiche() {
    const C = S.cli, el = $('#cli-fiche');
    if (!el) return;
    const F = C.fiche;
    if (!C.sel) { el.innerHTML = '<div class="bientot">Choisissez un client.</div>'; return; }
    if (!F || F.client.id !== C.sel) { el.innerHTML = '<div class="bientot">Chargement…</div>'; return; }
    const c = F.client, item = C.items.find((x) => x.id === c.id) || { r: 0, ac: 0, ab: 0, derniere: '' };
    const ST = { 'À préparer': 'st-a', 'Prête': 'st-p', 'Retirée': 'st-r', 'Annulée · client': 'st-ac', 'Annulée · boutique': 'st-r' };
    el.innerHTML = '<div class="ligne-flex" style="align-items:flex-start"><div style="flex:1;min-width:0"><h2>' + esc(c.nom) + '</h2><div class="etiquette" style="font-weight:500">' + esc(c.telephone) + ' · client depuis ' + dateCourte(c.cree_le) + '</div>' +
      (c.note ? '<div class="note-client">' + esc(c.note) + '</div>' : '') + '</div><button class="btn plein" data-a="cli-reserver">Réserver</button></div>' +
      '<div class="tuiles"><div><b>' + item.r + '</b><span>réservations</span></div><div><b>' + (item.ac + item.ab) + '</b><span>annulations, dont ' + item.ac + ' à sa demande</span></div>' +
      '<div><b>' + F.personnes + '</b><span>personnes (plateaux)</span></div><div><b class="petit">' + dateCourte(item.derniere) + '</b><span>dernière réservation</span></div></div>' +
      '<div class="etiquette">Produits réservés (total, hors annulations)</div><div class="tab">' + (F.produits.length ? F.produits.map((p) =>
        '<div class="tab-l"><span>' + esc(p.type) + '<small> · ' + esc(p.famille) + '</small></span><small>' + p.fois + ' fois</small><b>' + p.quantite + ' ' + esc(uniteAff(p.quantite, p.unite)) + '</b></div>').join('') : '<div class="etiquette" style="font-weight:500">Aucun produit pour l’instant.</div>') + '</div>' +
      '<div class="etiquette">Historique</div><div class="tab">' + (F.historique.length ? F.historique.map((h) =>
        '<div class="tab-l"><span class="hd">' + dateCourte(h.date) + '</span><span>' + esc(h.resume) + '</span><span class="statut mini ' + (ST[h.statut] || 'st-r') + '">' + esc(h.statut) + '</span></div>').join('') : '<div class="etiquette" style="font-weight:500">Aucune réservation.</div>') + '</div>' +
      '<div class="ligne-flex" style="margin-top:auto;padding-top:6px"><button class="btn" style="flex:1" data-a="cli-modifier">Modifier la fiche</button><button class="btn doux-danger" style="flex:1" data-a="cli-effacer">Effacer le client</button></div>';
  }

  /* Fenêtres : nouveau / modifier / effacer / importer */
  function fenetre(html) { $('#calque').innerHTML = '<div class="calque"><div class="boite" role="dialog">' + html + '</div></div>'; }
  function fermer() { $('#calque').innerHTML = ''; S.cli.modal = null; S.cli.imp = null; }
  function ouvrirFormClient(modif) {
    const C = S.cli, c = modif && C.fiche ? C.fiche.client : { nom: '', telephone: '', note: '' };
    C.modal = modif ? 'modifier' : 'nouveau';
    fenetre('<h2>' + (modif ? 'Modifier la fiche' : 'Nouveau client') + '</h2>' +
      '<label for="f-nom" class="etiquette">Nom</label><input id="f-nom" class="champ" value="' + esc(c.nom) + '" autocomplete="off">' +
      '<label for="f-tel" class="etiquette">Téléphone</label><input id="f-tel" class="champ" inputmode="numeric" value="' + esc(c.telephone) + '" autocomplete="off" placeholder="06 00 00 00 00">' +
      '<label for="f-note" class="etiquette">Note (facultatif)</label><input id="f-note" class="champ" value="' + esc(c.note) + '" autocomplete="off" placeholder="Allergie, préférence…">' +
      '<div class="manque" id="f-err"></div><div class="actions"><button class="btn" data-a="cli-fermer">Annuler</button><button class="btn plein" data-a="cli-enregistrer">Enregistrer</button></div>');
  }
  async function enregistrerClient() {
    const C = S.cli;
    const d = { employe: S.employe, code: S.acces.code, nom: $('#f-nom').value, telephone: $('#f-tel').value, note: $('#f-note').value };
    if (C.modal === 'modifier') d.id = C.fiche.client.id;
    try {
      const r = await api('clients.enregistrer', d); syncClients();
      fermer(); C.info = d.nom.trim() + (d.id ? ' : fiche mise à jour' : ' ajouté(e) à la liste'); C.sel = r.id; C.fiche = null;
      await chargerClients(); chargerFiche(r.id);
    } catch (e) { $('#f-err').textContent = e.message; }
  }
  function demanderEffacement() {
    const c = S.cli.fiche.client;
    S.cli.modal = 'effacer';
    fenetre('<h2>Effacer ' + esc(c.nom) + ' ?</h2><p>La fiche est supprimée. Ses anciennes réservations restent dans les statistiques sous le nom « Client effacé », sans nom ni téléphone.</p>' +
      '<div class="manque" id="f-err"></div><div class="actions"><button class="btn" data-a="cli-fermer">Non</button><button class="btn danger" data-a="cli-effacer-oui">Oui, effacer</button></div>');
  }
  async function effacerClient() {
    const C = S.cli, c = C.fiche.client;
    try { await api('clients.effacer', { employe: S.employe, code: S.acces.code, id: c.id }); syncClients(); fermer(); C.info = c.nom + ' a été effacé(e)'; C.sel = null; C.fiche = null; chargerClients(); }
    catch (e) { $('#f-err').textContent = e.message; }
  }

  /* Import : Excel ou CSV, 2 colonnes (nom, téléphone), sans en-tête */
  function normTel(v) {
    let t = chiffres(v);
    if (t.indexOf('0033') === 0) t = '0' + t.slice(4);
    else if (t.indexOf('33') === 0 && t.length === 11) t = '0' + t.slice(2);
    if (t.length === 9) t = '0' + t; // Excel efface souvent le 0 du début
    return t;
  }
  function lireCsv(texte) {
    const lignes = texte.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    const sep = [';', '\t', ','].find((s) => lignes.length && lignes[0].indexOf(s) >= 0) || ';';
    return lignes.map((l) => l.split(sep).map((x) => x.trim().replace(/^"(.*)"$/, '$1')));
  }
  function chargerScript(url) {
    return new Promise((ok, ko) => { if (window.XLSX) return ok(); const s = document.createElement('script'); s.src = url; s.onload = () => ok(); s.onerror = () => ko(new Error('Lecture Excel indisponible (connexion ?) : enregistrez le fichier en CSV')); document.head.appendChild(s); });
  }
  async function lireFichier(f) {
    if (/\.(csv|txt)$/i.test(f.name)) {
      const buf = await f.arrayBuffer();
      let txt = new TextDecoder('utf-8').decode(buf);
      if (txt.indexOf('�') >= 0) txt = new TextDecoder('windows-1252').decode(buf);
      return lireCsv(txt);
    }
    await chargerScript(XLSX_URL);
    const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array' });
    return window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
  }
  function ouvrirImport() {
    S.cli.modal = 'importer'; S.cli.imp = null;
    fenetre('<h2>Importer des clients</h2><label class="depot"><input type="file" id="f-fichier" accept=".xlsx,.xls,.csv,.txt" class="cache"><b>Choisir un fichier</b><span>Excel (.xlsx) ou CSV · colonne A = nom, colonne B = téléphone, sans en-tête</span></label>' +
      '<div id="imp-apercu"></div><div class="manque" id="f-err"></div><div class="actions"><button class="btn" data-a="cli-fermer">Annuler</button><button class="btn plein" id="imp-ok" data-a="cli-import-ok" disabled style="opacity:.5">Importer</button></div>');
  }
  async function analyserImport(f) {
    $('#imp-apercu').innerHTML = '<p>Lecture de ' + esc(f.name) + '…</p>';
    try {
      const lignes = await lireFichier(f);
      const valides = [], invalides = [];
      lignes.forEach((l, i) => {
        const nom = String(l[0] || '').trim(), tel = normTel(l[1]);
        if (!nom && !tel) return;
        if (i === 0 && !/\d/.test(String(l[1] || ''))) return; // en-tête éventuel
        if (nom && tel.length === 10) valides.push({ nom: nom, telephone: tel }); else invalides.push(nom || String(l[1] || ''));
      });
      S.cli.imp = valides;
      $('#imp-apercu').innerHTML = '<div class="resume-imp"><b>' + esc(f.name) + '</b><br><strong>' + valides.length + ' client' + (valides.length > 1 ? 's' : '') + ' lisible' + (valides.length > 1 ? 's' : '') + '</strong>' +
        (valides.length ? ' — par exemple ' + esc(valides.slice(0, 2).map((v) => v.nom + ' (' + parDeux(v.telephone) + ')').join(', ')) : '') +
        (invalides.length ? '<br>' + invalides.length + ' ligne' + (invalides.length > 1 ? 's ignorées' : ' ignorée') + ' (nom ou numéro manquant) : ' + esc(invalides.slice(0, 3).join(', ')) + (invalides.length > 3 ? '…' : '') : '') +
        '<br>Les numéros déjà présents dans la liste seront ignorés.</div>';
      const b = $('#imp-ok'); if (valides.length) { b.disabled = false; b.style.opacity = 1; }
    } catch (e) { $('#imp-apercu').innerHTML = ''; $('#f-err').textContent = e.message; }
  }
  async function confirmerImport() {
    const C = S.cli; if (!C.imp || !C.imp.length) return;
    const b = $('#imp-ok'); b.disabled = true; b.textContent = 'Import…';
    try {
      const r = await api('clients.importer', { employe: S.employe, code: S.acces.code, clients: C.imp }); syncClients();
      fermer(); C.info = r.ajoutes + ' client' + (r.ajoutes > 1 ? 's importés' : ' importé') + (r.doublons ? ' · ' + r.doublons + ' déjà présent' + (r.doublons > 1 ? 's' : '') + ' ignoré' + (r.doublons > 1 ? 's' : '') : '') + (r.invalides ? ' · ' + r.invalides + ' invalide(s)' : '');
      chargerClients();
    } catch (e) { $('#f-err').textContent = e.message; b.disabled = false; b.textContent = 'Importer'; }
  }
  document.addEventListener('change', (e) => { if (e.target.id === 'f-fichier' && e.target.files[0]) analyserImport(e.target.files[0]); });


  /* ---------------- Étape 4 : verrou par code ---------------- */
  S.acces = null;   // { ecran, code, nom, niveau } tant que l'écran protégé est ouvert
  S.verrou = null;  // état de la fenêtre de code
  const ECRANS = {
    clients: { titre: 'Clients', qui: 'Code du Gérant (ou d’un Intervenant autorisé)' },
    catalogue: { titre: 'Catalogue', qui: 'Code d’un Intervenant ou du Gérant' },
    reglages: { titre: 'Réglages', qui: 'Code du Gérant' }
  };

  function ouvrirVerrou(ecran) {
    S.verrou = { ecran: ecran, mode: 'code', saisie: '', premier: null, nouveau: '', msg: '', msgOk: false };
    $('#vue').innerHTML = '<div class="entete"><h1>' + ECRANS[ecran].titre + '</h1></div><div class="bientot">' + SVG('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 48) + '<div>Écran protégé par un code.</div></div>';
    rendreVerrou();
  }

  function rendreVerrou() {
    const V = S.verrou; if (!V) return;
    const E = ECRANS[V.ecran];
    const sansCode = S.donnees.employes.filter((e) => e.aCode === false);
    let titre = E.titre + ' protégé', sous = E.qui, corps = '';
    if (V.mode === 'premier-choix') {
      titre = 'Première connexion'; sous = 'Qui choisit son code ?';
      corps = '<div class="grille g3" style="width:100%">' + sansCode.map((e) => '<button class="puce" style="min-height:64px" data-a="v-premier" data-v="' + esc(e.nom) + '">' + esc(e.nom) + '<br><small>' + esc(e.niveau) + '</small></button>').join('') + '</div>';
    } else {
      if (V.mode === 'premier-code') { titre = V.premier + ' : choisissez votre code'; sous = '4 chiffres, à garder pour vous'; }
      if (V.mode === 'premier-confirm') { titre = 'Confirmez le code'; sous = 'Tapez-le une seconde fois'; }
      corps = '<div class="points" id="v-points">' + pointsHtml(V.saisie.length) + '</div>' +
        '<div class="clavier pin">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => '<button data-a="v-touche" data-v="' + k + '" aria-label="' + (k === '⌫' ? 'Effacer un chiffre' : k === 'C' ? 'Tout effacer' : k) + '">' + k + '</button>').join('') + '</div>';
    }
    $('#calque').innerHTML = '<div class="calque verrou"><div class="boite" role="dialog" aria-label="Code d’accès" style="align-items:center;width:min(420px,100%)">' +
      SVG('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 34) +
      '<h2 style="text-align:center">' + esc(titre) + '</h2><p style="text-align:center;color:var(--doux)">' + esc(sous) + '</p>' + corps +
      '<div class="manque" id="v-msg" style="text-align:center;' + (V.msgOk ? 'color:var(--vert)' : '') + '">' + esc(V.msg) + '</div>' +
      '<div class="actions" style="width:100%"><button class="btn" data-a="v-retour">Retour</button>' +
      (V.mode === 'code' ? (sansCode.length ? '<button class="btn" data-a="v-premier-choix">Première connexion</button>' : '') + '<button class="btn" data-a="v-oublie">Code oublié ?</button>' : '') +
      '</div></div></div>';
  }
  function pointsHtml(n) { return [0, 1, 2, 3].map((i) => '<span class="' + (i < n ? 'plein' : '') + '"></span>').join(''); }
  /** Pendant la vérification : points qui s'animent, clavier grisé, message avec roue. */
  function verifVerrou(oui, texte) {
    const b = $('#calque .verrou .boite'); if (!b) return;
    b.classList.toggle('verif', !!oui);
    b.querySelectorAll('.clavier button, .actions button').forEach((x) => { x.disabled = !!oui; });
    const m = $('#v-msg');
    if (m) { if (oui) { m.innerHTML = '<span class="roue" aria-hidden="true"></span>' + esc(texte || 'Vérification du code…'); m.style.color = 'var(--vert)'; } }
    if (S.verrou) S.verrou.occupe = !!oui;
  }
  function msgVerrou(t, ok) { const V = S.verrou; V.msg = t; V.msgOk = !!ok; const m = $('#v-msg'); if (m) { m.textContent = t; m.style.color = ok ? 'var(--vert)' : ''; } }

  async function toucheVerrou(k) {
    const V = S.verrou; if (!V || V.occupe) return;
    if (k === '⌫') V.saisie = V.saisie.slice(0, -1); else if (k === 'C') V.saisie = ''; else if (V.saisie.length < 4) V.saisie += k;
    $('#v-points').innerHTML = pointsHtml(V.saisie.length);
    if (V.saisie.length < 4) return;
    const code = V.saisie;
    if (V.mode === 'premier-code') { V.nouveau = code; V.saisie = ''; V.mode = 'premier-confirm'; V.msg = ''; rendreVerrou(); return; }
    if (V.mode === 'premier-confirm') {
      if (code !== V.nouveau) { V.saisie = ''; V.mode = 'premier-code'; V.msg = 'Les deux codes sont différents, recommencez.'; rendreVerrou(); return; }
      verifVerrou(true, 'Enregistrement du code…');
      try {
        await api('code.premier', { nom: V.premier, nouveau: code });
        const e = S.donnees.employes.find((x) => x.nom === V.premier); if (e) e.aCode = true;
        V.mode = 'code'; V.saisie = ''; V.occupe = false; V.msg = 'Code enregistré. Tapez-le pour entrer.'; V.msgOk = true; rendreVerrou();
      } catch (e) { V.occupe = false; V.saisie = ''; V.mode = 'premier-code'; V.msg = e.message; rendreVerrou(); }
      return;
    }
    verifVerrou(true, 'Vérification du code…');
    try {
      const r = await api('code.verifier', { code: code, ecran: V.ecran });
      S.acces = { ecran: V.ecran, code: code, nom: r.nom, niveau: r.niveau };
      S.verrou = null; $('#calque').innerHTML = '';
      rendreEcranProtege();
    } catch (e) {
      verifVerrou(false); V.saisie = ''; $('#v-points').innerHTML = pointsHtml(0); msgVerrou(e.message);
      const p = $('#v-points'); p.classList.remove('secoue'); void p.offsetWidth; p.classList.add('secoue');
      if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    }
  }

  function accesOk(ecran) { return S.acces && S.acces.ecran === ecran; }
  function rendreEcranProtege() {
    if (S.vue === 'clients') { rendreClients(); chargerClients(); }
    else if (S.vue === 'catalogue') rendreCatalogue();
    else if (S.vue === 'reglages') { rendreReglages(); chargerReglages(); }
  }

  /* ---------------- Étape 4 : Catalogue ---------------- */
  const PALETTE = [['#F3E3C3', '#6B4A0E'], ['#F6D5CC', '#7A2614'], ['#EFE6CF', '#5E4A16'], ['#F5D9E4', '#7A2448'], ['#D6E6F3', '#17466E'], ['#E5DAF0', '#4A2A6E'], ['#D7EBDF', '#1E5C45'], ['#E6E2DA', '#3E3B36']];
  S.cat = null;
  let catTimer = null;

  function rendreCatalogue() {
    if (!S.cat) S.cat = { familles: JSON.parse(JSON.stringify(S.donnees.familles)), sel: S.donnees.familles[0] ? S.donnees.familles[0].id : null, etat: '', ajout: null };
    $('#vue').innerHTML = '<div class="entete"><h1>Catalogue</h1><span class="info" id="cat-etat"></span><span class="info">Ouvert par <strong style="color:var(--encre)">' + esc(S.acces.nom) + '</strong></span></div>' +
      '<div class="corps"><aside class="cat-familles" id="cat-familles"></aside><section class="travail" id="cat-detail"></section></div>';
    rendreCatFamilles(); rendreCatDetail(); majEtatCat();
  }
  function famCat() { return S.cat.familles.find((f) => f.id === S.cat.sel); }
  function majEtatCat() { const e = $('#cat-etat'); if (e) { e.textContent = S.cat.etat; e.style.color = /Erreur|Non/.test(S.cat.etat) ? 'var(--rouge-f)' : 'var(--vert)'; } }

  function rendreCatFamilles() {
    const C = S.cat;
    $('#cat-familles').innerHTML = '<div class="etiquette">Familles</div>' + C.familles.map((f) =>
      '<button class="cat-fam' + (f.id === C.sel ? ' on' : '') + '" data-a="cat-fam" data-v="' + f.id + '"><span class="pastille" style="background:' + esc(f.fond) + ';border-color:' + esc(f.texte) + '"></span><span class="n">' + esc(f.nom) + '</span><span class="c">' + f.types.length + ' type' + (f.types.length > 1 ? 's' : '') + '</span></button>').join('') +
      '<button class="btn pointille" data-a="cat-fam-ajout">+ Nouvelle famille</button>';
  }

  function puces(liste, action, extra, peutRetirer) {
    return liste.map((x, j) => '<span class="puce-x">' + esc(x) + (peutRetirer === false ? '' : '<button data-a="' + action + '" data-v="' + j + '"' + (extra || '') + ' aria-label="Retirer ' + esc(x) + '">' + SVG('<path d="M6 6l12 12M18 6L6 18"/>', 16) + '</button>') + '</span>').join('');
  }
  function ajoutInline(cle, placeholder, type) {
    const A = S.cat.ajout;
    if (A && A.cle === cle) return '<input id="cat-ajout" class="champ petit" ' + (type === 'n' ? 'inputmode="numeric" type="number" min="1"' : '') + ' placeholder="' + esc(placeholder) + '" autocomplete="off"><button class="btn plein" data-a="cat-ajout-ok">OK</button>';
    return '<button class="btn pointille" data-a="cat-ajout" data-v="' + cle + '">+ ' + esc(placeholder) + '</button>';
  }

  function rendreCatDetail() {
    const f = famCat(), el = $('#cat-detail');
    if (!f) { el.innerHTML = '<div class="bientot">Ajoutez une famille pour commencer.</div>'; return; }
    const defil = el.dataset.fam === f.id ? el.scrollTop : 0; el.dataset.fam = f.id;
    el.innerHTML =
      '<div class="ligne-flex"><label for="cat-nom" class="cache">Nom de la famille</label><input id="cat-nom" class="champ titre" value="' + esc(f.nom) + '" autocomplete="off">' +
      '<button class="btn doux-danger" data-a="cat-fam-suppr">Supprimer la famille</button></div>' +
      '<div class="ligne-flex"><span class="etiquette">Couleur</span>' + PALETTE.map((p, i) => '<button class="couleur' + (p[0] === f.fond ? ' on' : '') + '" data-a="cat-couleur" data-v="' + i + '" style="background:' + p[0] + ';color:' + p[1] + '" aria-label="Couleur ' + (i + 1) + '">Aa</button>').join('') + '</div>' +
      '<div class="etiquette">Types de produit · options : plusieurs choix possibles à la commande (garnitures…)</div>' +
      '<div class="cat-types">' + f.types.map((t, i) =>
        '<div class="cat-type"><div class="ligne-flex"><label class="cache" for="ct-' + i + '">Nom du type</label><input id="ct-' + i + '" class="champ moyen cat-type-nom" data-i="' + i + '" value="' + esc(t.nom) + '" autocomplete="off">' +
        '<button class="mini-btn" data-a="cat-type-haut" data-v="' + i + '" aria-label="Monter"' + (i === 0 ? ' disabled' : '') + '>' + SVG('<path d="M12 19V5M5 12l7-7 7 7"/>', 20) + '</button>' +
        '<button class="mini-btn" data-a="cat-type-bas" data-v="' + i + '" aria-label="Descendre"' + (i === f.types.length - 1 ? ' disabled' : '') + '>' + SVG('<path d="M12 5v14M5 12l7 7 7-7"/>', 20) + '</button>' +
        '<button class="corbeille" data-a="cat-type-suppr" data-v="' + i + '" aria-label="Supprimer le type">' + SVG(ICONES.corbeille, 22) + '</button></div>' +
        '<div class="ligne-flex qte-def"><span class="etiquette">Quantité proposée</span>' +
          '<button class="mini-btn" data-a="cat-qd" data-v="' + i + '|-1" aria-label="Moins"' + (qteDefaut(f, t) <= 1 ? ' disabled' : '') + '>−</button>' +
          '<b class="qd-val">' + qteDefaut(f, t) + '</b>' +
          '<button class="mini-btn" data-a="cat-qd" data-v="' + i + '|1" aria-label="Plus">+</button>' +
          '<span class="qd-unite">' + esc(uniteAff(qteDefaut(f, t), f.unites[0] || '')) + (Number(t.qte) > 0 ? '' : ' · automatique') + '</span></div>' +
        '<div class="ligne-flex options">' + puces(t.options, 'cat-opt-suppr', ' data-i="' + i + '"') + ajoutInline('opt-' + i, 'option') + '</div></div>').join('') + '</div>' +
      '<div class="ligne-flex">' + ajoutInline('type', 'type de produit') + '</div>' +
      '<div class="grille-2"><div><div class="etiquette">Unités proposées (au moins une)</div><div class="ligne-flex">' + puces(f.unites, 'cat-unite-suppr', '', f.unites.length > 1) + ajoutInline('unite', 'unité') + '</div></div>' +
      '<div><div class="etiquette">Raccourcis de quantité</div><div class="ligne-flex">' + puces(f.raccourcis.map(String), 'cat-racc-suppr') + ajoutInline('racc', 'nombre', 'n') + '</div></div></div>' +
      '<div><div class="etiquette">Saisie de la quantité dans « Nouvelle commande »</div><div class="ligne-flex">' +
        [['normale', 'Normale', '− / + et raccourcis'], ['clavier', 'Clavier', 'pavé numérique']].map((m) =>
          '<button class="puce saisie-choix' + ((f.saisie || 'normale') === m[0] ? ' on' : '') + '" data-a="cat-saisie" data-v="' + m[0] + '" aria-pressed="' + ((f.saisie || 'normale') === m[0]) + '"><b>' + m[1] + '</b><span>' + m[2] + '</span></button>').join('') + '</div></div>' +
      '<div class="etiquette" style="font-weight:500">Chaque changement est enregistré automatiquement. Les réservations déjà prises gardent leurs produits et unités.</div>';
    el.scrollTop = defil;
    const a = $('#cat-ajout'); if (a) a.focus({ preventScroll: true });
  }

  /** Fenêtre « Clavier » : options en haut, clavier numérique au milieu, unités en bas, Annuler / Confirmer. */
  function htmlModalQte() {
    const c = S.cmd, f = famille(c.fam), p = c.pend;
    const t = f.types.find((x) => x.nom === p.type) || { options: [] };
    const detail = (p.qte || 0) + ' ' + uniteAff(p.qte || 0, UNITE_P(f, p)) + (p.opts.length ? ' · ' + p.opts.join(', ') : '');
    return '<div class="calque" id="calque-qte"><div class="boite modal-qte" role="dialog" aria-modal="true" aria-label="Quantité : ' + esc(p.type) + '">' +
      '<div class="mq-titre" style="color:' + esc(f.texte) + '"><span class="mq-fam" style="background:' + esc(f.fond) + '">' + esc(f.nom) + '</span><b>' + esc(p.type) + '</b></div>' +
      (t.options.length
        ? '<div class="mq-zone"><span class="etiquette">Option (une seule)</span><div class="ligne-flex" role="radiogroup">' + t.options.map((o, i) => '<button class="puce' + (p.opts.indexOf(o) >= 0 ? ' on' : '') + '" role="radio" data-a="option" data-v="' + i + '" aria-checked="' + (p.opts.indexOf(o) >= 0) + '">' + esc(o) + '</button>').join('') + '</div></div>'
        : '') +
      '<div class="pq-milieu"><div class="pq-affichage" style="background:' + esc(f.fond) + ';color:' + esc(f.texte) + '" aria-live="polite"><em>Commande :</em><b class="' + (p.qte ? '' : 'zero') + '">' + (p.qte || 0) + '</b><span>' + esc(uniteAff(p.qte || 0, UNITE_P(f, p))) + '</span></div>' +
        '<div class="clavier pq">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) =>
          '<button data-a="pq" data-v="' + k + '"' + (k === 'C' ? ' aria-label="Remettre à zéro" class="fn"' : (k === '⌫' ? ' aria-label="Effacer le dernier chiffre" class="fn"' : '')) + '>' + k + '</button>').join('') + '</div></div>' +
      '<div class="mq-zone"><span class="etiquette">Unité</span><div class="ligne-flex">' + f.unites.map((u, i) => '<button class="puce' + (p.unite === i ? ' on' : '') + '" data-a="unite" data-v="' + i + '" aria-pressed="' + (p.unite === i) + '">' + esc(u) + '</button>').join('') + '</div></div>' +
      '<div class="actions"><button class="btn" data-a="mq-annuler">Annuler</button>' +
        '<button class="btn mq-ok" data-a="ajouter" style="background:' + esc(f.texte) + ';border-color:' + esc(f.texte) + ';color:#fff"' + (p.qte > 0 ? '' : ' disabled') + '><b><span class="plus" aria-hidden="true">' + (p.editId ? '✓' : '+') + '</span> ' + (p.editId ? 'Mettre à jour le panier' : 'Ajouter au panier') + '</b><span>' + esc(p.qte > 0 ? detail : 'tapez une quantité') + '</span></button></div>' +
      '</div></div>';
  }
  const modalQteOuverte = () => !!$('#calque-qte');
  function rendreModalQte() { $('#calque').innerHTML = htmlModalQte(); }

  /** Animation « pastille qui vole » : du bouton Ajouter vers l'onglet Panier (petits écrans) ou la ligne du panier (iPad). */
  function volerVersPanier(depart, couleur, qte, index) {
    const reduit = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cible = modeEtapes() ? $('[data-a="onglet"][data-v="verifier"]') : ($$('#recap .lignes .ligne')[index] || $('#recap'));
    if (!cible || reduit || !Element.prototype.animate) return;
    const a = cible.getBoundingClientRect();
    const p = document.createElement('div');
    p.className = 'pastille-vol'; p.textContent = qte; p.style.background = couleur;
    const x0 = depart.left + 26, y0 = depart.top + depart.height / 2 - 18;
    p.style.left = x0 + 'px'; p.style.top = y0 + 'px';
    document.body.appendChild(p);
    const dx = a.left + a.width / 2 - 18 - x0, dy = a.top + a.height / 2 - 18 - y0;
    const vol = p.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: 'translate(' + dx * 0.45 + 'px,' + (Math.min(dy, 0) * 0.5 - 70) + 'px) scale(1.15)', opacity: 1, offset: 0.45 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity: 0.7 }
    ], { duration: 620, easing: 'ease-in-out' });
    vol.onfinish = () => {
      p.remove();
      cible.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
    };
  }

  /** Unité de la ligne en cours (une unité retirée du catalogue est gardée tant qu'on n'en choisit pas une autre). */
  const UNITE_P = (f, p) => (p.uniteGardee != null ? p.uniteGardee : (f.unites[p.unite] || ''));

  /** Quantité proposée quand on choisit un type : celle du catalogue, sinon le premier raccourci. */
  function qteDefaut(f, t) {
    if (t && Number(t.qte) > 0) return Number(t.qte);
    return f.raccourcis.length ? f.raccourcis[f.id === 'plat' && f.raccourcis.length > 2 ? 2 : 0] : 1;
  }

  function catChange(rendreListe) {
    S.cat.etat = 'Enregistrement…'; majEtatCat();
    if (rendreListe) rendreCatFamilles();
    rendreCatDetail();
    clearTimeout(catTimer);
    catTimer = setTimeout(async () => {
      try {
        const r = await api('catalogue.ecrire', { code: S.acces.code, familles: S.cat.familles });
        // les nouveaux produits reçoivent leur identifiant, pour rester reconnus s'ils changent de nom
        if (S.cat) S.cat.familles.forEach((f) => { const g = r.familles.find((x) => x.id === f.id); if (g) f.types.forEach((t) => { const u = !t.id && g.types.find((x) => x.nom === t.nom); if (u && u.id) t.id = u.id; }); });
        S.donnees.familles = r.familles; S.cat.etat = 'Enregistré ✓';
      } catch (e) { S.cat.etat = 'Non enregistré : ' + e.message; toast(e.message); }
      if (S.vue === 'catalogue') majEtatCat();
    }, 700);
  }

  function idFamille(nom) {
    let base = nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '').slice(0, 6) || 'fam', id = base, n = 2;
    while (S.cat.familles.some((f) => f.id === id)) id = base + n++;
    return id;
  }

  function actionCatalogue(a, v, el) {
    const C = S.cat, f = famCat();
    switch (a) {
      case 'cat-fam': C.sel = v; C.ajout = null; rendreCatFamilles(); rendreCatDetail(); return true;
      case 'cat-fam-ajout': {
        const p = PALETTE[C.familles.length % PALETTE.length];
        const nf = { id: idFamille('nouvelle'), nom: 'Nouvelle famille', fond: p[0], texte: p[1], unites: ['pièce'], raccourcis: [1, 2, 3, 6], saisie: 'normale', types: [] };
        C.familles.push(nf); C.sel = nf.id; catChange(true); setTimeout(() => { const i = $('#cat-nom'); if (i) { i.focus(); i.select(); } }, 50); return true;
      }
      case 'cat-fam-suppr':
        fenetre('<h2>Supprimer « ' + esc(f.nom) + ' » ?</h2><p>La famille et ses ' + f.types.length + ' types disparaissent de la prise de commande. Les réservations déjà prises restent inchangées.</p>' +
          '<div class="actions"><button class="btn" data-a="cli-fermer">Non</button><button class="btn danger" data-a="cat-fam-suppr-oui">Oui, supprimer</button></div>');
        return true;
      case 'cat-fam-suppr-oui': $('#calque').innerHTML = ''; C.familles = C.familles.filter((x) => x.id !== f.id); C.sel = C.familles[0] ? C.familles[0].id : null; catChange(true); return true;
      case 'cat-couleur': f.fond = PALETTE[+v][0]; f.texte = PALETTE[+v][1]; catChange(true); return true;
      case 'cat-type-haut': case 'cat-type-bas': {
        const i = +v, j = a === 'cat-type-haut' ? i - 1 : i + 1; if (j < 0 || j >= f.types.length) return true;
        const t = f.types[i]; f.types[i] = f.types[j]; f.types[j] = t; catChange(false); return true;
      }
      case 'cat-type-suppr':
        fenetre('<h2>Supprimer « ' + esc(f.types[+v].nom) + ' » ?</h2><p>Ce type disparaît de la prise de commande. Les réservations déjà prises restent inchangées.</p>' +
          '<div class="actions"><button class="btn" data-a="cli-fermer">Non</button><button class="btn danger" data-a="cat-type-suppr-oui" data-v="' + v + '">Oui, supprimer</button></div>');
        return true;
      case 'cat-type-suppr-oui': $('#calque').innerHTML = ''; f.types.splice(+v, 1); catChange(true); return true;
      case 'cat-qd': { const [i, d] = v.split('|').map(Number), t = f.types[i]; t.qte = Math.max(1, qteDefaut(f, t) + d); catChange(false); return true; }
      case 'cat-opt-suppr': f.types[+el.dataset.i].options.splice(+v, 1); catChange(false); return true;
      case 'cat-unite-suppr': if (f.unites.length > 1) { f.unites.splice(+v, 1); catChange(false); } return true;
      case 'cat-saisie': f.saisie = v === 'clavier' ? 'clavier' : 'normale'; catChange(false); return true;
      case 'cat-racc-suppr': f.raccourcis.splice(+v, 1); catChange(false); return true;
      case 'cat-ajout': C.ajout = { cle: v }; rendreCatDetail(); return true;
      case 'cat-ajout-ok': validerAjoutCat(); return true;
    }
    return false;
  }

  function validerAjoutCat() {
    const C = S.cat, f = famCat(), inp = $('#cat-ajout');
    const val = (inp ? inp.value : '').trim(), cle = C.ajout && C.ajout.cle;
    C.ajout = null;
    if (!val) { rendreCatDetail(); return; }
    if (cle === 'type') { if (!f.types.some((t) => t.nom.toLowerCase() === val.toLowerCase())) f.types.push({ nom: val, options: [] }); }
    else if (cle === 'unite') { if (f.unites.indexOf(val) < 0) f.unites.push(val); }
    else if (cle === 'racc') { const n = Math.round(Number(val)); if (n > 0 && f.raccourcis.indexOf(n) < 0) { f.raccourcis.push(n); f.raccourcis.sort((a, b) => a - b); } }
    else if (cle && cle.indexOf('opt-') === 0) { const t = f.types[+cle.slice(4)]; if (t && t.options.indexOf(val) < 0) t.options.push(val); }
    catChange(cle === 'type');
  }

  /* ---------------- Étape 4 : Réglages ---------------- */
  S.reg = { tab: 'equipe', data: null, equipe: [], periode: 'mois' };

  async function chargerReglages() {
    const R = S.reg;
    try {
      const [a, b] = await Promise.all([api('reglages.lire', { code: S.acces.code }), api('equipe.lister', { code: S.acces.code, periode: R.periode })]);
      R.data = a.reglages; R.equipe = b.equipe;
    } catch (e) { toast(e.message); }
    if (S.vue === 'reglages') rendreRegCorps();
  }
  async function ecrireReglage(cle, valeur, msg) {
    try {
      await api('reglages.ecrire', { code: S.acces.code, cle: cle, valeur: valeur });
      if (S.reg.data) S.reg.data[cle] = valeur;
      const RG = S.donnees.reglages;
      if (cle === 'ouverture') RG.ouverture = valeur; if (cle === 'fermetures') RG.fermetures = valeur;
      if (cle === 'seuil_alerte') RG.seuil_alerte = valeur; if (cle === 'pas_creneaux') RG.pas_creneaux = valeur; if (cle === 'horaires') RG.horaires = valeur; if (cle === 'familles_par_ligne') RG.familles_par_ligne = valeur; if (cle === 'droits') RG.droits = valeur;
      toast(msg || 'Enregistré');
    } catch (e) { toast('Non enregistré : ' + e.message); chargerReglages(); }
  }

  function rendreReglages() {
    S.reg.demi = null;
    $('#vue').innerHTML = '<div class="entete"><h1>Réglages</h1><span class="info">Ouvert par <strong style="color:var(--encre)">' + esc(S.acces.nom) + '</strong></span></div>' +
      '<div class="grille g4" id="reg-tabs"></div><div id="reg-corps" class="reg-corps"></div>';
    rendreRegCorps();
  }

  function rendreRegCorps() {
    const R = S.reg;
    if (!$('#reg-tabs')) return;
    $('#reg-tabs').innerHTML = [['equipe', 'Équipe et statistiques', 'Employés, niveaux, réservations prises'], ['acces', 'Accès et codes', 'Droits par niveau, codes, récupération'], ['google', 'Google et e-mails', 'Agenda relié, notifications'], ['creneaux', 'Ouverture et créneaux', 'Horaires, créneaux, limite, fermetures']]
      .map((t) => '<button class="puce reg-tab' + (R.tab === t[0] ? ' on' : '') + '" data-a="reg-tab" data-v="' + t[0] + '"><b>' + t[1] + '</b><small>' + t[2] + '</small></button>').join('');
    const el = $('#reg-corps');
    if (!R.data) { el.innerHTML = '<div class="bientot">Chargement…</div>'; return; }
    el.innerHTML = R.tab === 'equipe' ? htmlEquipe() : R.tab === 'acces' ? htmlAcces() : R.tab === 'google' ? htmlGoogle() : htmlCreneaux();
    if (R.demi && R.tab === 'creneaux') rendreDemi(); 
  }

  const NIVEAUX = ['Employé', 'Intervenant', 'Gérant'];
  function htmlEquipe() {
    const R = S.reg;
    return '<section class="carte"><div class="ligne-flex"><h2 style="flex:1">Équipe</h2>' + [['semaine', 'Cette semaine'], ['mois', 'Ce mois'], ['annee', 'Cette année']].map((p) =>
      '<button class="puce per' + (R.periode === p[0] ? ' on' : '') + '" data-a="reg-periode" data-v="' + p[0] + '">' + p[1] + '</button>').join('') + '</div>' +
      '<div class="eq-entetes"><span style="flex:1;padding-left:60px">Nom</span><span style="width:150px">Niveau (toucher pour changer)</span><span>Réserv. prises</span><span>Personnes (plateaux)</span><span style="width:120px">Dernière prise</span><span style="width:120px"></span></div>' +
      R.equipe.map((e) => '<div class="eq-ligne' + (e.actif ? '' : ' inactif') + '"><span class="avatar" style="background:' + esc(e.couleur) + '">' + esc(e.initiales) + '</span>' +
        '<span class="n"><b>' + esc(e.nom) + '</b><span>' + (e.actif ? 'Actif' : 'Inactif') + (e.niveau !== 'Employé' ? (e.aCode ? ' · code défini' : ' · code à choisir') : '') + '</span>' +
        '<span class="stats">' + e.reservations + ' réservation' + (e.reservations > 1 ? 's' : '') + ' · ' + e.personnes + ' pers.' + (e.derniere ? ' · dernière le ' + esc(dateCourte(e.derniere.slice(0, 10))) : '') + '</span></span>' +
        '<button class="niveau nv-' + NIVEAUX.indexOf(e.niveau) + '" data-a="reg-niveau" data-v="' + esc(e.nom) + '">' + esc(e.niveau) + '</button>' +
        '<span class="chiffre">' + e.reservations + '</span><span class="chiffre">' + e.personnes + '</span><span class="d">' + esc(e.derniere ? dateCourte(e.derniere.slice(0, 10)) : '—') + '</span>' +
        '<button class="btn" style="width:120px" data-a="reg-actif" data-v="' + esc(e.nom) + '">' + (e.actif ? 'Désactiver' : 'Réactiver') + '</button></div>').join('') +
      '<div class="ligne-flex" style="margin-top:8px"><label for="reg-nouveau" class="cache">Prénom</label><input id="reg-nouveau" class="champ" style="flex:1" placeholder="Prénom du nouvel employé (niveau Employé)" autocomplete="off"><button class="btn plein" data-a="reg-ajout-emp">Ajouter</button></div>' +
      '<div class="etiquette" style="font-weight:500">Un employé désactivé n’apparaît plus sur l’écran « Qui prend la commande ? », son historique est conservé.</div></section>';
  }

  function caseDroit(droit, niveau, valeur, modifiable) {
    if (!modifiable) return '<span class="case fixe' + (valeur ? ' oui' : '') + '">' + (valeur ? '✓' : '—') + '</span>';
    return '<button class="case' + (valeur ? ' oui' : '') + '" data-a="reg-droit" data-v="' + droit + '|' + niveau + '" aria-label="' + niveau + '">' + (valeur ? '✓' : '—') + '</button>';
  }
  function htmlAcces() {
    const D = S.reg.data.droits;
    const lignes = [
      ['Prendre et modifier des réservations', caseDroit('', '', 1, false), caseDroit('', '', 1, false)],
      ['Annuler ou rétablir une réservation', caseDroit('annuler', 'Employé', D.annuler['Employé'], true), caseDroit('annuler', 'Intervenant', D.annuler['Intervenant'], true)],
      ['Renvoyer l’e-mail d’une réservation', caseDroit('renvoyer', 'Employé', (D.renvoyer || {})['Employé'], true), caseDroit('renvoyer', 'Intervenant', (D.renvoyer || {})['Intervenant'], true)],
      ['Devis du site : noter la réponse du client', caseDroit('devis', 'Employé', (D.devis || {})['Employé'], true), caseDroit('devis', 'Intervenant', (D.devis || {})['Intervenant'], true)],
      ['Devis du site : noter « Devis envoyé »', caseDroit('', '', 0, false), caseDroit('', '', 0, false)],
      ['Modifier le Catalogue', caseDroit('', '', 0, false), caseDroit('catalogue', 'Intervenant', D.catalogue['Intervenant'], true)],
      ['Gérer la liste clients', caseDroit('', '', 0, false), caseDroit('clients', 'Intervenant', D.clients['Intervenant'], true)],
      ['Réglages : équipe, codes, Google, ouverture', caseDroit('', '', 0, false), caseDroit('', '', 0, false)]
    ];
    const interv = S.reg.equipe.filter((e) => e.niveau === 'Intervenant' && e.actif);
    return '<div class="corps"><section class="carte" style="flex:1;min-width:0"><h2>Ce que chaque niveau peut faire</h2>' +
      '<div class="droit tete"><span></span><span>Employé</span><span>Intervenant</span><span>Gérant</span></div>' +
      lignes.map((l) => '<div class="droit"><span>' + l[0] + '</span>' + l[1] + l[2] + '<span class="case fixe oui">✓</span></div>').join('') +
      '<div class="etiquette" style="font-weight:500">Touchez une case pour donner ou retirer le droit. Les employés n’ont pas de code : ils n’accèdent jamais aux écrans protégés.</div></section>' +
      '<section class="carte" style="width:380px;flex-shrink:0"><h2>Codes</h2>' +
      '<div class="etiquette">Changer mon code (' + esc(S.acces.nom) + ')</div><div class="ligne-flex"><label class="cache" for="reg-code1">Nouveau code</label><input id="reg-code1" class="champ code" type="password" inputmode="numeric" maxlength="4" placeholder="Nouveau">' +
      '<label class="cache" for="reg-code2">Confirmer</label><input id="reg-code2" class="champ code" type="password" inputmode="numeric" maxlength="4" placeholder="Confirmer"><button class="btn plein" data-a="reg-code">OK</button></div>' +
      '<div class="etiquette">Codes des Intervenants</div>' + (interv.length ? interv.map((e) => '<div class="ligne-flex ligne-bord"><span style="flex:1"><b>' + esc(e.nom) + '</b><br><small>' + (e.aCode ? 'code défini' : 'code à choisir à la 1re connexion') + '</small></span><button class="btn" data-a="reg-reinit" data-v="' + esc(e.nom) + '">Réinitialiser</button></div>').join('') : '<div class="etiquette" style="font-weight:500">Aucun Intervenant actif.</div>') +
      '<label for="reg-recup" class="etiquette">E-mail de récupération du code Gérant</label><div class="ligne-flex"><input id="reg-recup" class="champ" style="flex:1" type="email" value="' + esc(S.reg.data.email_recuperation) + '" placeholder="' + esc(S.reg.data.email_gerant || 'adresse e-mail') + '"><button class="btn plein" data-a="reg-recup">OK</button></div>' +
      '<div class="etiquette" style="font-weight:500">Vide : l’adresse de notification est utilisée. « Code oublié ? » y envoie un code temporaire valable 1 heure.</div></section></div>';
  }

  function interrupteur(cle, on, titre, sous) {
    return '<div class="ligne-flex ligne-bord"><span style="flex:1"><b>' + titre + '</b><br><small>' + sous + '</small></span><button role="switch" aria-checked="' + on + '" aria-label="' + titre + '" class="inter' + (on ? ' on' : '') + '" data-a="reg-notif" data-v="' + cle + '"><span></span></button></div>';
  }
  function htmlGoogle() {
    const D = S.reg.data;
    return '<div class="corps"><section class="carte" style="width:420px;flex-shrink:0"><h2>Compte Google</h2>' +
      '<div class="etat-ok' + (D.agenda ? '' : ' ko') + '">' + (D.agenda ? 'Agenda relié' : 'Agenda introuvable') + '</div>' +
      '<div class="etiquette">Compte de la boutique<br><b style="color:var(--encre);font-size:17px">' + esc(D.compte) + '</b></div>' +
      '<div class="etiquette">Agenda utilisé<br><b style="color:var(--encre);font-size:17px">' + esc(D.agenda || '—') + '</b></div>' +
      '<button class="btn" data-a="reg-test-agenda">Tester l’agenda</button>' +
      '<div class="etiquette" style="font-weight:500">Pour changer de compte Google, le moteur doit être réinstallé avec le nouveau compte (voir le guide).</div></section>' +
      '<section class="carte" style="flex:1;min-width:0"><h2>Notifications par e-mail</h2>' +
      '<label for="reg-email" class="etiquette">Destinataire (e-mail du gérant)</label><div class="ligne-flex"><input id="reg-email" class="champ" style="flex:1" type="email" value="' + esc(D.email_gerant) + '"><button class="btn plein" data-a="reg-email">OK</button></div>' +
      interrupteur('notif_nouvelle', D.notif_nouvelle, 'Nouvelle réservation', 'Un e-mail pour chaque réservation enregistrée') +
      interrupteur('notif_modification', D.notif_modification, 'Réservation modifiée', 'Avec le nom de l’employé qui l’a modifiée') +
      interrupteur('notif_annulation', D.notif_annulation, 'Réservation annulée', 'Avec le motif : demande du client ou non') +
      '<div class="ligne-flex"><button class="btn" data-a="reg-test-email">Envoyer un e-mail de test</button><span class="etiquette" style="font-weight:500">E-mails encore possibles aujourd’hui : ' + D.quota + ' (limite Gmail gratuite : 100)</span></div></section></div>';
  }

  function htmlCreneaux() {
    const D = S.reg.data, J = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
    const H = D.horaires || J.map(() => PLAGES_DEPART);
    const choix = (id, val, lab) => '<label class="cache" for="' + id + '">' + lab + '</label><select class="heure-sel" id="' + id + '" data-reg-h="' + id.slice(3) + '">' + HEURES_REG.map((x) => '<option value="' + x + '"' + (x === val ? ' selected' : '') + '>' + libH(x) + '</option>').join('') + '</select>';
    return '<div class="corps"><section class="carte" style="flex:1;min-width:0"><h2>Jours et horaires d’ouverture</h2>' +
      '<div class="ouv tete"><span></span><span>Matin</span><span>Après-midi</span></div>' +
      J.map((j, i) => '<div class="ouv"><span>' + j + '</span>' + [0, 1].map((k) => {
        const on = !!D.ouverture[i][k];
        const resume = '<button class="demi-resume' + (on ? ' on' : '') + '" data-a="reg-demi" data-v="' + i + '|' + k + '" aria-label="' + j + (k ? ' après-midi' : ' matin') + ' : ' + (on ? libH(H[i][k][0]) + ' à ' + libH(H[i][k][1]) : 'fermé') + '">' + (on ? libH(H[i][k][0]) + ' – ' + libH(H[i][k][1]) : 'Fermé') + '</button>';
        return resume + '<div class="demi-cel' + (on ? '' : ' ferme-cel') + '"><button class="demi' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="' + j + (k ? ' après-midi' : ' matin') + '" data-a="reg-ouv" data-v="' + i + '|' + k + '">' + (on ? 'Ouvert' : 'Fermé') + '</button>' +
          (on ? '<span class="plage">' + choix('rh-' + i + '-' + k + '-0', H[i][k][0], j + ' ' + (k ? 'après-midi' : 'matin') + ' ouverture') + '<span>à</span>' + choix('rh-' + i + '-' + k + '-1', H[i][k][1], j + ' ' + (k ? 'après-midi' : 'matin') + ' fermeture') + '</span>' : '') + '</div>';
      }).join('') + '</div>').join('') +
      '<div class="ligne-flex"><button class="btn" data-a="reg-h-copier">Mettre les horaires du lundi sur tous les jours</button></div>' +
      '<div class="etiquette" style="font-weight:500"><span class="portrait-seul">Touchez une demi-journée pour changer ses heures ou la fermer. </span>Les heures d’ouverture et de fermeture sont réservables. Les demi-journées fermées n’apparaissent plus dans « Nouvelle commande ».</div></section>' +
      '<div class="reg-cartes"><section class="carte"><h2>Fréquence des créneaux</h2><div class="etiquette">Un créneau de retrait toutes les…</div>' +
      '<div class="grille g5">' + PAS_PERMIS.map((p) => '<button class="puce' + (Number(D.pas_creneaux) === p ? ' on' : '') + '" data-a="reg-pas" data-v="' + p + '" style="min-height:56px;padding:6px 2px"><b>' + (p === 60 ? '1 h' : p + ' min') + '</b></button>').join('') + '</div>' +
      '<div class="etiquette" style="font-weight:500">Les réservations déjà prises gardent leur heure.</div></section>' +
      '<section class="carte limite"><h2>Limite par créneau</h2><div class="etiquette">Un créneau est complet dès…</div>' +
      '<div class="ligne-flex"><button class="pm" data-a="reg-seuil" data-v="-1" aria-label="Moins"' + (D.seuil_alerte <= 1 ? ' disabled' : '') + '>−</button><div class="qte">' + D.seuil_alerte + '</div><button class="pm" data-a="reg-seuil" data-v="1" aria-label="Plus">+</button><span style="font-weight:600">réservation' + (D.seuil_alerte > 1 ? 's' : '') + '</span></div>' +
      '<div class="ligne-flex" style="font-size:13px"><span class="badge complet">⚠ complet</span>dès ' + D.seuil_alerte + ' réservation' + (D.seuil_alerte > 1 ? 's' : '') + ' sur la même heure</div>' +
      '<div class="etiquette" style="font-weight:500">On peut toujours réserver un créneau complet, après confirmation.</div></section>' +
      '<section class="carte"><h2>Écran de commande</h2><div class="etiquette">Familles par ligne (les boutons se partagent la largeur)</div>' +
      '<div class="ligne-flex"><button class="pm" data-a="reg-fpl" data-v="-1" aria-label="Moins"' + ((D.familles_par_ligne || 7) <= 3 ? ' disabled' : '') + '>−</button><div class="qte">' + (D.familles_par_ligne || 7) + '</div><button class="pm" data-a="reg-fpl" data-v="1" aria-label="Plus"' + ((D.familles_par_ligne || 7) >= 10 ? ' disabled' : '') + '>+</button></div>' +
      '</section><section class="carte"><h2>Fermetures exceptionnelles</h2><div class="ligne-flex">' +
      (D.fermetures.length ? D.fermetures.slice().sort().map((d, i) => '<span class="puce-x">' + esc(libelleDate(d)) + '<button data-a="reg-ferm-suppr" data-v="' + esc(d) + '" aria-label="Retirer">' + SVG('<path d="M6 6l12 12M18 6L6 18"/>', 16) + '</button></span>').join('') : '<span class="etiquette" style="font-weight:500">Aucune.</span>') + '</div>' +
      '<div class="ligne-flex"><label for="reg-ferm" class="cache">Date</label><input id="reg-ferm" class="champ" type="date" min="' + decale(0) + '" style="flex:1"><button class="btn plein" data-a="reg-ferm-ajout">Ajouter</button></div>' +
      '</section><section class="carte"><h2>Clients inactifs</h2><div class="etiquette">Effacés après … mois sans réservation</div>' +
      '<div class="ligne-flex"><button class="pm" data-a="reg-effac" data-v="-1" aria-label="Moins">−</button><div class="qte">' + D.effacement_clients_mois + '</div><button class="pm" data-a="reg-effac" data-v="1" aria-label="Plus">+</button></div></section></div></div>';
  }

  /** Portrait : une demi-journée se règle dans une petite fenêtre (ouvert/fermé et heures). */
  function rendreDemi() {
    const R = S.reg, D = R.data, p = R.demi.split('|').map(Number), i = p[0], k = p[1];
    const J = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'], H = D.horaires || J.map(() => PLAGES_DEPART);
    const on = !!D.ouverture[i][k], lab = J[i] + (k ? ' après-midi' : ' matin');
    const choix = (b) => '<label class="etiquette" for="mh-' + b + '">' + (b ? 'Fermeture' : 'Ouverture') + '</label><select class="heure-sel" id="mh-' + b + '" data-reg-h="' + i + '-' + k + '-' + b + '">' + HEURES_REG.map((x) => '<option value="' + x + '"' + (x === H[i][k][b] ? ' selected' : '') + '>' + libH(x) + '</option>').join('') + '</select>';
    $('#calque').innerHTML = '<div class="calque"><div class="boite demi-boite" role="dialog" aria-label="' + lab + '"><h2>' + lab + '</h2>' +
      '<button class="demi' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" data-a="reg-ouv" data-v="' + i + '|' + k + '">' + (on ? 'Ouvert' : 'Fermé') + '</button>' +
      (on ? '<div class="grille g2"><div>' + choix(0) + '</div><div>' + choix(1) + '</div></div>' : '') +
      '<div class="actions"><button class="btn plein" data-a="reg-demi-fermer">Terminé</button></div></div></div>';
  }

  const HEURES_REG = (() => { const l = []; for (let t = 6 * 60; t <= 23 * 60; t += 15) l.push(hhmm(t)); return l; })();
  /** Contrôle des horaires : fin après le début, matin fini avant l'après-midi. */
  function horairesOk(H) {
    return H.every((j) => enMin(j[0][0]) <= enMin(j[0][1]) && enMin(j[1][0]) <= enMin(j[1][1]) && enMin(j[0][1]) <= enMin(j[1][0]));
  }
  function ecrireHoraires(H, msg) {
    const D = S.reg.data;
    if (!horairesOk(H)) { toast('Horaires incohérents : la fermeture doit suivre l’ouverture, et le matin finir avant l’après-midi'); rendreRegCorps(); return; }
    D.horaires = H; rendreRegCorps(); return ecrireReglage('horaires', H, msg || 'Horaires enregistrés');
  }

  async function actionReglages(a, v) {
    const R = S.reg, D = R.data;
    switch (a) {
      case 'reg-tab': R.tab = v; R.demi = null; rendreRegCorps(); return true;
      case 'reg-demi': R.demi = v; rendreDemi(); return true;
      case 'reg-demi-fermer': R.demi = null; $('#calque').innerHTML = ''; return true;
      case 'reg-periode': R.periode = v; try { R.equipe = (await api('equipe.lister', { code: S.acces.code, periode: v })).equipe; } catch (e) { toast(e.message); } rendreRegCorps(); return true;
      case 'reg-niveau': {
        const e = R.equipe.find((x) => x.nom === v), nv = NIVEAUX[(NIVEAUX.indexOf(e.niveau) + 1) % 3];
        fenetre('<h2>' + esc(e.nom) + ' : ' + esc(e.niveau) + ' → ' + esc(nv) + ' ?</h2><p>' + (nv === 'Employé' ? 'Son code personnel sera supprimé.' : nv === 'Gérant' ? 'Le niveau Gérant donne accès à tout, y compris les Réglages.' : 'Il ou elle choisira un code à la première ouverture d’un écran protégé.') + '</p>' +
          '<div class="actions"><button class="btn" data-a="cli-fermer">Non</button><button class="btn plein" data-a="reg-niveau-oui" data-v="' + esc(e.nom) + '|' + nv + '">Oui</button></div>');
        return true;
      }
      case 'reg-niveau-oui': {
        const p = v.split('|'); $('#calque').innerHTML = '';
        try { await api('equipe.modifier', { code: S.acces.code, nom: p[0], niveau: p[1] }); toast(p[0] + ' est maintenant ' + p[1]); await rafraichirDonnees(); } catch (e) { toast(e.message); }
        await chargerReglages(); return true;
      }
      case 'reg-actif': {
        const e = R.equipe.find((x) => x.nom === v);
        try { await api('equipe.modifier', { code: S.acces.code, nom: v, actif: !e.actif }); await rafraichirDonnees(); } catch (er) { toast(er.message); }
        await chargerReglages(); return true;
      }
      case 'reg-ajout-emp': {
        const n = ($('#reg-nouveau').value || '').trim(); if (!n) return true;
        try { await api('equipe.modifier', { code: S.acces.code, ajouter: true, nom: n }); toast(n + ' ajouté(e)'); await rafraichirDonnees(); } catch (e) { toast(e.message); }
        await chargerReglages(); return true;
      }
      case 'reg-droit': {
        const p = v.split('|'), d = JSON.parse(JSON.stringify(D.droits)); d[p[0]] = d[p[0]] || {}; d[p[0]][p[1]] = d[p[0]][p[1]] ? 0 : 1;
        D.droits = d; rendreRegCorps(); await ecrireReglage('droits', d, 'Droits mis à jour'); return true;
      }
      case 'reg-code': {
        const c1 = $('#reg-code1').value, c2 = $('#reg-code2').value;
        if (!/^\d{4}$/.test(c1)) { toast('Le code doit faire 4 chiffres'); return true; }
        if (c1 !== c2) { toast('Les deux codes sont différents'); return true; }
        try { await api('code.changer', { code: S.acces.code, nouveau: c1 }); S.acces.code = c1; toast('Votre code est changé'); rendreRegCorps(); } catch (e) { toast(e.message); }
        return true;
      }
      case 'reg-reinit':
        try {
          const r = await api('equipe.modifier', { code: S.acces.code, nom: v, reinitialiserCode: true });
          fenetre('<h2>Code temporaire de ' + esc(v) + '</h2><p style="font:700 40px Archivo,sans-serif;letter-spacing:8px;text-align:center;color:var(--encre)">' + esc(r.codeTemporaire) + '</p><p>Donnez-le à ' + esc(v) + ', qui pourra le changer ensuite. Il remplace son ancien code.</p><div class="actions"><button class="btn plein" data-a="cli-fermer">Fermer</button></div>');
        } catch (e) { toast(e.message); }
        return true;
      case 'reg-recup': await ecrireReglage('email_recuperation', ($('#reg-recup').value || '').trim(), 'Adresse de récupération enregistrée'); return true;
      case 'reg-email': await ecrireReglage('email_gerant', ($('#reg-email').value || '').trim(), 'Adresse de notification enregistrée'); return true;
      case 'reg-notif': D[v] = !D[v]; rendreRegCorps(); await ecrireReglage(v, D[v], D[v] ? 'Notification activée' : 'Notification désactivée'); return true;
      case 'reg-test-agenda': try { const r = await api('test.agenda', { code: S.acces.code }); toast('Agenda « ' + r.agenda + ' » : création et suppression d’un événement réussies'); } catch (e) { toast(e.message); } return true;
      case 'reg-test-email': try { const r = await api('test.email', { code: S.acces.code }); toast('E-mail de test envoyé à ' + r.email); } catch (e) { toast(e.message); } return true;
      case 'reg-h-copier': { const H = [0, 1, 2, 3, 4, 5, 6].map(() => JSON.parse(JSON.stringify(D.horaires[0]))); await ecrireHoraires(H, 'Horaires du lundi appliqués à tous les jours'); return true; }
      case 'reg-ouv': { const p = v.split('|').map(Number), o = D.ouverture.map((x) => x.slice()); o[p[0]][p[1]] = o[p[0]][p[1]] ? 0 : 1; D.ouverture = o; rendreRegCorps(); await ecrireReglage('ouverture', o, 'Horaires enregistrés'); return true; }
      case 'reg-pas': { const n = Number(v); D.pas_creneaux = n; rendreRegCorps(); await ecrireReglage('pas_creneaux', n, 'Un créneau toutes les ' + (n === 60 ? 'heures' : n + ' minutes')); return true; }
      case 'reg-fpl': { const n = Math.min(10, Math.max(3, (D.familles_par_ligne || 7) + Number(v))); D.familles_par_ligne = n; rendreRegCorps(); await ecrireReglage('familles_par_ligne', n, n + ' familles par ligne'); return true; }
      case 'reg-seuil': { const n = Math.max(1, D.seuil_alerte + Number(v)); D.seuil_alerte = n; rendreRegCorps(); await ecrireReglage('seuil_alerte', n, 'Limite : ' + n + ' réservation' + (n > 1 ? 's' : '') + ' par créneau'); return true; }
      case 'reg-effac': { const n = Math.min(60, Math.max(3, D.effacement_clients_mois + Number(v))); D.effacement_clients_mois = n; rendreRegCorps(); await ecrireReglage('effacement_clients_mois', n, 'Effacement après ' + n + ' mois'); return true; }
      case 'reg-ferm-ajout': { const d = $('#reg-ferm').value; if (!d || D.fermetures.indexOf(d) >= 0) return true; D.fermetures = D.fermetures.concat([d]); rendreRegCorps(); await ecrireReglage('fermetures', D.fermetures, 'Fermeture ajoutée'); return true; }
      case 'reg-ferm-suppr': D.fermetures = D.fermetures.filter((x) => x !== v); rendreRegCorps(); await ecrireReglage('fermetures', D.fermetures, 'Fermeture retirée'); return true;
    }
    return false;
  }

  async function rafraichirDonnees() {
    try { const r = await api('demarrage'); S.donnees.employes = r.employes; S.donnees.familles = r.familles; S.donnees.reglages = r.reglages; } catch (e) { /* on garde l'ancien */ }
  }

  /* Retour au toucher : flash coloré + vibration (Android) sur les claviers et les boutons ± */
  document.addEventListener('pointerdown', (e) => {
    const k = e.target.closest('.clavier button, .pm, .rapide');
    if (!k || k.disabled) return;
    k.classList.remove('flash'); void k.offsetWidth; k.classList.add('flash');
    setTimeout(() => k.classList.remove('flash'), 220);
    if (navigator.vibrate) { try { navigator.vibrate(15); } catch (er) { /* ignoré */ } }
  });

  /* ---------------- Liste des clients gardée sur la tablette ---------------- */
  // Recherche instantanée sans attendre Google ; la liste est rechargée au démarrage,
  // après chaque réservation enregistrée, après un changement dans l'écran Clients,
  // et quand l'appli revient au premier plan si la dernière mise à jour date de plus de 5 minutes.
  const CLIENTS_CLE = 'ilbancotest.clients';
  let CL = { a: null, liste: [] };
  try { const x = JSON.parse(localStorage.getItem(CLIENTS_CLE) || 'null'); if (x && Array.isArray(x.liste)) CL = x; } catch (e) { /* ignoré */ }
  let syncEnCours = null, syncHeure = 0;
  function syncClients() {
    if (!CFG) return Promise.resolve();
    if (syncEnCours) return syncEnCours;
    syncEnCours = api('clients.tous').then((r) => {
      CL = { a: r.a, liste: r.clients };
      syncHeure = Date.now();
      try { localStorage.setItem(CLIENTS_CLE, JSON.stringify(CL)); } catch (e) { /* stockage plein : on garde la liste en mémoire */ }
    }).catch(() => { /* hors ligne : on garde l'ancienne liste */ }).then(() => { syncEnCours = null; });
    return syncEnCours;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - syncHeure > 5 * 60000) syncClients(); });
  setInterval(() => { if (!document.hidden) syncClients(); }, 10 * 60000);   // l'autre tablette a peut-être ajouté des clients
  const normaliserTxt = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  /** Même règle que le moteur : chiffres → début du numéro ; lettres → morceau du nom (accents et espaces ignorés). */
  function chercherLocal(q) {
    const num = chiffres(q), estNum = num.length === q.replace(/\s/g, '').length, n = normaliserTxt(q);
    const res = [];
    for (const c of CL.liste) {
      const nom = normaliserTxt(c[1]);
      const ok = estNum ? chiffres(c[2]).indexOf(num) === 0 : nom.indexOf(n) >= 0;
      if (ok) res.push({ id: c[0], nom: c[1], telephone: c[2], nb: c[3], debut: !estNum && nom.indexOf(n) === 0 });
    }
    res.sort((a, b) => (b.debut - a.debut) || (b.nb - a.nb) || a.nom.localeCompare(b.nom, 'fr'));
    return res.slice(0, 6);
  }

  /* ---------------- Actions ---------------- */
  let rechercheTimer, rechercheNum = 0;
  /** Recherche des clients connus, par téléphone (clavier) ou par nom (champ texte). */
  function chercherClients(mode) {
    const c = S.cmd, q = mode === 'nom' ? (c.nom || '').trim() : chiffres(c.tel);
    clearTimeout(rechercheTimer);
    c.modeRecherche = mode;
    if (q.length < 2) { c.suggestions = []; c.recherche = false; rendreSuggestions(); return; }
    if (CL.liste.length) { c.suggestions = chercherLocal(q); c.recherche = false; rendreSuggestions(); return; }   // liste locale : instantané
    c.recherche = true; rendreSuggestions();
    const n = ++rechercheNum;
    rechercheTimer = setTimeout(async () => {
      try {
        const r = await api('clients.chercher', { q: q });
        if (n !== rechercheNum) return;
        c.suggestions = r.clients;
      } catch (e) { toast(e.message); c.suggestions = []; }
      c.recherche = false;
      if (S.cmd === c && c.onglet === 'client') rendreSuggestions();
    }, 300);
  }

  async function chargerCompte(date) {
    const c = S.cmd;
    try {
      const r = await api('creneaux.compter', { date: date });
      if (S.cmd !== c || c.date !== date) return;
      c.compte = r.compte; c.compteDate = date;
    } catch (e) { toast(e.message); }
    if (S.cmd === c) { if (c.onglet === 'retrait') rendreTravail(); majPartielle(); signalerConflit(); }
  }

  function choisirDate(d, autre) {
    const c = S.cmd;
    c.date = d; c.autreDate = !!autre; c.garder = false; c.compte = {}; c.compteDate = null;
    if (c.heure) { const C = creneauxJour(d, false), k = C[0].indexOf(c.heure) >= 0 ? 0 : (C[1].indexOf(c.heure) >= 0 ? 1 : -1); if (k < 0 || !ouvert(d, k)) c.heure = null; }
    rendreTravail(); majPartielle();
    chargerCompte(d);
  }

  async function enregistrer() {
    const c = S.cmd, E = etat();
    if (E.manque.length || c.envoi) { if (E.manque.length) toast('À compléter : ' + E.manque.join(', ')); return; }
    if (!c.panier.length && !c.confirmeVide) {
      $('#calque').innerHTML = '<div class="calque"><div class="boite" role="alertdialog" aria-label="Panier vide"><h2>Le panier est vide</h2>' +
        '<p>Valider la commande avec la note seule ?</p><p class="note-rappel">« ' + esc(c.note.trim()) + ' »</p>' +
        '<div class="actions"><button class="btn" data-a="vide-non">Non, revenir</button><button class="btn plein" data-a="vide-oui">Oui, valider</button></div></div></div>';
      return;
    }
    c.demandeVide = false;
    c.envoi = true; rendreRecap(false);
    try {
      const r = await api(c.editId ? 'resa.modifier' : 'resa.creer', {
        id: c.editId, employe: S.employe, nom: E.nom, telephone: c.sansTel ? '' : chiffres(c.tel), sansTel: !!c.sansTel, date: c.date, heure: c.heure, note: c.note,
        lignes: c.panier.map((l) => ({ famille_id: l.famille_id, type: l.type, quantite: l.quantite, unite: l.unite, options: l.options }))
      });
      const resume = E.nom + ' · ' + libelleDate(c.date) + ' · ' + hLabel(c.heure);
      const modif = !!c.editId;
      $('#calque').innerHTML = '<div class="calque"><div class="boite" role="dialog" aria-label="Réservation enregistrée"><h2>' + (modif ? 'Réservation modifiée' : 'Réservation enregistrée') + '</h2>' +
        '<p><strong>' + esc(resume) + '</strong><br>Réf. ' + esc(r.id) + (r.avertissements && r.avertissements.length ? '' : (modif ? ' · agenda mis à jour' : ' · ajoutée à Google Agenda')) + '</p>' +
        (r.avertissements || []).map((a) => '<p style="color:var(--ambre);font-weight:600">' + esc(a) + '</p>').join('') +
        '<div class="actions">' + (modif ? '<button class="btn plein" data-a="retour-liste">Retour aux réservations</button>' : '<button class="btn plein" data-a="suivante">Nouvelle commande</button>') + '</div></div></div>';
      S.cmd = commandeVide();
      syncClients();   // un nouveau client, ou un compteur de réservations qui change
    } catch (e) {
      c.envoi = false; c.confirmeVide = false; rendreRecap(false);
      toast('Non enregistrée : ' + e.message);
    }
  }

  function action(a, v, el) {
    const c = S.cmd;
    if (a.indexOf('cat-') === 0 && actionCatalogue(a, v, el)) return;
    if (a.indexOf('reg-') === 0) return actionReglages(a, v);
    if (a === 'v-touche') { toucheVerrou(v); return; }
    if (a === 'v-retour') { S.verrou = null; $('#calque').innerHTML = ''; S.vue = 'nouvelle'; rendre(); return; }
    if (a === 'v-premier-choix') { S.verrou.mode = 'premier-choix'; S.verrou.msg = ''; rendreVerrou(); return; }
    if (a === 'v-premier') { Object.assign(S.verrou, { mode: 'premier-code', premier: v, saisie: '', msg: '' }); rendreVerrou(); return; }
    if (a === 'v-oublie') {
      msgVerrou('Envoi…', true);
      return api('code.oublie').then((r) => msgVerrou('Code temporaire envoyé à ' + r.email + ' (valable 1 heure)', true)).catch((e) => msgVerrou(e.message));
      return;
    }
    switch (a) {
      case 'encours-continuer': $('#calque').innerHTML = ''; if (S.vue !== 'nouvelle') { S.acces = null; S.cat = null; S.reg.data = null; S.verrou = null; S.vue = 'nouvelle'; rendre(); } break;
      case 'encours-nouvelle': $('#calque').innerHTML = ''; S.cmd = commandeVide(); S.acces = null; S.cat = null; S.reg.data = null; S.verrou = null; S.employe = ''; S.vue = 'nouvelle'; rendre(); break;
      case 'nouvelle-directe': if (c.editId) S.cmd = commandeVide(); S.employe = ''; S.acces = null; S.cat = null; S.reg.data = null; S.verrou = null; S.vue = 'nouvelle'; rendre(); break;
      case 'nav': if (v === 'nouvelle' && commandeEnCours()) { avertirCommandeEnCours(); break; }
        if (v === 'nouvelle') { if (c.editId) S.cmd = commandeVide(); S.employe = ''; } if (v !== S.vue) { S.acces = null; S.cat = null; S.reg.data = null; S.verrou = null; } S.vue = v; rendre(); break;
      case 'abandonner': S.cmd = commandeVide(); S.vue = 'reservations'; rendre(); break;
      case 'retour-liste': $('#calque').innerHTML = ''; S.vue = 'reservations'; rendre(); break;
      case 'rafraichir': return S.vue === 'production' ? chargerProd() : chargerListe();
      case 'dem-actualiser': return chargerDemandes();
      case 'dem-recu': return traiterDemande(v, 'demandes.recu');
      case 'dem-forcer': $('#calque').innerHTML = ''; return traiterDemande(v, S.dem.suite.act, true, S.dem.suite.plus);
      case 'dem-devis': return suivreDevis(v);
      case 'dem-refuser': S.dem.confirm = v; rendreListeDemandes(); break;
      case 'dem-garder': S.dem.confirm = null; rendreListeDemandes(); break;
      case 'dem-refuser-oui': return traiterDemande(v, 'demandes.refuser');
      case 'dem-fermer': $('#calque').innerHTML = ''; break;
      case 'filtre': S.liste.filtre = v; S.liste.items = []; S.liste.confirm = null; return chargerListe();
      case 'statut': {
        const r = S.liste.items.find((x) => x.id === v); if (!r) break;
        const avant = r.statut; r.statut = STATUTS[(STATUTS.indexOf(r.statut) + 1) % STATUTS.length]; rendreListe();
        api('resa.statut', { id: v, statut: r.statut }).catch((e) => { r.statut = avant; rendreListe(); toast(e.message); });
        break;
      }
      case 'modifier': ouvrirModification(v); break;
      case 'renvoyer': {
        const r = S.liste.items.find((x) => x.id === v); if (!r) break;
        if (!peutRenvoyer()) { toast('Votre niveau ne permet pas de renvoyer l’e-mail'); break; }
        const an = annulee(r), dernier = S.liste.renvois[r.id] ? 'aujourd’hui à ' + S.liste.renvois[r.id] : r.email_le;
        $('#calque').innerHTML = '<div class="calque"><div class="boite renvoi-boite" role="dialog" aria-labelledby="renvoi-titre">' +
          '<div class="complet-tete"><span class="complet-ico bleu">' + SVG(ICONES.mail, 26) + '</span><div><h2 id="renvoi-titre">Renvoyer l’e-mail ' + (an ? 'd’annulation' : 'de confirmation') + ' ?</h2>' +
          '<p>' + esc(r.nom) + ' · ' + esc(libelleDate(r.date)) + ' ' + hLabel(r.heure) + ' · Réf. ' + esc(r.id) + '</p></div></div>' +
          '<div class="renvoi-info"><div class="etiquette">Envoyé à</div>l’adresse du gérant (Réglages › Google et e-mails)' +
          '<div class="etiquette">Contenu</div>La commande telle qu’elle est maintenant : retrait, client, produits, note.' +
          (dernier ? '<small>Dernier renvoi : ' + esc(dernier) + '</small>' : '') + '</div>' +
          '<div class="actions"><button class="btn" data-a="renvoyer-non">Non</button><button class="btn bleu" data-a="renvoyer-oui" data-v="' + r.id + '">' + SVG(ICONES.mail, 20) + 'Renvoyer l’e-mail</button></div></div></div>';
        break;
      }
      case 'renvoyer-non': $('#calque').innerHTML = ''; break;
      case 'renvoyer-oui': {
        $('#calque').innerHTML = '';
        // l'enveloppe de la ligne montre la roue ; le reste de l'écran est bloqué pendant l'envoi
        const b = document.querySelector('[data-a="renvoyer"][data-v="' + v + '"]');
        if (b) b.classList.add('en-cours');
        return api('resa.renvoyer', { id: v, employe: S.employe }).then((res) => {
          S.liste.renvois[v] = res.heure; toast('E-mail de ' + v + ' renvoyé à ' + res.a); rendreListe();
        }, (e) => toast('E-mail non envoyé : ' + e.message));
      }
      case 'annuler':
        if (!peutAnnuler()) { toast('Votre niveau ne permet pas d’annuler une réservation'); break; }
        S.liste.confirm = v; rendreListe(); break;
      case 'annuler-retour': S.liste.confirm = null; rendreListe(); break;
      case 'annuler-oui': case 'annuler-non':
        S.liste.confirm = null; actionResa(v, 'resa.annuler', { demandeClient: a === 'annuler-oui' }, 'Réservation annulée, retirée de l’agenda'); break;
      case 'retablir':
        if (!peutAnnuler()) { toast('Votre niveau ne permet pas de rétablir une réservation'); break; }
        actionResa(v, 'resa.retablir', {}, 'Réservation rétablie'); break;
      case 'cli-nouveau': ouvrirFormClient(false); break;
      case 'cli-modifier': ouvrirFormClient(true); break;
      case 'cli-enregistrer': return enregistrerClient();
      case 'cli-effacer': demanderEffacement(); break;
      case 'cli-effacer-oui': return effacerClient();
      case 'cli-importer': ouvrirImport(); break;
      case 'cli-import-ok': return confirmerImport();
      case 'cli-fermer': fermer(); break;
      case 'cli-tri': S.cli.tri = v; rendreClientsListe(); break;
      case 'cli-choisir': S.cli.info = ''; return chargerFiche(v);
      case 'cli-voir-effaces': S.cli.effaces = true; S.cli.bandeauVu = true; S.cli.q = ''; if ($('#cq')) $('#cq').value = ''; rendreClientsListe(); break;
      case 'cli-effaces-off': S.cli.effaces = false; rendreClientsListe(); break;
      case 'cli-bandeau-ok': S.cli.bandeauVu = true; rendreClientsListe(); break;
      case 'cli-reserver': {
        const f = S.cli.fiche.client, it = S.cli.items.find((x) => x.id === f.id) || { r: 0 };
        S.cmd = commandeVide(); S.cmd.client = { id: f.id, nom: f.nom, telephone: f.telephone, nb: it.r };
        S.cmd.suggestions = [S.cmd.client]; S.cmd.tel = chiffres(f.telephone); S.cmd.sansTel = !S.cmd.tel; S.cmd.onglet = 'panier';
        S.acces = null; S.vue = 'nouvelle'; rendre(); break;
      }
      case 'prod-jour': S.prod.date = v; S.prod.data = null; return chargerProd();
      case 'voir-resa': S.liste.q = v; S.liste.filtre = 'avenir'; S.liste.items = []; S.vue = 'reservations'; rendre(); break;
      case 'changer-employe': S.acces = null; S.cat = null; S.verrou = null; S.employe = ''; localStorage.removeItem('ilbancotest.employe'); rendre(); break;
      case 'choisir-employe': S.employe = v; localStorage.setItem('ilbancotest.employe', v); $('#calque').innerHTML = ''; rendre(); break;
      case 'effacer': c.demandeEffacer = true; rendreEntete(); break;
      case 'effacer-non': c.demandeEffacer = false; rendreEntete(); break;
      case 'effacer-oui': S.cmd = commandeVide(); rendreNouvelle(); break;
      case 'suivante': $('#calque').innerHTML = ''; rendreNouvelle(); break;
      case 'onglet': c.onglet = v; rendreOnglets(); rendreTravail(); break;
      case 'sans-tel': c.sansTel = !c.sansTel; c.tel = ''; c.client = null; c.suggestions = []; rendreColClient(); if (!c.sansTel && (c.nom || '').trim().length >= 2) chercherClients('nom'); majPartielle(); break;
      case 'vide-oui': $('#calque').innerHTML = ''; c.confirmeVide = true; return enregistrer();
      case 'vide-non': $('#calque').innerHTML = ''; break;
      case 'touche': {
        c.sansTel = false;
        let t = chiffres(c.tel);
        if (v === '⌫') t = t.slice(0, -1); else if (v === 'C') t = ''; else if (t.length < 10) t += v;
        c.tel = t; c.client = null; rendreColClient(); chercherClients('tel'); majPartielle(); break;
      }
      case 'choisir-client': {
        const s = c.suggestions[Number(v)]; if (!s) break;
        c.client = s; c.tel = chiffres(s.telephone); c.sansTel = !c.tel; c.nom = ''; rendreTravail(); majPartielle(); break;
      }
      case 'jour': choisirDate(v, false); break;
      case 'heure':
        // créneau complet : on demande d'abord, l'heure n'est choisie qu'après confirmation
        if (c.compteDate === c.date && compteDe(v) >= S.donnees.reglages.seuil_alerte) { if (navigator.vibrate) { try { navigator.vibrate([60, 50, 60]); } catch (er) { /* ignoré */ } } ouvrirComplet(v); break; }
        c.heure = v; c.garder = false; rendreTravail(); majPartielle(); break;
      case 'complet-alt': $('#calque').innerHTML = ''; c.heure = v; c.garder = false; c.alerteVue = null; rendreTravail(); majPartielle(); break;
      case 'complet-garder': $('#calque').innerHTML = ''; c.heure = v; c.garder = true; c.alerteVue = c.date + ' ' + v; rendreTravail(); majPartielle(); break;
      case 'complet-autre': $('#calque').innerHTML = ''; if (etat().conflit) c.heure = null; c.onglet = 'retrait'; rendreOnglets(); rendreTravail(); majPartielle(); break;
      case 'voir-conflit': c.onglet = 'retrait'; rendreOnglets(); rendreTravail(); majPartielle(); ouvrirComplet(c.heure); break;
      case 'famille': c.fam = v; c.pend = null; rendreTravail(); break;
      case 'type': {
        const f = famille(c.fam), t = f.types[Number(v)];
        // saisie « Clavier » : les options sont exclusives, la première est choisie d'office
        const editId = c.pend && c.pend.editId;
        c.pend = { type: t.nom, unite: 0, qte: qteDefaut(f, t), opts: f.saisie === 'clavier' && t.options.length ? [t.options[0]] : [], neuf: true, editId };
        rendreTravail(); if (f.saisie === 'clavier') rendreModalQte(); break;
      }
      case 'mq-annuler': c.pend = null; $('#calque').innerHTML = ''; rendreTravail(); break;
      case 'unite': c.pend.unite = Number(v); c.pend.uniteGardee = null; if (modalQteOuverte()) rendreModalQte(); else rendreTravail(); break;
      case 'moins': if (c.pend.qte > 1) c.pend.qte--; c.pend.neuf = false; rendreTravail(); break;
      case 'plus': c.pend.qte++; rendreTravail(); break;
      case 'qte': c.pend.qte = Number(v); rendreTravail(); break;
      case 'pq': {   // clavier de quantité : le premier chiffre remplace la quantité proposée
        const p = c.pend; let q = p.neuf ? '' : String(p.qte || '');
        if (v === 'C') q = ''; else if (v === '⌫') q = q.slice(0, -1); else if (q.length < 4) q = (q === '0' ? '' : q) + v;
        p.qte = Number(q) || 0; p.neuf = false;
        // mise à jour partielle : le clavier n'est pas redessiné, pour garder l'effet du toucher
        const tmp = document.createElement('div'); tmp.innerHTML = htmlModalQte();
        ['.pq-affichage', '.mq-ok'].forEach((sel) => { const a = $('#calque-qte ' + sel), b = tmp.querySelector(sel); if (a && b) a.replaceWith(b); });
        break;
      }
      case 'option': {
        const t = famille(c.fam).types.find((x) => x.nom === c.pend.type), o = t.options[Number(v)];
        if (modalQteOuverte()) { c.pend.opts = [o]; rendreModalQte(); break; }   // une seule option à la fois
        const i = c.pend.opts.indexOf(o);
        if (i >= 0) c.pend.opts.splice(i, 1); else c.pend.opts.push(o);
        rendreTravail(); break;
      }
      case 'ajouter': {
        const f = famille(c.fam), p = c.pend;
        if (!p || !(p.qte > 0)) { toast('Tapez une quantité'); break; }
        const ligne = { famille_id: f.id, type: p.type, quantite: p.qte, unite: UNITE_P(f, p), options: p.opts.slice() };
        const src = $('#calque-qte .mq-ok') || $('.barre-ajout .ajouter'), depart = src ? src.getBoundingClientRect() : null;
        const k = p.editId ? c.panier.findIndex((l) => l.id === p.editId) : -1;
        if (k >= 0) c.panier[k] = Object.assign({ id: p.editId }, ligne); else c.panier.push(Object.assign({ id: c.nid++ }, ligne));
        c.pend = null; if (modalQteOuverte()) { $('#calque').innerHTML = ''; toast(k >= 0 ? 'Panier mis à jour' : 'Ajouté au panier'); } else if (k >= 0) toast('Panier mis à jour');
        if (k >= 0 && modeEtapes()) c.onglet = 'verifier';
        rendreTravail(); majPartielle();
        if (depart) volerVersPanier(depart, f.texte, ligne.quantite, k >= 0 ? k : c.panier.length - 1);
        break;
      }
      case 'retirer': c.panier = c.panier.filter((l) => l.id !== Number(v)); if (c.pend && c.pend.editId === Number(v)) { c.pend = null; rendreTravail(); } majPartielle(); break;
      case 'modif-ligne': {
        // la ligne reste dans le panier ; elle n'est remplacée qu'au moment de « Mettre à jour le panier »
        const l = c.panier.find((x) => x.id === Number(v)); if (!l) break;
        const f = famille(l.famille_id);
        if (!f) { toast('Cette famille n’est plus au catalogue : retirez la ligne puis ajoutez un autre produit'); break; }
        const ui = f.unites.indexOf(l.unite);
        c.fam = f.id; c.onglet = 'panier';
        c.pend = { type: l.type, unite: ui >= 0 ? ui : 0, qte: l.quantite, opts: l.options.slice(), neuf: true, editId: l.id, uniteGardee: ui >= 0 ? null : l.unite };
        rendreOnglets(); rendreTravail(); majPartielle();
        if (ui < 0) toast('L’unité « ' + l.unite + ' » n’est plus au catalogue : elle est gardée si vous ne la changez pas');
        if (f.saisie === 'clavier') rendreModalQte();
        break;
      }
      case 'annuler-modif': c.pend = null; rendreTravail(); majPartielle(); break;
      case 'enregistrer': return enregistrer();
      case 'installer-lien': {
        let u; try { u = new URL(($('#lien-install').value || '').trim()); } catch (e) { toast('Lien non reconnu'); break; }
        const a2 = u.searchParams.get('api'), k2 = u.searchParams.get('cle');
        if (!a2 || !k2) { toast('Le lien doit contenir api= et cle='); break; }
        localStorage.setItem(CFG_CLE, JSON.stringify({ api: a2, cle: k2 }));
        location.href = location.pathname + '?api=' + encodeURIComponent(a2) + '&cle=' + encodeURIComponent(k2);
        break;
      }
    }
  }

  /* Opérations qui attendent le serveur : les autres boutons sont bloqués jusqu'à la réponse,
     pour éviter les touches répétées. Le bouton touché montre une roue. */
  let verrouGlobal = 0;
  function verrouiller(p, el) {
    verrouGlobal++;
    document.body.classList.add('occupe');
    if (el && el.isConnected) el.classList.add('en-cours');
    const fin = () => {
      verrouGlobal = Math.max(0, verrouGlobal - 1);
      if (!verrouGlobal) { document.body.classList.remove('occupe'); $$('.en-cours').forEach((x) => x.classList.remove('en-cours')); }
    };
    p.then(fin, fin);
  }
  window.ILBANCO_occupe = () => verrouGlobal;
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (verrouGlobal) { if (el) { e.preventDefault(); e.stopPropagation(); } return; }
    if (!el || el.disabled) return;
    const p = action(el.dataset.a, el.dataset.v, el);
    if (p && typeof p.then === 'function') verrouiller(p, el);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'cat-ajout') { e.preventDefault(); validerAjoutCat(); }
    else if (e.target.id === 'reg-nouveau') { e.preventDefault(); actionReglages('reg-ajout-emp'); }
    else if (e.target.id === 'cat-nom' || e.target.classList.contains('cat-type-nom')) e.target.blur();
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'nom') { S.cmd.nom = e.target.value; if (!S.cmd.client) chercherClients('nom'); majPartielle(); }
    else if (e.target.id === 'note') { const avant = etat(); S.cmd.note = e.target.value; const apres = etat(); if (avant.manque.join() !== apres.manque.join() || avant.panier !== apres.panier || S.cmd.demandeVide) { S.cmd.demandeVide = false; rendreOnglets(); rendreRecap(false); } }
    else if (e.target.id === 'q') { S.liste.q = e.target.value; rendreListe(); }
    else if (e.target.id === 'cq') { S.cli.q = e.target.value; rendreClientsListe(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset && e.target.dataset.regH && S.reg && S.reg.data) {
      const [i, k, b] = e.target.dataset.regH.split('-').map(Number);
      const H = JSON.parse(JSON.stringify(S.reg.data.horaires)); H[i][k][b] = e.target.value;
      const pr = ecrireHoraires(H); if (pr) verrouiller(pr, e.target); return;
    }
    if (e.target.id === 'cat-nom') { const f = famCat(); if (f && e.target.value.trim()) { f.nom = e.target.value.trim(); catChange(true); } return; }
    if (e.target.classList.contains('cat-type-nom')) { const f = famCat(), t = f && f.types[+e.target.dataset.i]; if (t && e.target.value.trim()) { t.nom = e.target.value.trim(); catChange(false); } return; }
    if (e.target.id === 'autre-date' && e.target.value) {
      if (!ouvert(e.target.value)) { toast('La boutique est fermée ce jour-là'); }
      choisirDate(e.target.value, true);
    }
  });

  /* ---------------- Démarrage ---------------- */
  async function demarrer() {
    if (!CFG) return rendre();
    $('#vue').innerHTML = '<div class="bientot">Chargement…</div>';
    try {
      const r = await api('demarrage');
      S.donnees = r;
      syncClients(); chargerDemandes(true);
      if (!r.reglages.agenda_ok) toast('Attention : agenda Google introuvable, voir le guide d’installation');
      rendre();
    } catch (e) {
      $('#vue').innerHTML = '<div class="bientot"><h1>Connexion impossible</h1><div>' + esc(e.message) + '</div><button class="btn plein" onclick="location.reload()">Réessayer</button></div>';
    }
  }
  if ('serviceWorker' in navigator) {
    // vérifie à chaque ouverture s'il existe une nouvelle version, et recharge une fois quand elle est installée
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => { try { reg.update(); } catch (e) { /* ignoré */ } }).catch(() => {});
    let recharge = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (recharge) return; recharge = true; location.reload(); });
  }
  window.ILBANCO = { S: S, etat: etat };
  demarrer();
})();
