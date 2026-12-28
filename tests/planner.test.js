'use strict';
const assert = require('node:assert');
const P = require('../planner.js');
let passed = 0;
function t(name, fn) { fn(); passed++; console.log('ok -', name); }

const subs = [
  { id: 'a', name: '高等数学', exam: '2027-01-08', mastery: 2, weight: 5, chapters: 12 },
  { id: 'b', name: '大学英语', exam: '2027-01-05', mastery: 4, weight: 3, chapters: 8 },
  { id: 'c', name: '模拟电子技术', exam: '2027-01-12', mastery: 1, weight: 4, chapters: 10 },
];
const settings = { start: '2026-12-29', dailyMinutes: 240, sessionMinutes: 50 };

t('validation rejects bad input', () => {
  assert.ok(P.validateSubject({ name: '', exam: 'x', mastery: 9, weight: 0, chapters: 0 }, '2026-12-29').length >= 4);
  assert.ok(P.validateSubject({ name: 'x', exam: '2026-12-29', mastery: 3, weight: 3, chapters: 5 }, '2026-12-29').length >= 1);
  assert.deepStrictEqual(P.validateSubject(subs[0], '2026-12-29'), []);
});
t('weaker + heavier subject gets larger target', () => {
  assert.ok(P.targetMinutes(subs[2]) > P.targetMinutes(subs[1]));
});
t('plan respects daily budget and exam dates', () => {
  const plan = P.generatePlan(subs, settings);
  assert.ok(plan.days.length > 3 && plan.totalSessions > 10);
  for (const d of plan.days) {
    assert.ok(d.minutes <= 240, 'daily budget exceeded ' + d.date);
    for (const s of d.sessions) assert.ok(d.date < s.exam, 'session on/after exam');
  }
});
t('day before exam is mock-paper session', () => {
  const plan = P.generatePlan([{ id: 'x', name: '物理', exam: '2026-12-31', mastery: 2, weight: 4, chapters: 6 }],
    { start: '2026-12-29', dailyMinutes: 300, sessionMinutes: 50 });
  const last = plan.days[plan.days.length - 1];
  assert.strictEqual(last.date, '2026-12-30');
  assert.ok(last.sessions.some(s => s.type.includes('模拟')));
});
t('deterministic output', () => {
  assert.deepStrictEqual(P.generatePlan(subs, settings), P.generatePlan(subs, settings));
});
t('empty / invalid input yields empty plan, no crash', () => {
  assert.strictEqual(P.generatePlan([], settings).totalSessions, 0);
  assert.strictEqual(P.generatePlan(subs, { start: 'nope' }).totalSessions, 0);
  assert.strictEqual(P.generatePlan([{ id: 'z', name: '', exam: 'bad', mastery: 0, weight: 0, chapters: 0 }], settings).totalSessions, 0);
});
t('markdown + ICS export shape', () => {
  const plan = P.generatePlan(subs, settings);
  const md = P.planToMarkdown(plan, subs);
  assert.ok(md.includes('高等数学') && md.includes('- [ ]'));
  const ics = P.planToICS(plan, 9);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR') && ics.includes('BEGIN:VEVENT') && ics.endsWith('END:VCALENDAR'));
  assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, plan.totalSessions);
});
t('far exam is capped, not endless', () => {
  const plan = P.generatePlan([{ id: 'f', name: '远期科目', exam: '2027-06-01', mastery: 5, weight: 1, chapters: 2 }],
    { start: '2026-12-29', dailyMinutes: 600, sessionMinutes: 50 });
  assert.ok(plan.totalMinutes <= P.targetMinutes({ mastery: 5, weight: 1, chapters: 2 }));
});
console.log('\n' + passed + ' tests passed');
// extra checks appended in v1.0 review round
(function(){
  const plan=P.generatePlan(subs,settings);
  for(const t of plan.targets) assert.ok(t.allocated<=t.target && t.allocated>0,'target allocation');
  const ics=P.planToICS(plan,19);
  assert.ok(ics.includes('T190000'),'ICS start hour honoured');
  console.log('ok - target allocation + ICS start hour');
})();
