// GELANGGANG screenshot-staging checks: the staged 'ko' scene must be a real KO and the
// staged 'end' scene a real finished match with honest winner stats.
// Run: node tests/staging.check.mjs  (exit code is non-zero if any check fails)
import { stageShot } from '../game/src/shots.js';
import { PHASE } from '../game/src/rounds.js';

let failures = 0;
function assert(cond, msg) {
  if (!cond) { failures += 1; console.log(`FAIL ${msg}`); }
}

// 'ko': SEKAR's heavy genuinely KOs BIMA — phase KO, banner up, BIMA at 0 HP in the
// fallen pose state ('ko' is the state poseOf() lays flat).
const ko = stageShot('ko', 7);
const [koA, koB] = ko.match.ctx.fighters;
console.log(`ko: phase=${ko.match.phase} banner=${JSON.stringify(ko.match.banner)} winner=${koA.def.name} hp=${koA.hp} | loser=${koB.def.name} hp=${koB.hp} state=${koB.state}`);
assert(ko.match.phase === PHASE.KO, `ko phase is ${ko.match.phase}, expected ${PHASE.KO}`);
assert(ko.match.banner === 'K.O.', `ko banner is ${JSON.stringify(ko.match.banner)}, expected "K.O."`);
assert(koB.hp <= 0, `ko loser hp is ${koB.hp}, expected <= 0`);
assert(koB.state === 'ko', `ko loser state is ${koB.state}, expected 'ko' (fallen pose)`);
assert(koA.hp > 0, 'ko winner should still be standing');

// 'end': a genuine AI-vs-AI match — finished, and the winner's stats are real numbers
// earned in the sim (damage and hits both > 0; nobody's HP was set by hand).
const end = stageShot('end', 7);
const w = end.match.winner;
const wStats = end.match.stats ? end.match.stats[w] : null;
console.log(`end: phase=${end.match.phase} winner=${w >= 0 ? end.match.stats[w].name : 'none'} wins=${end.match.wins.join('-')} winnerDamage=${wStats ? wStats.damage : 'n/a'} winnerHits=${wStats ? wStats.hits : 'n/a'}`);
assert(end.match.phase === PHASE.MATCH_END, `end phase is ${end.match.phase}, expected ${PHASE.MATCH_END}`);
assert(w === 0 || w === 1, 'end has no winner');
assert(end.match.wins[w] === 2, `end winner has ${end.match.wins[w]} round wins, expected 2`);
assert(wStats && wStats.damage > 0, `winner damage dealt is ${wStats && wStats.damage}, expected > 0`);
assert(wStats && wStats.hits > 0, `winner hits landed is ${wStats && wStats.hits}, expected > 0`);

console.log(failures === 0 ? 'ALL STAGING CHECKS PASSED' : `${failures} STAGING CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
