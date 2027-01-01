// THE THIRD VOW — ARPG v2. Top-down world, camera, aggro, XP, levels, loot.
(function(){
  const cv = document.getElementById('arena');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0;
  function fit(){ W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight; }
  addEventListener('resize', () => { if (R) { fit(); } });

  const WORLD = { w: 4800, h: 1600 };
  const ROAD  = { y1: 620, y2: 980 };
  const BEACON = { x: 4480, y: 800 };

  const IM = {};
  function img(src){ if (!IM[src]) { const i = new Image(); i.src = src; IM[src] = i; } return IM[src]; }

  const EDEF = {
    goblin:   { name:'GOBLIN SCOUT', img:'img/goblin.png',  hp:26,  dmg:5,  speed:150, scale:.60, windup:.42, reach:70,  xp:8  },
    orc:      { name:'ORC RAIDER',   img:'img/orc.png',     hp:55,  dmg:8,  speed:66,  scale:.92, windup:.65, reach:95,  xp:16 },
    hollowed: { name:'THE HOLLOWED', img:'img/hollowed.png',hp:70,  dmg:8,  speed:80,  scale:.86, windup:.55, reach:85,  xp:18 },
    margin:   { name:'THE MARGIN',   img:'img/margin.png',  hp:90,  dmg:10, speed:92,  scale:.86, windup:.55, reach:88,  xp:26 },
    unsigned: { name:'THE UNSIGNED', img:'img/unsigned.png',hp:150, dmg:12, speed:84,  scale:1.05,windup:.60, reach:95,  xp:60, phase2:true },
  };
  const ZONES = [
    { x: 560,  list: ['goblin','goblin'] },
    { x: 1300, list: ['orc'] },
    { x: 2150, list: ['hollowed'] },
    { x: 2940, list: ['margin'] },
    { x: 3760, list: ['unsigned'] },
  ];

  let R = null;
  let keys = {};
  let bg = null;

  addEventListener('keydown', e => {
    if (e.repeat) return;
    keys[e.code] = true;
    if (R && R.active){
      if (e.code === 'Space') { e.preventDefault(); tryStrike(); }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { e.preventDefault(); dodge(); }
      if (e.code === 'Digit1') useSlot(0);
      if (e.code === 'Digit2') useSlot(1);
      if (e.code === 'Digit3') useSlot(2);
    }
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  cv.addEventListener('mousedown', () => { if (R && R.active) tryStrike(); });

  const dist = (a,b) => Math.hypot(a.x - b.x, a.y - b.y);
  function flashText(msg, col){ if (R) R.floater = { msg, col: col || '#ffe3b0', t: 1.5 }; }

  // ---------------- abilities ----------------
  const ABIL = {
    longguard:    { name:'Brace',        cd:4,  fn(){ R.brace = 3; flashText('You brace.'); } },
    cuttingword:  { name:'Cutting Word', cd:4,  fn(){ sweep(165, 12, 'Cutting Word'); weaken(5); } },
    blackledger:  { name:'Borrow',       cd:20, fn(){ R.ledgerBuff = 8; R.ledgerDebt = 0; flashText('You borrow from the Black Ledger.'); } },
    cinder:       { name:'Cinder',       cd:3,  fn(){ const e = nearest(320); if (e) { hit(e, 6, 'Cinder'); e.burn = 3; flashText('Cinder catches.'); } else flashText('Nothing in reach.', '#9ab'); } },
    saltrunner:   { name:'Slip',         cd:4,  fn(){ R.evade = .55; dash(180); flashText('You slip wide.'); } },
    lanternkeeper:{ name:'Lantern',      cd:3,  fn(){ sweep(150, 14, 'Lantern'); } },
    wallsear:     { name:'Parry',        cd:4,  fn(){ R.parry = .9; flashText('You set your ear to the Wall.'); } },
    hearthbond:   { name:'Hearth',       cd:8,  fn(){ R.p.hp = Math.min(R.p.maxHp, R.p.hp + 12); flashText('+12 HP', '#a9f08f'); } },
    gravewhisper: { name:'Whisper',      cd:6,  fn(){ alive().forEach(e => { if (dist(e, R.p) < 420) e.weak = 5; }); flashText('They falter.'); } },
    stonessilence:{ name:'Silence',      cd:8,  fn(){ const e = nearest(400); if (e) { e.stun = 2; flashText('Silence.'); } } },
    craven:       { name:'Fall Back',    cd:1.5,fn(){ R.craven += 3; R.p.hp = Math.min(R.p.maxHp, R.p.hp + 3); dash(-120); flashText('Fall back. +' + R.craven + ' dmg'); } },
  };
  const activeSlots = () => chosen.map((id,i)=> id && ABIL[id] ? { id, i, ...ABIL[id] } : null).filter(Boolean);

  function useSlot(i){
    const id = chosen[i];
    if (!id || !ABIL[id] || !R || !R.active) return;
    if (R.blanked === id) return flashText(T[id].name + ' is blank.', '#ff9a8a');
    if ((R.cd[id]||0) > 0) return;
    R.cd[id] = ABIL[id].cd;
    ABIL[id].fn();
  }

  // ---------------- combat ----------------
  const alive = () => R.enemies.filter(e => e.state !== 'dying');

  function baseStrike(){
    let d = R.p.dmg;
    if (chosen.includes('emptyhand')) d = 5 + S.callus;
    d += R.craven;
    if (chosen.includes('bookkeeper')) d += Math.floor(S.goldSpent/100);
    if (R.ledgerBuff > 0) d = Math.round(d * 1.5);
    if (R.ledgerDebt > 0) d = Math.round(d * 0.5);
    if (chosen.includes('widow') && R.widow > 0) d = Math.round(d * Math.pow(2, Math.min(R.widow, 4)));
    return d;
  }

  function nearest(maxDist){
    let best = null, bd = maxDist || 1e9;
    for (const e of alive()){ const d = dist(e, R.p); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function hit(e, amount, label){
    if (e.state === 'dying') return;
    e.hp -= amount; e.flash = .15;
    R.fly = { e, text: '-' + amount, t: .7 };
    if (e.hp <= 0){
      e.state = 'dying'; e.dy = 0;
      R.kills++;
      gainXp(e.def.xp || 10);
      if (Math.random() < .30) R.pickups.push({ x: e.x, y: e.y, t: 0 });
    }
  }

  function sweep(range, mult, label){
    let any = false;
    for (const e of alive()){
      if (dist(e, R.p) <= range) { hit(e, mult, label); any = true; }
    }
    if (!any) flashText('—', '#667');
    if (label) R.swings.push({ t: .2 });
  }
  function weaken(sec){ alive().forEach(e => e.weak = Math.max(e.weak||0, sec)); }

  function tryStrike(){
    if (!R || !R.active || R.attackCd > 0) return;
    R.attackCd = .34;
    R.swings.push({ t: .18 });
    if (chosen.includes('emptyhand')) { S.callus++; save(); }
    const d = baseStrike();
    // face the nearest enemy if one is close
    const near = nearest(240);
    if (near){ R.p.fx = (near.x - R.p.x); R.p.fy = (near.y - R.p.y); const m = Math.hypot(R.p.fx, R.p.fy)||1; R.p.fx/=m; R.p.fy/=m; }
    let any = false;
    for (const e of alive()){
      if (dist(e, R.p) <= 128) {
        hit(e, d); any = true;
        if (R.stored > 0) { hit(e, Math.round(R.stored*1.5)); R.stored = 0; flashText('the Long Guard returns the blow!', '#a9f08f'); }
      }
    }
    if (chosen.includes('widow')) R.widow = 0;
  }

  function dash(len){
    R.p.x = Math.max(24, Math.min(WORLD.w-24, R.p.x + R.p.fx * len));
    R.p.y = Math.max(24, Math.min(WORLD.h-24, R.p.y + R.p.fy * len));
  }

  function dodge(){
    if (!R || !R.active || R.dodgeCd > 0) return;
    R.dodgeCd = 1.1;
    R.evade = Math.max(R.evade, .3);
    dash(200);
  }

  function gainXp(n){
    R.xp += n;
    while (R.xp >= R.xpNext){
      R.xp -= R.xpNext; R.lvl++;
      R.xpNext = Math.round(20 + R.lvl * 12);
      R.p.maxHp += 10; R.p.hp = Math.min(R.p.maxHp, R.p.hp + 10); R.p.dmg += 1;
      flashText('LEVEL UP — LVL ' + R.lvl, '#ffe36e');
    }
  }

  function hurtPlayer(amount, from){
    if (R.evade > 0) { flashText('miss', '#9fd'); return; }
    if (R.brace > 0) { R.stored += amount; R.brace = 0; flashText('Blocked — stored.', '#a9f08f'); return; }
    if (R.parry > 0) { R.parry = 0; hit(from, 10, 'Counter'); flashText('Parry!', '#a9f08f'); return; }
    if (from.weak > 0) amount = Math.round(amount * .75);
    R.p.hp -= amount; R.hurt = .25;
    if (R.p.hp <= 0 && chosen.includes('secondwind') && !R.swUsed) { R.swUsed = true; R.p.hp = 1; flashText('Second Wind — you do not die.', '#a9f08f'); }
    if (R.p.hp <= 0) { R.active = false; flashText('You fall on the road…', '#ff9a8a'); setTimeout(() => endArena(false), 900); }
  }

  // ---------------- world ----------------
  function buildBg(){
    const c = document.createElement('canvas'); c.width = WORLD.w; c.height = WORLD.h;
    const g = c.getContext('2d');
    g.fillStyle = '#1b2718'; g.fillRect(0, 0, WORLD.w, WORLD.h);
    // moss patches (deterministic)
    let s = 1234;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++){
      g.fillStyle = ['rgba(46,74,32,.35)','rgba(60,92,44,.28)','rgba(26,40,22,.4)'][i%3];
      const r = 8 + rnd()*40;
      g.beginPath(); g.arc(rnd()*WORLD.w, rnd()*WORLD.h, r, 0, 7); g.fill();
    }
    // road
    g.fillStyle = '#2c2b27'; g.fillRect(0, ROAD.y1, WORLD.w, ROAD.y2-ROAD.y1);
    g.fillStyle = 'rgba(70,64,54,.5)';
    for (let i = 0; i < 500; i++) g.fillRect(rnd()*WORLD.w, ROAD.y1 + rnd()*(ROAD.y2-ROAD.y1), 2+rnd()*8, 2+rnd()*6);
    // road edges
    g.fillStyle = 'rgba(15,16,14,.9)'; g.fillRect(0, ROAD.y1, WORLD.w, 4); g.fillRect(0, ROAD.y2-4, WORLD.w, 4);
    // centre dashes
    g.strokeStyle = 'rgba(210,190,120,.25)'; g.lineWidth = 4; g.setLineDash([40, 40]); g.beginPath();
    g.moveTo(0, (ROAD.y1+ROAD.y2)/2); g.lineTo(WORLD.w, (ROAD.y1+ROAD.y2)/2); g.stroke(); g.setLineDash([]);
    // vowstones along the road
    for (let x = 400; x < WORLD.w; x += 520){
      for (const yy of [ROAD.y1 - 110, ROAD.y2 + 110]){
        g.fillStyle = '#3c3a33'; g.fillRect(x-16, yy-120, 32, 120);
        g.fillStyle = '#ffcf8a';
        for (let k=0;k<3;k++) g.fillRect(x-8, yy-108+k*24, 16, 5);
        g.fillStyle = 'rgba(255,200,120,.12)'; g.beginPath(); g.arc(x, yy-70, 42, 0, 7); g.fill();
      }
    }
    // beacon
    g.fillStyle = 'rgba(60,255,160,.18)'; g.beginPath(); g.arc(BEACON.x, BEACON.y, 120, 0, 7); g.fill();
    g.fillStyle = '#3dffa0'; g.fillRect(BEACON.x-10, BEACON.y-120, 20, 120);
    g.fillStyle = '#9dffd0'; g.fillRect(BEACON.x-16, BEACON.y-132, 32, 14);
    return c;
  }

  function spawnZone(idx){
    R.zone = idx;
    if (idx >= ZONES.length) return;
    const z = ZONES[idx];
    const sc = 1 + .5*S.ng;
    z.list.forEach((k, j) => {
      const d = EDEF[k];
      const x = z.x + j*70 + Math.random()*40, y = 680 + Math.random()*240;
      R.enemies.push({ def:d, x, y, hp: Math.round(d.hp*sc), max: Math.round(d.hp*sc),
        dmg: Math.round(d.dmg*(1+.25*S.ng)), state:'idle', wind:0, flash:0, burn:0, weak:0, stun:0, bob: Math.random()*6, cool:0, dy:0 });
    });
  }

  // ---------------- run ----------------
  function startArena(){
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-delve').classList.add('active');
    fit();
    if (!bg) bg = buildBg();
    R = {
      active:true, busy:false, last: performance.now(), t:0, zone:-1,
      p: { x: 220, y: 800, hp: P.hp, maxHp: P.maxHp, dmg: P.dmg, fx: 1, fy: 0 },
      enemies:[], pickups:[], cd:{},
      attackCd:0, dodgeCd:0, brace:0, stored:0, evade:0, parry:0, ledgerBuff:0, ledgerDebt:0, ledgerWas:false,
      craven:0, widow:0, swUsed:false, blanked:null, blankDone:false,
      hurt:0, floater:null, fly:null, swings:[], kills:0,
      lvl:1, xp:0, xpNext:32, over:false, cam:{x:0,y:0}
    };
    spawnZone(0);
    requestAnimationFrame(loop);
  }

  function endArena(won){
    R.active = false;
    if (won){ P.hp = R.p.hp; victory(); }
    else lose();
    R.busy = true;
  }

  // ---------------- input: gamepad ----------------
  let padPrev = [];
  function pollPad(dt){
    if (!navigator.getGamepads) return;
    let gp = null;
    for (const g of navigator.getGamepads()) if (g && g.connected) { gp = g; break; }
    if (!gp) { padPrev = []; return; }
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (Math.hypot(ax, ay) > .25) movePlayer(ax, ay, dt);
    if (gp.buttons[14] && gp.buttons[14].pressed) movePlayer(-1, 0, dt);
    if (gp.buttons[15] && gp.buttons[15].pressed) movePlayer(1, 0, dt);
    if (gp.buttons[12] && gp.buttons[12].pressed) movePlayer(0, -1, dt);
    if (gp.buttons[13] && gp.buttons[13].pressed) movePlayer(0, 1, dt);
    const press = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const edge = (i, fn) => { const p = press(i); if (p && !padPrev[i]) fn(); padPrev[i] = p; };
    edge(0, tryStrike);        // A / Cross
    edge(7, tryStrike);        // RT / R2
    edge(2, () => useSlot(0)); // X / Square
    edge(3, () => useSlot(1)); // Y / Triangle
    edge(4, () => useSlot(2)); // LB / L1
    edge(1, dodge);            // B / Circle
  }

  function movePlayer(dx, dy, dt){
    const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    R.p.x = Math.max(24, Math.min(WORLD.w-24, R.p.x + dx * 250 * dt));
    R.p.y = Math.max(24, Math.min(WORLD.h-24, R.p.y + dy * 250 * dt));
    R.p.fx = dx; R.p.fy = dy;
  }

  // ---------------- update ----------------
  function update(dt){
    if (!R) return;
    const p = R.p;
    for (const k of Object.keys(R.cd)) if (R.cd[k] > 0) R.cd[k] -= dt;

    if (R.active){
      // movement (keyboard)
      let kx = 0, ky = 0;
      if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) kx += 1;
      if (keys['KeyW'] || keys['ArrowUp']) ky -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) ky += 1;
      if (kx || ky) movePlayer(kx, ky, dt);
      pollPad(dt);

      if (R.attackCd > 0) R.attackCd -= dt;
      if (R.dodgeCd > 0) R.dodgeCd -= dt;
      ['brace','evade','parry','ledgerBuff','ledgerDebt','hurt'].forEach(k => { if (R[k] > 0) R[k] -= dt; });
      if (R.ledgerBuff <= 0 && !R.ledgerDebt && R.ledgerWas){ R.ledgerWas = false; R.ledgerDebt = 4; flashText('The Black Ledger calls its debt.', '#ff9a8a'); }
      if (R.ledgerBuff > 0) R.ledgerWas = true;
      if (chosen.includes('widow') && R.attackCd <= 0) R.widow = Math.min(R.widow + dt, 8);

      // enemies
      for (const e of R.enemies){
        e.bob += dt * 3;
        if (e.flash > 0) e.flash -= dt;
        if (e.state === 'dying'){ e.dy += dt; continue; }
        if (e.stun > 0){ e.stun -= dt; continue; }
        if (e.burn > 0){ e.burn -= dt; e.hp -= 4*dt; if (e.hp <= 0){ e.state='dying'; e.dy=0; R.kills++; gainXp(e.def.xp||10); continue; } }
        if (e.weak > 0) e.weak -= dt;

        const d = dist(e, p);
        if (e.state === 'idle'){
          if (d < 480) e.state = 'walk';
        } else if (e.state === 'walk'){
          if (d > e.def.reach){
            const k = e.def.speed * dt / (d || 1);
            e.x += (p.x - e.x) * k; e.y += (p.y - e.y) * k;
          } else { e.state = 'wind'; e.wind = e.def.windup; }
        } else if (e.state === 'wind'){
          e.wind -= dt;
          if (e.wind <= 0){ if (dist(e, p) < e.def.reach + 30) hurtPlayer(e.dmg, e); e.state = 'cool'; e.cool = .45; }
        } else if (e.state === 'cool'){
          e.cool -= dt; if (e.cool <= 0) e.state = 'walk';
        }
      }
      R.enemies = R.enemies.filter(e => !(e.state === 'dying' && e.dy > 1.1));

      // pickups
      for (const u of R.pickups){ u.t += dt; if (dist(u, p) < 30){ p.hp = Math.min(p.maxHp, p.hp + 15); u.gone = true; flashText('+15 HP', '#a9f08f'); } }
      R.pickups = R.pickups.filter(u => !u.gone);

      // boss phase 2
      const boss = R.enemies.find(e => e.def.phase2 && e.state !== 'dying');
      if (boss && !R.blankDone && boss.hp <= boss.max*.5){
        R.blankDone = true;
        const opts = chosen.filter(id => id && ABIL[id]);
        if (opts.length){ R.blanked = opts[Math.floor(Math.random()*opts.length)]; flashText('The Unsigned blanks ' + T[R.blanked].name + '!', '#ff9a8a'); }
      }

      // zone flow
      if (R.enemies.length === 0){
        if (R.zone < ZONES.length-1){
          R.zone++; spawnZone(R.zone);
          p.hp = Math.min(p.maxHp, p.hp + 20);
          flashText('The road ahead: ' + EDEF[ZONES[R.zone].list[0]].name, '#ffe3b0');
        } else if (!R.over){
          R.over = true; setTimeout(() => { if (R.active) endArena(true); }, 500);
        }
      }

      // camera
      R.cam.x = Math.max(0, Math.min(WORLD.w - W, p.x - W/2));
      R.cam.y = Math.max(0, Math.min(WORLD.h - H, p.y - H/2));
    }

    if (R.floater){ R.floater.t -= dt; if (R.floater.t <= 0) R.floater = null; }
    if (R.fly){ R.fly.t -= dt; if (R.fly.t <= 0) R.fly = null; }
    R.swings = R.swings.filter(s => (s.t -= dt) > 0);
  }

  // ---------------- draw ----------------
  function drawSprite(src, x, y, h, opts){
    const im = img(src);
    if (!im.complete || !im.naturalWidth) return;
    const w = h * (im.naturalWidth / im.naturalHeight);
    ctx.save();
    ctx.translate(x, y);
    if (opts && opts.flip) ctx.scale(-1, 1);
    if (opts && opts.bob) ctx.translate(0, Math.sin(opts.bob) * 2);
    ctx.globalAlpha = (opts && opts.alpha != null) ? opts.alpha : 1;
    ctx.drawImage(im, -w/2, -h, w, h);
    if (opts && opts.flash > 0){
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255,80,60,' + (0.5*opts.flash/0.15) + ')';
      ctx.fillRect(-w/2, -h, w, h);
    }
    ctx.restore();
  }

  function bar(x, y, w, h, frac, col){
    ctx.fillStyle = 'rgba(10,14,10,.75)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col; ctx.fillRect(x, y, w*Math.max(0,Math.min(1,frac)), h);
    ctx.strokeStyle = 'rgba(255,220,160,.4)'; ctx.strokeRect(x+.5, y+.5, w-1, h-1);
  }

  function draw(){
    const p = R.p, cam = R.cam;
    ctx.clearRect(0,0,W,H);
    ctx.save(); ctx.translate(-cam.x, -cam.y);
    if (bg) ctx.drawImage(bg, 0, 0);
    // pickups
    for (const u of R.pickups){ ctx.fillStyle = '#7fe06a'; ctx.beginPath(); ctx.arc(u.x, u.y + Math.sin(u.t*3)*3, 9, 0, 7); ctx.fill(); }
    // entities sorted by y
    const ents = [];
    ents.push({ y: p.y, kind:'p' });
    for (const e of R.enemies) ents.push({ y: e.y, kind:'e', e });
    ents.sort((a,b) => a.y - b.y);
    for (const o of ents){
      if (o.kind === 'p'){
        drawSprite('img/delver.png', p.x, p.y, 92, { flip: p.fx < 0, bob: R.t*2 });
      } else {
        const e = o.e;
        const h = 92 * e.def.scale;
        drawSprite(e.def.img, e.x, e.y, h, { flip: true, bob: e.bob, alpha: e.state === 'dying' ? Math.max(0, 1-e.dy) : 1, flash: e.flash });
        if (e.state !== 'dying'){
          bar(e.x-40, e.y-h-10, 80, 6, e.hp/e.max, e.def.phase2 ? '#ff5b4d' : '#ff9a56');
          ctx.fillStyle = '#d9c9a8'; ctx.font = '11px Georgia'; ctx.textAlign = 'center';
          ctx.fillText(e.def.name, e.x, e.y-h-15);
          if (e.state === 'wind'){ ctx.fillStyle = '#ff8a6a'; ctx.font = 'bold 18px Georgia'; ctx.fillText('!', e.x, e.y-h-28); }
        }
      }
    }
    ctx.restore();

    // ---- HUD ----
    bar(22, 22, 260, 16, p.hp/p.maxHp, p.hp/p.maxHp > .5 ? '#6ee06a' : '#ff5b4d');
    ctx.fillStyle = '#e8f5d8'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(Math.max(0, Math.ceil(p.hp)) + ' / ' + p.maxHp, 290, 35);
    ctx.font = '13px Georgia'; ctx.fillStyle = R.dodgeCd > 0 ? '#7a6a58' : '#9fe8b8';
    ctx.fillText(R.dodgeCd > 0 ? 'DODGE ' + R.dodgeCd.toFixed(1) + 's' : 'DODGE READY', 22, 60);
    // level + xp
    ctx.fillStyle = '#ffe36e'; ctx.font = 'bold 14px Georgia';
    ctx.fillText('LVL ' + R.lvl, 22, 86);
    bar(70, 74, 200, 10, R.xp / R.xpNext, '#b9a44a');
    // progress to beacon
    ctx.textAlign = 'right'; ctx.fillStyle = '#9fe8b8'; ctx.font = '14px Georgia';
    ctx.fillText(Math.round(Math.max(0, BEACON.x - p.x)) + ' to the beacon', W - 22, 30);
    ctx.fillStyle = '#ffd98f'; ctx.fillText('kills ' + R.kills, W - 22, 52);

    // abilities
    const slots = activeSlots();
    slots.forEach((s, k) => {
      const bx = W/2 - slots.length*70 + k*140 + 20, by = H - 64, bw = 120, bh = 42;
      ctx.fillStyle = 'rgba(20,26,18,.85)'; ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = R.blanked === s.id ? '#7a3a32' : '#8a7a4a'; ctx.strokeRect(bx+.5, by+.5, bw-1, bh-1);
      ctx.fillStyle = R.blanked === s.id ? '#7a5a52' : '#ffe2b2'; ctx.textAlign = 'left'; ctx.font = '14px Georgia';
      ctx.fillText((s.i+1) + '  ' + (R.blanked === s.id ? 'BLANK' : s.name), bx+8, by+21);
      const cd = R.cd[s.id] || 0;
      if (cd > 0){ ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx, by, bw*(cd/s.cd), bh); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(cd.toFixed(1), bx+bw/2, by+27); }
    });

    ctx.fillStyle = 'rgba(220,210,180,.55)'; ctx.font = '12px Georgia'; ctx.textAlign = 'left';
    ctx.fillText('WASD / stick move · SPACE / click / A(Cross) / RT = strike · 1-3 or X·Y·LB = cuts · SHIFT or B(Circle) = dodge', 22, H - 16);

    if (R.floater){
      ctx.globalAlpha = Math.min(1, R.floater.t);
      ctx.fillStyle = R.floater.col; ctx.font = 'bold 20px Georgia'; ctx.textAlign = 'center';
      ctx.fillText(R.floater.msg, W/2, 70 + (1.5 - R.floater.t)*8);
      ctx.globalAlpha = 1;
    }
    if (R.fly){
      const e = R.fly.e;
      ctx.fillStyle = '#ffe3b0'; ctx.font = 'bold 16px Georgia'; ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, R.fly.t/.7);
      ctx.fillText(R.fly.text, e.x - cam.x, e.y - cam.y - 100 - (.7 - R.fly.t)*30);
      ctx.globalAlpha = 1;
    }
  }

  function loop(now){
    if (!R) return;
    const dt = Math.min(.05, (now - R.last)/1000 || 0); R.last = now; R.t += dt;
    update(dt); draw();
    if (R.busy) return;
    requestAnimationFrame(loop);
  }

  window.startArena = startArena;
  window.__arpgState = () => R;
})();
