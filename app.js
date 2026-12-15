/* Il Banco by Salute! — interface tablette · version 1, étape 1 */
(function () {
  'use strict';

  /* ---------------- Outils ---------------- */
  const $ = (s) => document.querySelector(s);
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
    nouvelle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    production: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
    reservations: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    clients: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.6 3 2.4 3 5.2"/>',
    catalogue: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    corbeille: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    alerte: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'
  };
  const NAV = [['nouvelle', 'Nouvelle'], ['production', 'Production'], ['reservations', 'Réservations'], ['clients', 'Clients'], ['catalogue', 'Catalogue'], ['reglages', 'Réglages']];
  const ETAPES = { clients: 3, catalogue: 4, reglages: 4 };

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('vu');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('vu'), 3500);
  }

  /* ---------------- Configuration de l'appareil ---------------- */
  const CFG_CLE = 'ilbanco.config';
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
    vue: 'nouvelle', donnees: null, employe: localStorage.getItem('ilbanco.employe') || '',
    cmd: null
  };
  function commandeVide() {
    return { onglet: 'client', fam: null, pend: null, panier: [], nid: 1, tel: '', client: null, suggestions: [], recherche: false,
      nom: '', date: null, autreDate: false, heure: null, garder: false, compte: {}, compteDate: null, note: '', envoi: false };
  }
  S.cmd = commandeVide();

  /* ---------------- Calculs ---------------- */
  function creneaux() {
    const out = [];
    const ajout = (a, b) => { for (let t = a; t <= b; t += 15) out.push(pad(Math.floor(t / 60)) + ':' + pad(t % 60)); };
    ajout(600, 825); ajout(960, 1200);
    return out;
  }
  const CRENEAUX = creneaux();
  function ouvert(dateIso, demi) {
    const R = S.donnees.reglages;
    if ((R.fermetures || []).indexOf(dateIso) >= 0) return false;
    const o = R.ouverture[(deIso(dateIso).getDay() + 6) % 7] || [1, 1];
    return demi == null ? !!(o[0] || o[1]) : !!o[demi];
  }
  function famille(id) { return S.donnees.familles.find((f) => f.id === id); }
  function pluriel(q, u) { return q > 1 && u !== 'pers.' && u.indexOf(' ') < 0 && !/s$/.test(u) ? 's' : ''; }

  function compteDe(v) {
    const c = S.cmd;
    const n = c.compte[v] || 0;
    return c.editId && c.orig && c.date === c.orig.date && v === c.orig.heure ? Math.max(0, n - 1) : n;
  }
  function etat() {
    const c = S.cmd;
    const nom = c.client ? c.client.nom : c.nom.trim();
    const telOk = chiffres(c.tel).length === 10;
    const nb = c.heure ? compteDe(c.heure) : 0;
    const seuil = S.donnees.reglages.seuil_alerte;
    const conflit = !!(c.date && c.heure && c.compteDate === c.date && nb > seuil && !c.garder);
    const manque = [];
    if (!nom) manque.push('nom du client');
    if (!telOk) manque.push('téléphone (10 chiffres)');
    if (!c.date) manque.push('date');
    if (!c.heure) manque.push('heure');
    if (!c.panier.length) manque.push('au moins un produit');
    return { nom, telOk, nb, seuil, conflit, manque,
      client: !!nom && telOk, retrait: !!(c.date && c.heure), panier: c.panier.length > 0 };
  }

  function libelleDate(dIso) {
    const d = deIso(dIso), auj = iso(new Date()), dem = iso(new Date(Date.now() + 864e5));
    const base = JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
    return dIso === auj ? "Aujourd'hui · " + base : (dIso === dem ? 'Demain · ' + base : base);
  }

  /* ---------------- Rendu : rail ---------------- */
  function rendreRail() {
    const e = S.donnees ? S.donnees.employes.find((x) => x.nom === S.employe) : null;
    $('#rail').innerHTML = '<div class="logo"><b>IB</b><span>Il Banco<br>by Salute!</span></div>' +
      NAV.map((n) => '<button class="nav' + (S.vue === n[0] ? ' actif' : '') + '" data-a="nav" data-v="' + n[0] + '">' + SVG(ICONES[n[0]]) + n[1] + '</button>').join('') +
      '<div class="espace"></div>' +
      (e ? '<button class="moi" data-a="changer-employe" aria-label="Changer d’employé"><span class="avatar" style="background:' + esc(e.couleur) + '">' + esc(e.initiales) + '</span>' + esc(e.nom) + '</button>' : '');
  }

  /* ---------------- Rendu : vues ---------------- */
  function rendre() {
    if (!CFG) return rendreInstallation();
    if (!S.donnees) return;
    if (!S.employe || !S.donnees.employes.some((x) => x.nom === S.employe)) return rendreEmployes();
    $('#calque').innerHTML = '';
    rendreRail();
    if (S.vue === 'nouvelle') rendreNouvelle();
    else if (S.vue === 'reservations') { rendreReservations(); chargerListe(); }
    else if (S.vue === 'production') { rendreProduction(); chargerProd(); }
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

  function rendreNouvelle() {
    $('#vue').innerHTML =
      '<div class="entete" id="entete"></div>' +
      '<div class="onglets" id="onglets"></div>' +
      '<div class="corps"><section class="travail" id="travail"></section>' +
      '<aside class="recap" id="recap"></aside></div>';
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
    const resumeClient = E.nom && E.telOk ? E.nom : (E.nom ? E.nom + ' · tél. ?' : (E.telOk ? parDeux(chiffres(c.tel)) + ' · nom ?' : '— à saisir'));
    const resumeRetrait = c.date ? libelleDate(c.date) + ' · ' + (c.heure ? hLabel(c.heure) : 'heure ?') : '— à saisir';
    const resumePanier = c.panier.length ? c.panier.length + ' article' + (c.panier.length > 1 ? 's' : '') : '— vide';
    const def = [['client', 'Client', resumeClient, E.client], ['retrait', 'Retrait', resumeRetrait, E.retrait], ['panier', 'Panier', resumePanier, E.panier]];
    $('#onglets').innerHTML = def.map((d, i) => {
      const charge = d[0] === 'retrait' && E.conflit;
      const badge = charge ? '<span class="badge charge">créneau chargé</span>' : (d[3] ? '<span class="badge ok">ok</span>' : '<span class="badge non">à faire</span>');
      return '<button class="onglet' + (c.onglet === d[0] ? ' actif' : '') + '" data-a="onglet" data-v="' + d[0] + '"><span class="t">' + (i + 1) + ' · ' + d[1] + badge + '</span><span class="r">' + esc(d[2]) + '</span></button>';
    }).join('');
  }

  function rendreTravail() {
    const c = S.cmd;
    const el = $('#travail');
    if (c.onglet === 'client') el.innerHTML = htmlClient();
    else if (c.onglet === 'retrait') el.innerHTML = htmlRetrait();
    else el.innerHTML = htmlPanier();
  }

  function htmlClient() {
    const c = S.cmd;
    const touches = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];
    const t = chiffres(c.tel);
    let titre = t.length < 2 ? 'Tapez le numéro : les clients connus apparaissent' : (c.recherche ? 'Recherche…' : (c.suggestions.length ? 'Clients connus — touchez pour choisir' : 'Numéro inconnu : nouveau client'));
    let h = '<div class="client"><div class="clavier">' +
      touches.map((k) => '<button data-a="touche" data-v="' + k + '" aria-label="' + (k === '⌫' ? 'Effacer un chiffre' : k === 'C' ? 'Effacer le numéro' : k) + '">' + k + '</button>').join('') +
      '</div><div class="col"><div class="etiquette">Téléphone</div><div class="affichage">' + (t ? parDeux(t) : '06 __ __ __ __') + '</div>' +
      '<div class="etiquette">' + titre + '</div>' +
      c.suggestions.map((s, i) => '<button class="suggestion' + (c.client && c.client.id === s.id ? ' on' : '') + '" data-a="choisir-client" data-v="' + i + '"><b>' + esc(s.nom) + '</b><span>' + esc(s.telephone) + ' · ' + s.nb + ' réservation' + (s.nb > 1 ? 's' : '') + '</span></button>').join('');
    if (!c.client) {
      h += '<label for="nom" class="etiquette">Nom du client (clavier ou dictée) — obligatoire</label>' +
        '<input id="nom" class="champ" autocomplete="off" placeholder="Nom du client" value="' + esc(c.nom) + '">';
    }
    return h + '</div></div>';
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
        const n = compteDe(v), plein = n > S.donnees.reglages.seuil_alerte;
        const passe = estAuj && (Number(v.slice(0, 2)) * 60 + Number(v.slice(3))) <= minNow;
        return '<button class="puce creneau' + (plein ? ' charge' : '') + (c.heure === v ? ' on' : '') + '" data-a="heure" data-v="' + v + '"' + (passe ? ' disabled' : '') + '><b>' + hLabel(v) + '</b><span>' + (n ? n + ' rés.' : '') + '</span></button>';
      }).join('') + '</div>';
    };
    h += '<div class="ligne-flex"><span class="etiquette" style="flex:1">Le chiffre = réservations déjà prévues sur le créneau</span>' + (charge ? '<span class="etiquette">Vérification…</span>' : '') + '</div>';
    h += bloc('Matin · 10h – 13h45', CRENEAUX.filter((v) => v < '14:00'), 0);
    h += bloc('Après-midi · 16h – 20h', CRENEAUX.filter((v) => v >= '14:00'), 1);
    const E = etat();
    if (E.conflit) {
      const versMin = (v) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
      const cible = versMin(c.heure);
      const alts = CRENEAUX.filter((v) => ouvert(c.date, v < '14:00' ? 0 : 1) && compteDe(v) <= E.seuil - 1 && !(estAuj && versMin(v) <= minNow))
        .sort((a, b) => Math.abs(versMin(a) - cible) - Math.abs(versMin(b) - cible)).slice(0, 3).sort();
      h += '<div class="bandeau" role="alert"><div class="titre ligne-flex">' + SVG(ICONES.alerte, 22) + 'Déjà ' + E.nb + ' réservations à ' + hLabel(c.heure) + ' ce jour-là</div>' +
        '<div class="ligne-flex"><span class="etiquette" style="color:var(--ambre)">Proposer :</span>' +
        alts.map((v) => '<button class="alt" data-a="heure" data-v="' + v + '">' + hLabel(v) + ' <span style="font-weight:500;font-size:13px">· ' + (compteDe(v) ? compteDe(v) + ' rés.' : 'libre') + '</span></button>').join('') +
        '<span style="flex:1"></span><button class="lien" data-a="garder">Garder ' + hLabel(c.heure) + '</button></div></div>';
    }
    return h;
  }

  function htmlPanier() {
    const c = S.cmd, F = S.donnees.familles;
    if (!c.fam && F.length) c.fam = F[0].id;
    const f = famille(c.fam);
    let h = '<div class="grille g6">' + F.map((x) => '<button class="famille" data-a="famille" data-v="' + x.id + '" style="background:' + esc(x.fond) + ';color:' + esc(x.texte) + ';border-color:' + (x.id === c.fam ? esc(x.texte) : 'transparent') + '">' + esc(x.nom) + '</button>').join('') + '</div>';
    if (!f) return h;
    h += '<div class="etiquette">' + esc(f.nom) + ' — choisir le type</div><div class="grille g3">' +
      f.types.map((t, i) => '<button class="puce type' + (c.pend && c.pend.type === t.nom ? ' on' : '') + '" data-a="type" data-v="' + i + '">' + esc(t.nom) + '</button>').join('') + '</div>';
    const p = c.pend;
    if (p) {
      const t = f.types.find((x) => x.nom === p.type) || { options: [] };
      h += '<div class="reglage"><div class="ligne-flex"><b style="font-size:17px;margin-right:6px">' + esc(p.type) + '</b>' +
        f.unites.map((u, i) => '<button class="puce' + (p.unite === i ? ' on' : '') + '" data-a="unite" data-v="' + i + '">' + esc(u) + '</button>').join('') + '</div>' +
        '<div class="ligne-flex"><button class="pm" data-a="moins" aria-label="Moins">−</button><div class="qte">' + p.qte + '</div><button class="pm" data-a="plus" aria-label="Plus">+</button><span style="width:12px"></span>' +
        f.raccourcis.map((n) => '<button class="puce rapide' + (p.qte === n ? ' on' : '') + '" data-a="qte" data-v="' + n + '">' + n + '</button>').join('') + '</div>';
      if (t.options.length) {
        h += '<div class="ligne-flex"><span class="etiquette">Options (plusieurs possibles)</span>' +
          t.options.map((o, i) => '<button class="puce' + (p.opts.indexOf(o) >= 0 ? ' on' : '') + '" data-a="option" data-v="' + i + '">' + esc(o) + '</button>').join('') + '</div>';
      }
      h += '<button class="ajouter" data-a="ajouter">Ajouter au panier</button></div>';
    }
    return h;
  }

  function rendreRecap(complet) {
    const c = S.cmd, E = etat();
    const retrait = c.date ? libelleDate(c.date) + (c.heure ? ' · ' + hLabel(c.heure) : ' · heure ?') : '— à saisir';
    const pret = E.manque.length === 0 && !c.envoi;
    const haut = '<h2>Récapitulatif</h2><div class="qui"><span>Client · </span><strong>' + esc(E.nom || '— à saisir') + '</strong>' + (E.telOk ? ' · ' + parDeux(chiffres(c.tel)) : '') +
      '<br><span>Retrait · </span><strong>' + esc(retrait) + '</strong></div>' +
      '<div class="lignes">' + (c.panier.length ? c.panier.map((l) => '<div class="ligne"><div class="txt"><b>' + esc((PREFIXES[l.famille_id] || '') + l.type) + '</b><span>' + l.quantite + ' ' + esc(l.unite) + pluriel(l.quantite, l.unite) + (l.options.length ? ' · ' + esc(l.options.join(', ')) : '') + '</span></div>' +
        '<button class="corbeille" data-a="retirer" data-v="' + l.id + '" aria-label="Retirer la ligne">' + SVG(ICONES.corbeille, 22) + '</button></div>').join('') : '<div class="etiquette">Panier vide</div>') + '</div>';
    const bas = '<div class="manque" id="manque">' + (E.manque.length ? 'À compléter : ' + E.manque.join(', ') : '') + '</div>' +
      '<button class="enregistrer' + (pret ? ' pret' : '') + '" id="enregistrer" data-a="enregistrer">' + (c.envoi ? 'Enregistrement…' : (c.editId ? 'Enregistrer les modifications' : 'Enregistrer la réservation')) + '</button>';
    if (complet || !$('#note')) {
      $('#recap').innerHTML = '<div id="recap-haut" style="display:contents">' + haut + '</div>' +
        '<label for="note" class="etiquette">Note (facultatif)</label><textarea id="note" class="note" placeholder="Allergie, message, emballage…">' + esc(c.note) + '</textarea>' +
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
  S.liste = { filtre: 'semaine', q: '', items: [], charge: false, confirm: null, occupe: {} };
  S.prod = { date: null, data: null, charge: false };

  function niveauMoi() { const e = S.donnees.employes.find((x) => x.nom === S.employe); return e ? e.niveau : ''; }
  function peutAnnuler() { const n = niveauMoi(); return n === 'Intervenant' || n === 'Gérant'; }
  function decale(n) { const d = new Date(); d.setHours(0, 0, 0, 0); return iso(new Date(d.getTime() + n * 864e5)); }
  function periode(f) {
    return { auj: [decale(0), decale(0)], demain: [decale(1), decale(1)], semaine: [decale(0), decale(6)], avenir: [decale(0), decale(400)], passees: [decale(-30), decale(-1)] }[f];
  }
  function annulee(r) { return String(r.statut).indexOf('Annulée') === 0; }

  async function chargerListe() {
    const L = S.liste, p = periode(L.filtre);
    L.charge = true; if (S.vue === 'reservations') rendreListe();
    try { const r = await api('resa.lister', { du: p[0], au: p[1] }); L.items = r.reservations; if (L.filtre === 'passees') L.items.reverse(); }
    catch (e) { toast(e.message); }
    L.charge = false; if (S.vue === 'reservations') rendreListe();
  }

  function rendreReservations() {
    $('#vue').innerHTML = '<div class="entete"><h1>Réservations</h1><button class="btn" data-a="rafraichir" aria-label="Actualiser">Actualiser</button><button class="btn plein" data-a="nav" data-v="nouvelle">+ Nouvelle commande</button></div>' +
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
      h += '<div class="resa' + (an ? ' annulee' : '') + (occ ? ' chargement' : '') + '">' +
        '<div class="heure">' + hLabel(r.heure) + '</div>' +
        '<div class="infos"><div class="nom">' + esc(r.nom) + ' <span>· ' + esc(r.telephone) + '</span></div>' +
        '<div class="resume">' + esc(r.resume) + '</div>' +
        '<div class="meta">Réf. ' + esc(r.id) + ' · prise par ' + esc(r.employe) + (r.note ? ' · <b>Note :</b> ' + esc(r.note) : '') + (an && r.annule_par ? ' · annulée par ' + esc(r.annule_par) : '') + '</div></div>';
      if (L.confirm === r.id) {
        h += '<span class="question">Annulation à la demande du client ?</span>' +
          '<button class="btn danger" data-a="annuler-oui" data-v="' + r.id + '">Oui</button>' +
          '<button class="btn danger" data-a="annuler-non" data-v="' + r.id + '">Non</button>' +
          '<button class="btn" data-a="annuler-retour">Ne pas annuler</button>';
      } else if (an) {
        h += '<span class="statut st-x">' + esc(r.statut) + '</span><button class="btn" data-a="retablir" data-v="' + r.id + '">Rétablir</button>';
      } else {
        h += '<button class="statut ' + (CLS_STATUT[r.statut] || 'st-a') + '" data-a="statut" data-v="' + r.id + '" aria-label="Changer le statut">' + esc(r.statut) + '</button>' +
          '<button class="btn" data-a="modifier" data-v="' + r.id + '">Modifier</button>' +
          '<button class="corbeille grand" data-a="annuler" data-v="' + r.id + '" aria-label="Annuler la réservation">' + SVG(ICONES.corbeille, 24) + '</button>';
      }
      h += '</div>';
    });
    $('#liste').innerHTML = h;
  }

  async function actionResa(id, act, donnees, okMsg) {
    const L = S.liste;
    L.occupe[id] = true; rendreListe();
    try {
      const r = await api(act, Object.assign({ id: id, employe: S.employe }, donnees || {}));
      if (okMsg) toast(okMsg + ((r.avertissements || []).length ? ' · ' + r.avertissements.join(' · ') : ''));
    } catch (e) { toast(e.message); }
    delete L.occupe[id];
    await chargerListe();
  }

  function ouvrirModification(id) {
    const r = S.liste.items.find((x) => x.id === id);
    if (!r) return;
    const c = commandeVide();
    c.editId = r.id; c.orig = { date: r.date, heure: r.heure };
    c.onglet = 'panier'; c.tel = chiffres(r.telephone); c.nom = r.nom; c.client = null;
    c.date = r.date; c.autreDate = r.date > decale(6); c.heure = r.heure; c.note = r.note || '';
    c.panier = r.lignes.map((l) => ({ id: c.nid++, famille_id: l.famille_id, type: l.type, quantite: Number(l.quantite), unite: l.unite, options: l.options || [] }));
    S.cmd = c; S.vue = 'nouvelle'; rendre(); chargerCompte(r.date);
  }

  /* ---------------- Étape 2 : Production ---------------- */
  function qteTexte(unites) {
    return Object.keys(unites).map((u) => unites[u] + ' ' + u + pluriel(unites[u], u)).join(' + ');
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
      return '<button class="puce jour' + (P.date === d ? ' on' : '') + '" data-a="prod-jour" data-v="' + d + '"><b>' + (i === 0 ? "Aujourd'hui" : i === 1 ? 'Demain' : JOURS_L[dd.getDay()]) + '</b><span>' + dd.getDate() + ' ' + MOIS[dd.getMonth()] + (n ? ' · ' + n + ' rés.' : '') + '</span></button>';
    }).join('');
    if (!D) { $('#prod-blocs').innerHTML = '<div class="bientot">Chargement…</div>'; $('#prod-retraits').innerHTML = ''; return; }
    $('#prod-info').textContent = D.retraits.length + ' réservation' + (D.retraits.length > 1 ? 's' : '') + ' · ' + libelleDate(P.date) + (P.charge ? ' · actualisation…' : '');
    $('#prod-blocs').innerHTML = D.blocs.length ? D.blocs.map((b) =>
      '<div class="bloc"><div class="bloc-tete" style="background:' + esc(b.fond) + ';color:' + esc(b.texte) + '"><span>' + esc(b.nom) + '</span><span>' + esc(qteTexte(b.total)) + '</span></div>' +
      b.lignes.map((l) => '<div class="bloc-ligne"><span>' + esc(l.type) + (l.options ? '<small> · ' + esc(l.options) + '</small>' : '') + '</span><b>' + esc(qteTexte(l.unites)) + '</b></div>').join('') + '</div>'
    ).join('') : '<div class="bientot">Rien à préparer ce jour-là.</div>';
    $('#prod-retraits').innerHTML = '<h2>Retraits de la journée</h2><div class="lignes">' + (D.retraits.length ? D.retraits.map((r) =>
      '<button class="retrait" data-a="voir-resa" data-v="' + esc(r.nom) + '"><span class="h">' + hLabel(r.heure) + '</span><span class="t"><b>' + esc(r.nom) + '</b><span>' + esc(r.resume) + '</span></span><span class="statut mini ' + (CLS_STATUT[r.statut] || 'st-a') + '">' + esc(r.statut) + '</span></button>').join('')
      : '<div class="etiquette">Aucun retrait.</div>') + '</div>';
  }

  setInterval(() => {
    if (document.hidden || !S.donnees) return;
    if (S.vue === 'production') chargerProd();
    else if (S.vue === 'reservations' && !S.liste.confirm && !Object.keys(S.liste.occupe).length) chargerListe();
  }, 60000);

  /* ---------------- Actions ---------------- */
  let rechercheTimer, rechercheNum = 0;
  function chercherClients() {
    const c = S.cmd, t = chiffres(c.tel);
    clearTimeout(rechercheTimer);
    if (t.length < 2) { c.suggestions = []; c.recherche = false; return; }
    c.recherche = true;
    const n = ++rechercheNum;
    rechercheTimer = setTimeout(async () => {
      try {
        const r = await api('clients.chercher', { q: t });
        if (n !== rechercheNum) return;
        c.suggestions = r.clients;
      } catch (e) { toast(e.message); c.suggestions = []; }
      c.recherche = false;
      if (S.cmd === c && c.onglet === 'client') rendreTravail();
    }, 300);
  }

  async function chargerCompte(date) {
    const c = S.cmd;
    try {
      const r = await api('creneaux.compter', { date: date });
      if (S.cmd !== c || c.date !== date) return;
      c.compte = r.compte; c.compteDate = date;
    } catch (e) { toast(e.message); }
    if (S.cmd === c) { if (c.onglet === 'retrait') rendreTravail(); majPartielle(); }
  }

  function choisirDate(d, autre) {
    const c = S.cmd;
    c.date = d; c.autreDate = !!autre; c.garder = false; c.compte = {}; c.compteDate = null;
    if (c.heure && !ouvert(d, c.heure < '14:00' ? 0 : 1)) c.heure = null;
    rendreTravail(); majPartielle();
    chargerCompte(d);
  }

  async function enregistrer() {
    const c = S.cmd, E = etat();
    if (E.manque.length || c.envoi) { if (E.manque.length) toast('À compléter : ' + E.manque.join(', ')); return; }
    c.envoi = true; rendreRecap(false);
    try {
      const r = await api(c.editId ? 'resa.modifier' : 'resa.creer', {
        id: c.editId, employe: S.employe, nom: E.nom, telephone: chiffres(c.tel), date: c.date, heure: c.heure, note: c.note,
        lignes: c.panier.map((l) => ({ famille_id: l.famille_id, type: l.type, quantite: l.quantite, unite: l.unite, options: l.options }))
      });
      const resume = E.nom + ' · ' + libelleDate(c.date) + ' · ' + hLabel(c.heure);
      const modif = !!c.editId;
      $('#calque').innerHTML = '<div class="calque"><div class="boite" role="dialog" aria-label="Réservation enregistrée"><h2>' + (modif ? 'Réservation modifiée' : 'Réservation enregistrée') + '</h2>' +
        '<p><strong>' + esc(resume) + '</strong><br>Réf. ' + esc(r.id) + (r.avertissements && r.avertissements.length ? '' : (modif ? ' · agenda mis à jour' : ' · ajoutée à Google Agenda')) + '</p>' +
        (r.avertissements || []).map((a) => '<p style="color:var(--ambre);font-weight:600">' + esc(a) + '</p>').join('') +
        '<div class="actions">' + (modif ? '<button class="btn plein" data-a="retour-liste">Retour aux réservations</button>' : '<button class="btn plein" data-a="suivante">Nouvelle commande</button>') + '</div></div></div>';
      S.cmd = commandeVide();
    } catch (e) {
      c.envoi = false; rendreRecap(false);
      toast('Non enregistrée : ' + e.message);
    }
  }

  function action(a, v, el) {
    const c = S.cmd;
    switch (a) {
      case 'nav': if (v === 'nouvelle' && c.editId) S.cmd = commandeVide(); S.vue = v; rendre(); break;
      case 'abandonner': S.cmd = commandeVide(); S.vue = 'reservations'; rendre(); break;
      case 'retour-liste': $('#calque').innerHTML = ''; S.vue = 'reservations'; rendre(); break;
      case 'rafraichir': if (S.vue === 'production') chargerProd(); else chargerListe(); break;
      case 'filtre': S.liste.filtre = v; S.liste.items = []; S.liste.confirm = null; chargerListe(); break;
      case 'statut': {
        const r = S.liste.items.find((x) => x.id === v); if (!r) break;
        const avant = r.statut; r.statut = STATUTS[(STATUTS.indexOf(r.statut) + 1) % STATUTS.length]; rendreListe();
        api('resa.statut', { id: v, statut: r.statut }).catch((e) => { r.statut = avant; rendreListe(); toast(e.message); });
        break;
      }
      case 'modifier': ouvrirModification(v); break;
      case 'annuler':
        if (!peutAnnuler()) { toast('L’annulation est réservée aux Intervenants et au Gérant'); break; }
        S.liste.confirm = v; rendreListe(); break;
      case 'annuler-retour': S.liste.confirm = null; rendreListe(); break;
      case 'annuler-oui': case 'annuler-non':
        S.liste.confirm = null; actionResa(v, 'resa.annuler', { demandeClient: a === 'annuler-oui' }, 'Réservation annulée, retirée de l’agenda'); break;
      case 'retablir':
        if (!peutAnnuler()) { toast('Rétablir est réservé aux Intervenants et au Gérant'); break; }
        actionResa(v, 'resa.retablir', {}, 'Réservation rétablie'); break;
      case 'prod-jour': S.prod.date = v; S.prod.data = null; chargerProd(); break;
      case 'voir-resa': S.liste.q = v; S.liste.filtre = 'avenir'; S.liste.items = []; S.vue = 'reservations'; rendre(); break;
      case 'changer-employe': S.employe = ''; localStorage.removeItem('ilbanco.employe'); rendre(); break;
      case 'choisir-employe': S.employe = v; localStorage.setItem('ilbanco.employe', v); $('#calque').innerHTML = ''; rendre(); break;
      case 'effacer': c.demandeEffacer = true; rendreEntete(); break;
      case 'effacer-non': c.demandeEffacer = false; rendreEntete(); break;
      case 'effacer-oui': S.cmd = commandeVide(); rendreNouvelle(); break;
      case 'suivante': $('#calque').innerHTML = ''; rendreNouvelle(); break;
      case 'onglet': c.onglet = v; rendreOnglets(); rendreTravail(); break;
      case 'touche': {
        let t = chiffres(c.tel);
        if (v === '⌫') t = t.slice(0, -1); else if (v === 'C') t = ''; else if (t.length < 10) t += v;
        c.tel = t; c.client = null; chercherClients(); rendreTravail(); majPartielle(); break;
      }
      case 'choisir-client': {
        const s = c.suggestions[Number(v)];
        c.client = s; c.tel = chiffres(s.telephone); c.nom = ''; rendreTravail(); majPartielle(); break;
      }
      case 'jour': choisirDate(v, false); break;
      case 'heure': c.heure = v; c.garder = false; rendreTravail(); majPartielle(); break;
      case 'garder': c.garder = true; rendreTravail(); majPartielle(); break;
      case 'famille': c.fam = v; c.pend = null; rendreTravail(); break;
      case 'type': {
        const f = famille(c.fam), t = f.types[Number(v)];
        c.pend = { type: t.nom, unite: 0, qte: f.raccourcis.length ? f.raccourcis[f.id === 'plat' && f.raccourcis.length > 2 ? 2 : 0] : 1, opts: [] };
        rendreTravail(); break;
      }
      case 'unite': c.pend.unite = Number(v); rendreTravail(); break;
      case 'moins': if (c.pend.qte > 1) c.pend.qte--; rendreTravail(); break;
      case 'plus': c.pend.qte++; rendreTravail(); break;
      case 'qte': c.pend.qte = Number(v); rendreTravail(); break;
      case 'option': {
        const t = famille(c.fam).types.find((x) => x.nom === c.pend.type), o = t.options[Number(v)];
        const i = c.pend.opts.indexOf(o);
        if (i >= 0) c.pend.opts.splice(i, 1); else c.pend.opts.push(o);
        rendreTravail(); break;
      }
      case 'ajouter': {
        const f = famille(c.fam), p = c.pend;
        c.panier.push({ id: c.nid++, famille_id: f.id, type: p.type, quantite: p.qte, unite: f.unites[p.unite] || '', options: p.opts.slice() });
        c.pend = null; rendreTravail(); majPartielle(); break;
      }
      case 'retirer': c.panier = c.panier.filter((l) => l.id !== Number(v)); majPartielle(); break;
      case 'enregistrer': enregistrer(); break;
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

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    action(el.dataset.a, el.dataset.v, el);
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'nom') { S.cmd.nom = e.target.value; majPartielle(); }
    else if (e.target.id === 'note') { S.cmd.note = e.target.value; }
    else if (e.target.id === 'q') { S.liste.q = e.target.value; rendreListe(); }
  });
  document.addEventListener('change', (e) => {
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
      if (!r.reglages.agenda_ok) toast('Attention : agenda Google introuvable, voir le guide d’installation');
      rendre();
    } catch (e) {
      $('#vue').innerHTML = '<div class="bientot"><h1>Connexion impossible</h1><div>' + esc(e.message) + '</div><button class="btn plein" onclick="location.reload()">Réessayer</button></div>';
    }
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.ILBANCO = { S: S, etat: etat };
  demarrer();
})();
