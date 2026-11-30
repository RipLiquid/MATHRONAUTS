export const operations = ['Addition', 'Subtraction', 'Multiplication', 'Division', 'Mixed operations'];
export const difficulties = ['Easy', 'Normal', 'Hard'];
export const speeds = { Easy: 43, Normal: 62, Hard: 92 };
const limits = { Easy: [10, 20, 5], Normal: [25, 50, 10], Hard: [50, 100, 12] };
export function question(stage, number, difficulty, random = Math.random) {
  const [add, subtract, table] = limits[difficulty];
  const int = (a, b) => a + Math.floor(random() * (b - a + 1));
  const operation = stage === 4 ? int(0, 3) : stage;
  let a, b, answer;
  if (operation === 0) { a = int(1, add); b = int(1, add); answer = a + b; }
  if (operation === 1) { a = int(1, subtract); b = int(1, a); answer = a - b; }
  if (operation === 2) { a = int(1, table); b = int(1, table); answer = a * b; }
  if (operation === 3) { answer = int(1, table); b = int(1, answer); a = answer * b; }
  const pool = Array.from({ length: stage <= 1 ? subtract - 1 : table * table - 1 }, (_, i) => i + 1).filter(x => x !== answer);
  const choices = [answer];
  while (choices.length < 4) choices.push(pool.splice(int(0, pool.length - 1), 1)[0]);
  for (let i = 3; i > 0; i--) { const j = int(0, i); [choices[i], choices[j]] = [choices[j], choices[i]]; }
  return { id: number, operation, text: `${a} ${['+', '−', '×', '÷'][operation]} ${b}`, answer, choices };
}
export class Session {
  constructor({ difficulty = 'Normal', practice = false, operation = 0 } = {}, random = Math.random) {
    if (!difficulties.includes(difficulty) || !Number.isInteger(operation) || operation < 0 || operation > 4) throw new Error('Invalid settings');
    Object.assign(this, { difficulty, practice, operation, random, score: 0, attempts: 0, correct: 0, streak: 0, bestStreak: 0, stage: practice ? operation : 0, completed: 0, lives: 3, missed: 0, mistakes: [] });
    this.next(1);
  }
  get over() { return this.practice ? this.attempts >= 10 : this.lives <= 0; }
  get accuracy() { return this.attempts ? Math.floor(this.correct * 100 / this.attempts) : 0; }
  next(id) { this.question = question(this.stage, id, this.difficulty, this.random); this.available = [...this.question.choices]; }
  submit(answer, id) {
    if (this.over || id !== this.question.id || !this.available.includes(answer)) return null;
    const q = this.question;
    this.attempts++;
    const correct = answer === q.answer;
    if (correct) {
      this.correct++; this.score += 10; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak);
      if (!this.practice && ++this.completed >= [10, 10, 5, 5, Infinity][this.stage]) { this.stage++; this.completed = 0; }
    } else {
      this.streak = 0; this.mistakes.push({ text: q.text, answer: q.answer, submitted: answer }); this.mistakes = this.mistakes.slice(-20);
      if (!this.practice) { this.lives--; this.available = this.available.filter(x => x !== answer); }
    }
    if (!this.over && (correct || this.practice)) this.next(q.id + 1);
    return { correct, operation: q.operation };
  }
  expire(id) {
    if (this.over || this.practice || id !== this.question.id) return false;
    this.lives--; this.missed++; this.streak = 0;
    if (!this.over) this.next(id + 1);
    return true;
  }
}
export function freshProgress() { return { best: { Easy: 0, Normal: 0, Hard: 0 }, attempts: [0, 0, 0, 0], correct: [0, 0, 0, 0], bestStreak: 0, practiceRounds: 0 }; }
const count = x => Number.isSafeInteger(x) && x >= 0;
export function readProgress(storage) {
  try {
    const p = JSON.parse(storage.getItem('mathronauts.web.v1'));
    if (!p || !difficulties.every(d => count(p.best?.[d])) || !count(p.bestStreak) || !count(p.practiceRounds)) return freshProgress();
    if (![p.attempts, p.correct].every(a => Array.isArray(a) && a.length === 4 && a.every(count)) || p.correct.some((x, i) => x > p.attempts[i])) return freshProgress();
    return p;
  } catch { return freshProgress(); }
}
export function saveProgress(storage, p) { try { storage.setItem('mathronauts.web.v1', JSON.stringify(p)); return true; } catch { return false; } }
export function recordAnswer(p, session, result) {
  p.attempts[result.operation]++; if (result.correct) p.correct[result.operation]++;
  p.bestStreak = Math.max(p.bestStreak, session.bestStreak);
  if (!session.practice) p.best[session.difficulty] = Math.max(p.best[session.difficulty], session.score);
  if (session.practice && session.over) p.practiceRounds++;
}
