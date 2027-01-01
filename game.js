/* THE THIRD VOW — web prototype
   three empty cuts · you choose when to fill them · a cut is never taken back */

// ---------------------------------------------------------------- data
const TREES = [
  { id:'longguard',   name:'The Long Guard',    tier:'S', blurb:'Braced defence — store the hit and return it.',
    note:'"The safest tree in the realm."' },
  { id:'cuttingword', name:'The Cutting Word',  tier:'S', blurb:'Words said between blows land with them.',
    note:'"Loud. Fast. The duelling favourite."' },
  { id:'blackledger', name:'The Black Ledger',  tier:'A', blurb:'Borrow tomorrow\'s strength today. The debt collects.',
    note:'"Strong, if you can pay."' },
  { id:'secondwind',  name:'Second Wind',       tier:'A', blurb:'Once per fight, you do not die.',
    note:'"Every delver\'s insurance."' },
  { id:'cinder',      name:'Cinder',            tier:'A', blurb:'Fire that stacks.',
    note:'"Reliable damage."' },
  { id:'saltrunner',  name:'Salt-Runner',       tier:'B', blurb:'Speed and skid; a blow on the pass.',
    note:'"Good legs."' },
  { id:'lanternkeeper',name:'Lantern-Keeper',   tier:'B', blurb:'Light that burns the Hollowed and reveals blanks.',
    note:'"Useful down the road."' },
  { id:'wallsear',    name:'The Wall\'s Ear',   tier:'B', blurb:'Parry — then counter.',
    note:'"Timing tree. Rewarding."' },
  { id:'hearthbond',  name:'Hearthbond',        tier:'C', blurb:'Heal over time; share it with an ally.',
    note:'"A healer\'s crutch — groups only."' },
  { id:'gravewhisper',name:'Grave-Whisper',     tier:'C', blurb:'Ask the dead. Fear the Hollowed.',
    note:'"Lore tree. Not a fighter."' },
  { id:'stonessilence',name:'The Stone\'s Silence',tier:'C', blurb:'Shut an enemy\'s skill for two seconds.',
    note:'"No damage, no place."' },
  { id:'widow',       name:'The Widow\'s Patience', tier:'F', blurb:'Grants nothing for the first 60 seconds of combat.',
    note:'"Waste of a cut."', fine:'Fine print: every turn you do not attack adds a stack; your next Strike is ×2 per stack — uncapped.' },
  { id:'craven',      name:'The Craven',        tier:'F', blurb:'Gains a little power as you retreat.',
    note:'"A coward\'s tree."', fine:'Fine print: Fall Back heals 3 and adds +3 to every Strike for the rest of the fight — uncapped.' },
  { id:'emptyhand',   name:'The Empty Hand',    tier:'F', blurb:'You cannot equip a weapon.',
    note:'"A curse, not a tree."', fine:'Fine print: unarmed Strikes hit for 5 + Callus, and every strike adds +1 Callus — permanent, across the whole save.' },
  { id:'bookkeeper',  name:'The Bookkeeper',    tier:'F', blurb:'Adds tiny bonuses based on coin spent.',
    note:'"Who spends money in a dungeon?"', fine:'Fine print: +1 damage for every 100 coins you have ever spent. It counts the whole ledger.' },
];
const T = Object.fromEntries(TREES.map(t => [t.id, t]));

const ENCOUNTERS = [
  { id:'goblin', name:'GOBLIN SCOUT', img:'img/goblin.png', hp:28, dmg:4,
    blurb:'A scavenger of the green road — quick, mean, and laughing.' },
  { id:'orc', name:'ORC RAIDER', img:'img/orc.png', hp:50, dmg:7,
    blurb:'Big, tusked, and carrying somebody else\'s door as a shield.' },
  { id:'hollowed', name:'THE HOLLOWED', img:'img/hollowed.png', hp:65, dmg:8,
    blurb:'A man-shaped husk. His name was taken and the shape kept walking.' },
  { id:'margin', name:'THE MARGIN', img:'img/margin.png', hp:90, dmg:10,
    blurb:'Herald of the Unsigned. He edits names out of books — and now he is looking at yours.' },
  { id:'unsigned', name:'THE UNSIGNED', img:'img/unsigned.png', hp:150, dmg:12,
    blurb:'Once Ormund the Unbowed, first of the Vowbound. Now a hole shaped like a man.',
    phase2:true },
];

// ---------------------------------------------------------------- state
let S = loadSave();
let chosen = [null, null, null];
let enc = 0;
let E = null;
let busy = false;

function loadSave(){
  try {
    const d = JSON.parse(localStorage.getItem('tv_save') || '{}');
    return { callus: d.callus||0, goldSpent: d.goldSpent||2400, ng: d.ng||0, deepened: d.deepened||[] };
  } catch(e){ return { callus:0, goldSpent:2400, ng:0, deepened:[] }; }
}
function save(){ try { localStorage.setItem('tv_save', JSON.stringify(S)); } catch(e){} }

let P = null;  // per-run player
function newRunPlayer(){
  P = { hp:120, maxHp:120, dmg:10 };
  P.maxHp += 15*S.deepened.length; P.hp = P.maxHp;
  P.dmg += 2*S.deepened.length;
}

let st = null;
function resetStatus(){
  st = { turn:1, cds:{}, brace:false, stored:0, burn:0, evade:false, parry:false,
         silence:0, weak:0, ledgerBuff:0, ledgerDebt:0, widow:0, craven:0,
         secondWindUsed:false, blanked:null, blankDone:false };
}

// ---------------------------------------------------------------- helpers
const $ = s => document.querySelector(s);
function show(id){
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(id).classList.add('active');
}
function log(msg, cls){
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.innerHTML = msg;
  const l = $('#log'); l.appendChild(d); l.scrollTop = l.scrollHeight;
}
function clamp(n,a,b){ return Math.max(a, Math.min(b, n)); }

// ---------------------------------------------------------------- title / rite
$('#btn-rite').addEventListener('click', () => { renderRite(); show('#screen-rite'); });

function renderRite(){
  const slotsEl = $('#slots');
  slotsEl.innerHTML = '';
  for (let i=0;i<3;i++){
    const t = chosen[i] ? T[chosen[i]] : null;
    const d = document.createElement('div');
    d.className = 'slot' + (t ? ' filled' : '');
    d.innerHTML = t
      ? `<div class="cutnum">CUT ${i+1}</div><div class="sname">${t.name}</div><div class="stier">TIER ${t.tier}</div>`
      : `<div class="cutnum">CUT ${i+1}</div><div class="sname" style="color:#8b7a56">— empty —</div>`;
    d.addEventListener('click', () => { if (chosen[i]) { chosen[i]=null; renderRite(); } });
    slotsEl.appendChild(d);
  }
  const filled = chosen.filter(Boolean).length;
  $('#btn-delve').disabled = filled === 0;
  $('#btn-delve').textContent = filled < 3
    ? `ENTER THE ROAD — holding a cut (${filled}/3) →`
    : 'ENTER THE ROAD →';
  $('#rite-warn').textContent = filled < 3 && filled > 0
    ? 'Holding a cut is a choice. An empty cut can be filled later — when the right tree is in your hand.'
    : '';

  const cards = $('#cards'); cards.innerHTML = '';
  for (const t of TREES){
    const used = chosen.includes(t.id);
    const c = document.createElement('div');
    c.className = 'card' + (used ? ' used' : '');
    c.innerHTML = `<div class="top"><span class="nm">${t.name}</span><span class="tier ${t.tier}">${t.tier}</span></div>
      <div class="blurb">${t.blurb}</div>
      <div class="note">${t.note}</div>
      <div class="fine">${t.fine||''}</div>`;
    if (t.fine){ c.title = 'Click to reveal the fine print'; }
    c.addEventListener('click', () => {
      if (chosen.includes(t.id)) return;
      const i = chosen.indexOf(null);
      if (i === -1) return;
      chosen[i] = t.id;
      renderRite();
    });
    cards.appendChild(c);
  }
}
$('#btn-clear').addEventListener('click', () => { chosen = [null,null,null]; renderRite(); });
$('#btn-delve').addEventListener('click', () => { newRunPlayer(); if (window.startArena) startArena(); else { enc = 0; startEncounter(); } });

// ---------------------------------------------------------------- battle
function startEncounter(){
  const base = ENCOUNTERS[enc];
  const scale = 1 + 0.5*S.ng;
  E = { ...base, maxHp: Math.round(base.hp * scale), hp: Math.round(base.hp * scale),
        dmg: Math.round(base.dmg * (1 + 0.25*S.ng)) };
  resetStatus();
  $('#enc-name').textContent = base.name;
  $('#enemy-img').src = base.img;
  $('#enemy-blurb').textContent = base.blurb;
  $('#screen-delve').classList.add('active');
  show('#screen-delve');
  $('#log').innerHTML = '';
  log(`<span class="hl">${base.name}</span> rises. ${base.blurb}`, '');
  renderBattle();
}

function renderBattle(){
  $('#enemy-hpbar').style.width = clamp(E.hp/E.maxHp*100,0,100) + '%';
  $('#enemy-hp').textContent = `${Math.max(0,E.hp)} / ${E.maxHp}`;
  $('#player-hpbar').style.width = clamp(P.hp/P.maxHp*100,0,100) + '%';
  $('#player-hp').textContent = `${Math.max(0,Math.round(P.hp))} / ${P.maxHp}`;
  $('#pvow-name').textContent = chosen.filter(Boolean).map(id => T[id].name).join(' · ') || 'the Vowbound';
  $('#callus-line').textContent = chosen.includes('emptyhand') ? `Callus: ${S.callus} (permanent)` : '';
  const a = $('#actions'); a.innerHTML = '';
  for (const act of getActions()){
    const b = document.createElement('button');
    b.className = 'act';
    b.disabled = !!act.disabled;
    b.innerHTML = `<b>${act.label}</b><small>${act.desc}</small>`;
    b.addEventListener('click', () => doAction(act.id));
    a.appendChild(b);
  }
}

function getActions(){
  const acts = [];
  // strike
  if (chosen.includes('emptyhand')) {
    acts.push({ id:'strike', label:`Empty Hand Strike — ${5 + S.callus} dmg`, desc:'adds +1 Callus, permanently' });
  } else {
    acts.push({ id:'strike', label:'Strike', desc:'basic attack' });
  }
  acts.push({ id:'wait', label:'Wait — hold your cut', desc:'a turn not attacking' });

  const has = id => chosen.includes(id);
  const cd = id => st.cds[id] || 0;
  const locked = id => st.blanked === id;

  if (has('longguard')) acts.push({ id:'longguard', label:'Brace', desc:'block the next hit; store its damage', disabled: cd('longguard')>0 || locked('longguard') });
  if (has('cuttingword')) acts.push({ id:'cuttingword', label:'Cutting Word', desc:'12 dmg · enemy −25% for 2 turns', disabled: cd('cuttingword')>0 || locked('cuttingword') });
  if (has('blackledger')) acts.push({ id:'blackledger', label:'Borrow', desc:'+50% dmg 3 turns · then −50% for 2', disabled: cd('blackledger')>0 || locked('blackledger') });
  if (has('cinder')) acts.push({ id:'cinder', label:'Cinder', desc:'6 dmg + burn 4/turn (3 turns)', disabled: cd('cinder')>0 || locked('cinder') });
  if (has('saltrunner')) acts.push({ id:'saltrunner', label:'Slip', desc:'6 dmg · evade the next attack', disabled: cd('saltrunner')>0 || locked('saltrunner') });
  if (has('lanternkeeper')) acts.push({ id:'lanternkeeper', label:'Lantern', desc:'14 dmg · ×1.5 vs the Hollowed', disabled: cd('lanternkeeper')>0 || locked('lanternkeeper') });
  if (has('wallsear')) acts.push({ id:'wallsear', label:'Parry', desc:'negate the next attack · counter 10', disabled: cd('wallsear')>0 || locked('wallsear') });
  if (has('hearthbond')) acts.push({ id:'hearthbond', label:'Hearth', desc:'heal 12', disabled: cd('hearthbond')>0 || locked('hearthbond') });
  if (has('gravewhisper')) acts.push({ id:'gravewhisper', label:'Whisper', desc:'enemy −30% for 2 turns', disabled: cd('gravewhisper')>0 || locked('gravewhisper') });
  if (has('stonessilence')) acts.push({ id:'stonessilence', label:'Silence', desc:'the enemy loses its next action', disabled: cd('stonessilence')>0 || locked('stonessilence') });
  if (has('craven')) acts.push({ id:'craven', label:'Fall Back', desc:'heal 3 · +3 dmg to Strikes, this fight', disabled: locked('craven') });
  return acts;
}

function playerDamage(mult = 1){
  let d = P.dmg;
  if (chosen.includes('emptyhand')) d = 5 + S.callus;
  d += st.craven;
  if (chosen.includes('bookkeeper')) d += Math.floor(S.goldSpent/100);
  if (st.ledgerBuff > 0) d = Math.round(d * 1.5);
  if (st.ledgerDebt > 0) d = Math.round(d * 0.5);
  if (st.widow > 0) d *= Math.pow(2, st.widow);
  return Math.round(d * mult);
}

function hit(amount, label){
  E.hp -= amount;
  log(`<span class="good">${label||'Hit'} — ${amount} damage.</span>`, '');
  const img = $('#enemy-img'); img.classList.remove('hit'); void img.offsetWidth; img.classList.add('hit');
  renderBattle();
}

function doAction(id){
  if (busy) return;
  busy = true;
  const before = E.hp;
  let attacked = false;

  if (id === 'strike'){
    attacked = true;
    if (st.widow > 0) { log(`The Widow's Patience — ×${Math.pow(2, st.widow)}.`); }
    const d = playerDamage();
    hit(d, chosen.includes('emptyhand') ? 'Empty Hand Strike' : 'Strike');
    if (chosen.includes('emptyhand')) { S.callus++; save(); }
    if (st.stored > 0) {
      const ret = Math.round(st.stored * 1.5);
      st.stored = 0;
      E.hp -= ret;
      log(`<span class="good">The Long Guard returns the blow — ${ret} damage.</span>`);
    }
    st.widow = 0;
  } else if (id === 'wait'){
    log('You hold your cut and wait.');
  } else if (id === 'longguard'){
    st.brace = true; st.cds.longguard = 2;
    log('You brace behind the Long Guard.');
  } else if (id === 'cuttingword'){
    attacked = true;
    st.cds.cuttingword = 2; st.weak = 2;
    hit(12, 'Cutting Word');
  } else if (id === 'blackledger'){
    st.cds.blackledger = 4; st.ledgerBuff = 3;
    log('You borrow from the Black Ledger — +50% damage, 3 turns. The debt will come.');
  } else if (id === 'cinder'){
    attacked = true; st.cds.cinder = 2; st.burn = 3;
    hit(6, 'Cinder'); log('Cinder catches — burn 4/turn, 3 turns.');
  } else if (id === 'saltrunner'){
    attacked = true; st.cds.saltrunner = 3; st.evade = true;
    hit(6, 'Slip'); log('You slip wide — the next attack will miss.');
  } else if (id === 'lanternkeeper'){
    attacked = true; st.cds.lanternkeeper = 2;
    const m = E.id === 'hollowed' ? 1.5 : 1;
    hit(Math.round(14*m), 'Lantern' + (m>1?' — it burns the Hollowed':''));
  } else if (id === 'wallsear'){
    st.cds.wallsear = 3; st.parry = true;
    log('You set your ear to the Wall — the next blow will be caught.');
  } else if (id === 'hearthbond'){
    st.cds.hearthbond = 3;
    P.hp = Math.min(P.maxHp, P.hp + 12);
    log('<span class="good">Hearthbond — +12 HP.</span>');
  } else if (id === 'gravewhisper'){
    st.cds.gravewhisper = 3; st.weak = 2;
    log('You whisper to what is dead. The enemy falters.');
  } else if (id === 'stonessilence'){
    st.cds.stonessilence = 4; st.silence = 1;
    log('The Stone\'s Silence — the enemy loses its next action.');
  } else if (id === 'craven'){
    st.craven += 3;
    P.hp = Math.min(P.maxHp, P.hp + 3);
    log(`You fall back. The Craven stirs — Strikes now +${st.craven}.`);
  }

  // Widow stacks — counted on turns you did NOT attack
  if (chosen.includes('widow') && !attacked) { st.widow++; }
  if (chosen.includes('widow') && attacked) { /* stacks consumed in strike */ }

  // cooldown tick
  for (const k of Object.keys(st.cds)) if (st.cds[k] > 0) st.cds[k]--;
  if (st.ledgerBuff > 0) { st.ledgerBuff--; if (st.ledgerBuff === 0) { st.ledgerDebt = 2; log('<span class="bad">The Black Ledger calls its debt — −50% damage, 2 turns.</span>'); } }
  else if (st.ledgerDebt > 0) st.ledgerDebt--;
  if (st.weak > 0) st.weak--;

  // Unsigned phase 2 — a cut is blanked
  if (E.phase2 && !st.blankDone && E.hp > 0 && E.hp <= E.maxHp*0.5){
    st.blankDone = true;
    const options = chosen.filter(id => id && ['secondwind','widow','emptyhand','bookkeeper'].includes(id) === false);
    if (options.length) {
      st.blanked = options[Math.floor(Math.random()*options.length)];
      log(`<span class="bad">The Unsigned drags a blank across your stone — ${T[st.blanked].name} goes dark.</span>`);
    }
  }

  if (E.hp <= 0){ setTimeout(() => { winEncounter(); busy = false; }, 350); return; }

  // enemy turn
  setTimeout(() => { enemyTurn(); busy = false; }, 450);
}

function enemyTurn(){
  if (st.silence > 0){
    st.silence--;
    log('<span class="hl">' + E.name + ' claws at the air — silenced.</span>');
  } else {
    let incoming = E.dmg;
    if (st.weak > 0) incoming = Math.round(incoming*0.75);
    if (st.brace || st.evade || st.parry){
      if (st.brace){ st.stored += incoming; st.brace=false; log('<span class="good">You take the blow on the Long Guard — stored.</span>'); }
      if (st.evade){ st.evade=false; log('<span class="good">You slip the blow — it misses.</span>'); }
      if (st.parry){ st.parry=false; log('<span class="good">Parry!</span>'); E.hp -= 10; log('<span class="good">Counter — 10 damage.</span>'); }
    } else {
      P.hp -= incoming;
      log(`<span class="bad">${E.name} hits you — ${incoming} damage.</span>`);
      if (P.hp <= 0 && chosen.includes('secondwind') && !st.secondWindUsed){
        st.secondWindUsed = true; P.hp = 1;
        log('<span class="good">Second Wind — you do not die. (1 HP)</span>');
      }
      if (P.hp <= 0){ setTimeout(() => { lose(); busy=false; }, 350); return; }
    }
  }
  if (st.burn > 0){ st.burn--; E.hp -= 4; log('<span class="good">Burn — 4 damage.</span>'); }
  if (E.hp <= 0){ setTimeout(() => { winEncounter(); busy=false; }, 350); return; }
  st.turn++;
  renderBattle();
}

function winEncounter(){
  if (enc < ENCOUNTERS.length-1){
    log(`<span class="hl">${E.name} falls.</span> You catch your breath (+40 HP).`);
    P.hp = Math.min(P.maxHp, P.hp + 40);
    enc++;
    setTimeout(() => { startEncounter(); }, 700);
  } else {
    setTimeout(() => { victory(); }, 500);
  }
}

function lose(){
  log('<span class="bad">You fall on the road. The erasure takes your name…</span>');
  setTimeout(() => {
    show('#screen-title');
    document.querySelector('#screen-title .title-wrap .tag').textContent =
      'You fell on the road. But the stone remembers. Take the Rite again.';
  }, 900);
}

// ---------------------------------------------------------------- victory / NG+
function victory(){
  S.ng++;
  S.goldSpent += 500;
  save();
  show('#screen-turn');
  $('#turn-h').textContent = 'THE WORLD TURNS';
  $('#turn-tag').textContent = 'The Unsigned falls. The erasure eats the world\'s memory of you — NPCs forget, ledgers blank. The stone remembers. THE SECOND CARVING:';
  const c = $('#turn-choices'); c.innerHTML = '';

  const b1 = document.createElement('button');
  b1.className = 'ch';
  b1.innerHTML = '<b>Re-cut ONE vow</b><small>Take one of your three cuts out and carve a new tree in its place — the other two deepen (+stats).</small>';
  b1.addEventListener('click', () => reCutPrompt());
  c.appendChild(b1);

  const b2 = document.createElement('button');
  b2.className = 'ch';
  b2.innerHTML = '<b>Change nothing</b><small>All three vows deepen (+stats). The stone remembers the whole climb.</small>';
  b2.addEventListener('click', () => { S.deepened = chosen.filter(Boolean); save(); nextCycle(); });
  c.appendChild(b2);

  const b3 = document.createElement('div');
  b3.className = 'tier';
  b3.style.cssText = 'margin-top:14px;border:none;color:#9cb08a';
  b3.textContent = `New Game+ ${S.ng} — enemies are stronger · Callus ${S.callus} · coin spent ${S.goldSpent}`;
  c.appendChild(b3);
}

function reCutPrompt(){
  const c = $('#turn-choices'); c.innerHTML = '';
  $('#turn-tag').textContent = 'Choose which cut to take out.';
  chosen.forEach((id, i) => {
    if (!id) return;
    const b = document.createElement('button');
    b.className = 'ch';
    b.innerHTML = `<b>Re-cut CUT ${i+1} — ${T[id].name}</b>`;
    b.addEventListener('click', () => {
      c.innerHTML = '';
      $('#turn-tag').textContent = `Pick the new tree for CUT ${i+1}.`;
      for (const t of TREES){
        if (chosen.includes(t.id)) continue;
        const x = document.createElement('button');
        x.className = 'ch';
        x.innerHTML = `<b>${t.name}</b> <span class="tier ${t.tier}">${t.tier}</span><small>${t.blurb}${t.fine ? ' · '+t.fine : ''}</small>`;
        x.addEventListener('click', () => {
          chosen[i] = t.id;
          S.deepened = chosen.filter(Boolean).filter(x2 => x2 !== t.id);
          save();
          nextCycle();
        });
        c.appendChild(x);
      }
    });
    c.appendChild(b);
  });
}

function nextCycle(){
  show('#screen-rite');
  renderRite();
  $('#rite-warn').textContent = 'The world has turned. Your stone remembers. Choose a new vow or keep the cuts you carry.';
}

// ---------------------------------------------------------------- dust canvas
(function dust(){
  const c = $('#dust'); if (!c) return;
  const ctx = c.getContext('2d');
  let w, h, ps;
  function resize(){ w = c.width = innerWidth; h = c.height = innerHeight;
    ps = Array.from({length: 70}, () => ({ x: Math.random()*w, y: Math.random()*h,
      r: Math.random()*2.2+0.5, vx: (Math.random()-0.5)*0.25, vy: -Math.random()*0.35-0.05,
      a: Math.random()*0.4+0.1, p: Math.random()*6.28 })); }
  resize(); addEventListener('resize', resize);
  (function loop(){
    requestAnimationFrame(loop);
    if (!document.getElementById('screen-title').classList.contains('active')) return;
    ctx.clearRect(0,0,w,h);
    for (const d of ps){
      d.x += d.vx + Math.sin(d.p)*0.2; d.y += d.vy; d.p += 0.01;
      if (d.y < -5) { d.y = h+5; d.x = Math.random()*w; }
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7);
      ctx.fillStyle = `rgba(255,214,150,${d.a})`; ctx.fill();
    }
  })();
})();
