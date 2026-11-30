import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, question, difficulties, freshProgress, readProgress, saveProgress, recordAnswer } from './core.mjs';
function seeded() { let x = 12345; return () => ((x = (1664525 * x + 1013904223) >>> 0) / 4294967296); }
test('questions have unique choices and exact integer arithmetic at every difficulty', () => {
  const rng = seeded();
  for (const d of difficulties) for (let stage = 0; stage < 5; stage++) for (let i = 0; i < 100; i++) {
    const q = question(stage, i, d, rng);
    assert.equal(new Set(q.choices).size, 4); assert(q.choices.includes(q.answer));
    const [a, , b] = q.text.split(' '); const x = +a, y = +b;
    assert.equal(q.answer, [() => x + y, () => x - y, () => x * y, () => x / y][q.operation]());
    assert(Number.isInteger(q.answer)); assert(q.answer >= 0);
  }
});
test('practice completes exactly ten questions, including mistakes, without life loss', () => {
  const s = new Session({ practice: true, operation: 4 }, seeded()); const p = freshProgress();
  for (let i = 0; i < 10; i++) { const q = s.question; const result = s.submit(i % 2 ? q.answer : q.choices.find(x => x !== q.answer), q.id); recordAnswer(p, s, result); }
  assert.equal(s.score, 50); assert.equal(s.accuracy, 50); assert.equal(s.lives, 3); assert(s.over); assert.equal(p.practiceRounds, 1);
  assert.equal(s.submit(s.question.answer, s.question.id), null); assert.equal(s.expire(s.question.id), false);
});
test('arcade advances at 10, 20, 25 and 30 correct answers', () => {
  const s = new Session({}, seeded());
  for (let i = 1; i <= 35; i++) { s.submit(s.question.answer, s.question.id); assert.equal(s.stage, i < 10 ? 0 : i < 20 ? 1 : i < 25 ? 2 : i < 30 ? 3 : 4); }
  assert.equal(s.score, 350);
});
test('wrong arcade answers keep the question, remove that choice and reject repeated or stale shots', () => {
  const s = new Session({}, seeded()); const q = s.question, wrong = q.choices.find(x => x !== q.answer);
  assert.equal(s.submit(q.answer, q.id + 1), null); s.submit(wrong, q.id);
  assert.equal(s.question, q); assert.equal(s.lives, 2); assert(!s.available.includes(wrong)); assert.equal(s.submit(wrong, q.id), null);
  s.submit(q.answer, q.id); assert.equal(s.question.id, q.id + 1); assert.equal(s.accuracy, 50);
  assert.equal(s.expire(q.id), false); s.expire(s.question.id); s.expire(s.question.id); assert(s.over); assert.equal(s.missed, 2);
});
test('progress survives a round trip and tolerates invalid or blocked storage', () => {
  let value; const storage = { getItem: () => value, setItem: (_, v) => { value = v; } };
  const p = freshProgress(); p.best.Hard = 120; assert(saveProgress(storage, p)); assert.deepEqual(readProgress(storage), p);
  value = '{broken'; assert.deepEqual(readProgress(storage), freshProgress());
  value = JSON.stringify({ ...p, attempts: [0, 0, 0, 0], correct: [2, 0, 0, 0] }); assert.deepEqual(readProgress(storage), freshProgress());
  const blocked = { getItem() { throw Error(); }, setItem() { throw Error(); } }; assert.deepEqual(readProgress(blocked), freshProgress()); assert.equal(saveProgress(blocked, p), false);
});
