import { Session, operations, speeds, freshProgress, readProgress, saveProgress, recordAnswer } from './core.mjs';
const $ = id => document.getElementById(id);
const canvas = $('space'), ctx = canvas.getContext('2d');
let storage; try { storage = localStorage; } catch { storage = null; }
let progress = readProgress(storage), difficulty = 'Normal', practice = false, session = null;
let screen = 'menu', infoReturn = 'menu', muted = true, shot = null, waveX = .84, waveId = 0, last = 0, w = 1200, h = 650;
const images = {};
for (const name of ['space', 'spaceship4', 'mothership1', 'meteor1', 'meteor2', 'meteor3', 'meteor4', 'bullet', 'explosion1']) {
  images[name] = new Image(); images[name].src = `assets/${name}.png`;
}
const sounds = Object.fromEntries(['bullet_shot', 'meteor_explosion', 'heart_lost', 'game_over'].map(name => [name, new Audio(`assets/${name}.wav`)]));
function sound(name) { if (!muted) { const audio = sounds[name]; audio.currentTime = 0; audio.play().catch(() => {}); } }
function persist() { if (!saveProgress(storage, progress)) $('save-note').textContent = 'Progress saving is unavailable in this browser'; }
function show(name) {
  screen = name;
  for (const id of ['menu', 'play', 'paused', 'results', 'information']) $(id).hidden = id !== name;
  $('hud').hidden = !['play', 'paused'].includes(name);
  $('pause').hidden = name !== 'play';
  $('help').hidden = !['menu', 'play', 'paused'].includes(name);
}
function menu() {
  session = null; shot = null; show('menu'); $('best').textContent = progress.best[difficulty];
  $('menu').scrollTop = 0; window.scrollTo({ top: 0 }); $('start').focus({ preventScroll: true });
}
function start() {
  session = new Session({ difficulty, practice, operation: +$('operation').value }); shot = null; waveId = 0; show('play'); update();
  $('answers').querySelector('button').focus();
}
function update() {
  const s = session;
  if (s.over) { results(); return; }
  if (s.question.id !== waveId) { waveId = s.question.id; waveX = .84; }
  $('score').textContent = s.score; $('wave').textContent = operations[s.stage];
  $('wave-label').textContent = s.practice ? 'PRACTICE' : 'STAGE';
  $('lives-label').textContent = s.practice ? 'QUESTION' : 'SHIELDS';
  $('lives').textContent = s.practice ? `${s.attempts + 1} / 10` : `${s.lives} / 3`;
  $('streak').textContent = s.bestStreak;
  $('question').textContent = `${s.question.text} = ?`;
  $('question-label').textContent = s.practice ? 'TAKE YOUR TIME' : 'FIND THE ANSWER';
  $('answers').replaceChildren();
  s.question.choices.forEach((answer, i) => {
    const button = document.createElement('button'); button.disabled = !s.available.includes(answer) || !!shot;
    button.setAttribute('aria-label', `Answer ${answer}, key ${i + 1}`);
    const key = document.createElement('small'); key.textContent = i + 1; button.append(key, document.createTextNode(answer));
    button.addEventListener('click', () => fire(i)); $('answers').append(button);
  });
}
function meteor(i) { return { x: w * waveX, y: 270 + i * Math.max(45, (h - 460) / 3) }; }
function fire(i) {
  if (screen !== 'play' || shot || !session || !session.available.includes(session.question.choices[i])) return;
  shot = { i, id: session.question.id, answer: session.question.choices[i], t: 0 }; sound('bullet_shot');
  for (const b of $('answers').children) b.disabled = true;
}
function impact() {
  const current = shot; shot = null;
  const result = session.submit(current.answer, current.id);
  if (!result) return;
  recordAnswer(progress, session, result); persist();
  $('feedback').textContent = result.correct ? 'Direct hit. Nice work!' : session.practice ? 'Keep going. You can review this answer after the round.' : 'Shield lost. Try another meteor.';
  sound(result.correct ? 'meteor_explosion' : 'heart_lost'); update();
}
function results() {
  show('results'); sound('game_over');
  $('result-eyebrow').textContent = `${session.difficulty.toUpperCase()} • ${session.practice ? 'PRACTICE COMPLETE' : 'ARCADE COMPLETE'}`;
  $('result-title').textContent = session.practice ? 'Mission accomplished.' : 'Good flight, astronaut.';
  $('result-numbers').replaceChildren();
  for (const [value, label] of [[session.score, 'Points'], [`${session.accuracy}%`, 'Accuracy'], [session.bestStreak, 'Best streak']]) {
    const div = document.createElement('div'), strong = document.createElement('strong'), span = document.createElement('span'); strong.textContent = value; span.textContent = label; div.append(strong, span); $('result-numbers').append(div);
  }
  $('review').replaceChildren();
  const p = document.createElement('p'); p.textContent = session.mistakes.length ? 'A few answers for your next mission:' : 'Every answer you chose was correct.'; $('review').append(p);
  if (session.missed) { const missed = document.createElement('p'); missed.textContent = `${session.missed} wave${session.missed === 1 ? '' : 's'} reached the defense line.`; $('review').append(missed); }
  const ul = document.createElement('ul'); for (const mistake of session.mistakes) { const li = document.createElement('li'); li.textContent = `${mistake.text} = ${mistake.answer} (you chose ${mistake.submitted})`; ul.append(li); } $('review').append(ul);
  $('result-title').focus();
}
function pause() { if (screen === 'play') { show('paused'); $('resume').focus(); } }
function information(kind) {
  if (screen === 'play') pause(); infoReturn = screen; show('information'); $('info-content').replaceChildren(); $('reset-message').textContent = ''; $('reset').hidden = kind !== 'stats';
  $('info-title').textContent = kind === 'stats' ? 'Your flight record' : 'How to play';
  if (kind === 'stats') {
    const table = document.createElement('table');
    const head = document.createElement('thead'); head.innerHTML = '<tr><th scope="col">Operation</th><th scope="col">Answered</th><th scope="col">Accuracy</th></tr>'; table.append(head);
    const body = document.createElement('tbody'); operations.slice(0, 4).forEach((operation, i) => { const tr = document.createElement('tr'); for (const value of [operation, progress.attempts[i], progress.attempts[i] ? `${Math.floor(100 * progress.correct[i] / progress.attempts[i])}%` : '—']) { const td = document.createElement('td'); td.textContent = value; tr.append(td); } body.append(tr); }); table.append(body); $('info-content').append(table);
    const p = document.createElement('p'); p.textContent = `${progress.practiceRounds} Practice rounds completed. Best streak: ${progress.bestStreak}.`; $('info-content').append(p);
    const best = document.createElement('p'); best.textContent = `Arcade bests: Easy ${progress.best.Easy} · Normal ${progress.best.Normal} · Hard ${progress.best.Hard}`; $('info-content').append(best);
  } else {
    for (const text of ['Solve the question, then click or tap the meteor with the matching answer. You can also use the answer buttons or keys 1–4.', 'Arcade: earn 10 points for each hit. A wrong answer or a wave passing the defense line costs one of your three shields. Complete 10 addition, 10 subtraction, 5 multiplication and 5 division questions to reach mixed operations.', 'Practice: choose a topic and answer 10 questions at your own pace. Review any mistakes after the round.', 'Press P to pause. Progress and best scores stay in this browser. Sound is optional.']) { const p = document.createElement('p'); p.textContent = text; $('info-content').append(p); }
  }
  $('info-title').focus();
}
$('start').onclick = start; $('again').onclick = start; $('result-menu').onclick = menu; $('quit').onclick = menu;
$('pause').onclick = pause; $('resume').onclick = () => { show('play'); $('answers').querySelector('button:not(:disabled)')?.focus(); };
$('help').onclick = () => information('help'); $('stats').onclick = () => information('stats');
$('close-info').onclick = () => { show(infoReturn); (infoReturn === 'menu' ? $('stats') : $('resume')).focus(); };
$('reset').onclick = () => { if (confirm('Reset your learning statistics? Your Arcade best scores will be kept.')) { progress = { ...freshProgress(), best: { ...progress.best } }; persist(); show('menu'); information('stats'); $('reset-message').textContent = 'Learning statistics reset. Arcade best scores kept.'; } };
$('sound').onclick = () => { muted = !muted; $('sound').textContent = muted ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', String(!muted)); };
for (const button of $('modes').children) button.onclick = () => {
  practice = button.dataset.mode === 'practice'; for (const b of $('modes').children) { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); }
  $('operation-field').hidden = !practice; $('start').textContent = practice ? 'Launch Practice' : 'Launch Arcade'; $('mode-description').textContent = practice ? 'Ten questions. No timer. Build your confidence.' : 'Moving meteors. Three shields. How far can you go?';
};
for (const button of $('difficulties').children) button.onclick = () => {
  difficulty = button.dataset.difficulty; for (const b of $('difficulties').children) { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); } $('best').textContent = progress.best[difficulty];
};
document.addEventListener('keydown', e => {
  if (e.target.matches('select,input,textarea') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (screen === 'play' && /^[1-4]$/.test(e.key)) { e.preventDefault(); fire(+e.key - 1); }
  if (e.key.toLowerCase() === 'p' || e.key === 'Escape') { if (screen === 'play') pause(); else if (screen === 'paused') $('resume').click(); else if (screen === 'information') $('close-info').click(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); window.addEventListener('blur', pause);
canvas.addEventListener('pointerdown', e => {
  if (screen !== 'play') return; const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
  for (let i = 0; i < 4; i++) { const m = meteor(i); if (Math.hypot(m.x - x, m.y - y) < 44) { fire(i); break; } }
});
function drawImage(name, x, y, width, height = width, alpha = 1) {
  const img = images[name]; if (!img.complete || !img.naturalWidth) return false;
  ctx.globalAlpha = alpha; ctx.drawImage(img, x, y, width, height); ctx.globalAlpha = 1; return true;
}
function resize() { const rect = canvas.getBoundingClientRect(); w = rect.width; h = rect.height; const dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
new ResizeObserver(resize).observe(canvas);
function frame(time) {
  // Clamp long frames so returning from a suspended browser cannot skip a wave.
  const dt = Math.min(.05, (time - last) / 1000 || 0); last = time;
  ctx.fillStyle = '#0a1026'; ctx.fillRect(0, 0, w, h);
  const bg = images.space; if (bg.complete && bg.naturalWidth) { const ratio = Math.max(w / bg.naturalWidth, h / bg.naturalHeight); drawImage('space', (w - bg.naturalWidth * ratio) / 2, (h - bg.naturalHeight * ratio) / 2, bg.naturalWidth * ratio, bg.naturalHeight * ratio, .34); }
  const shade = ctx.createLinearGradient(0, 0, 0, h); shade.addColorStop(0, '#081028a0'); shade.addColorStop(.5, '#08102800'); shade.addColorStop(1, '#081028e0'); ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
  const playing = !!session && ['play', 'paused', 'information'].includes(screen);
  drawImage('mothership1', -115, h * .44 - 105, 260, 260, .8);
  drawImage('spaceship4', w * .12 - 38, h * .52 - 38, 76);
  if (playing) {
    ctx.strokeStyle = '#6adbe05a'; ctx.setLineDash([4, 9]); ctx.beginPath(); ctx.moveTo(w * .17, 240); ctx.lineTo(w * .17, h - 135); ctx.stroke(); ctx.setLineDash([]);
    if (screen === 'play') {
      if (shot) { shot.t += dt; if (shot.t >= .3) impact(); }
      else if (!session.practice) { waveX -= speeds[session.difficulty] / 1200 * dt; if (waveX <= .17) { session.expire(session.question.id); $('feedback').textContent = 'Wave passed the defense line. Shield lost.'; sound('heart_lost'); update(); } }
    }
    if (screen === 'play' || screen === 'paused' || screen === 'information') {
      session.question.choices.forEach((answer, i) => {
        if (!session.available.includes(answer)) return; const m = meteor(i), size = w < 600 ? 66 : 78;
        if (!drawImage(`meteor${i + 1}`, m.x - size / 2, m.y - size / 2, size)) { ctx.fillStyle = '#556079'; ctx.beginPath(); ctx.arc(m.x, m.y, size / 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.font = `750 ${w < 600 ? 20 : 24}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = '#10182a'; ctx.strokeText(answer, m.x, m.y); ctx.fillStyle = '#fff'; ctx.fillText(answer, m.x, m.y);
        ctx.font = '12px system-ui'; ctx.fillStyle = '#91e6ef'; ctx.fillText(i + 1, m.x, m.y + size / 2 + 10);
      });
      if (shot) { const target = meteor(shot.i), p = shot.t / .3, sx = w * .16, sy = h * .52; ctx.strokeStyle = '#ffcd86'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx + (target.x - sx) * Math.max(0, p - .12), sy + (target.y - sy) * Math.max(0, p - .12)); ctx.lineTo(sx + (target.x - sx) * p, sy + (target.y - sy) * p); ctx.stroke(); }
    }
  } else if (screen === 'menu') {
    drawImage('meteor1', w * .5, h * .8, 100, 100, .4); drawImage('meteor3', w * .32, h * .15, 52, 52, .3);
  }
  requestAnimationFrame(frame);
}
$('best').textContent = progress.best[difficulty]; requestAnimationFrame(frame);
