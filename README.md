# 考前排程 · Exam Sprint Planner

**Turn exam dates, mastery and credit weight into a day-by-day review plan — locally, offline, no sign-up.**

[简体中文](README.zh-CN.md) · **Live demo:** https://jk1186439-dotcom.github.io/exam-sprint-planner/

## Why

Before finals, students usually juggle exam dates in chat screenshots and
guess what to revise each day. Big timetable apps want an account and a full
semester setup. This tool does one job: you enter each subject's exam date,
how well you know it (1–5), its credit weight and chapter count — and it
schedules every remaining day for you.

## What it does

- **Automatic scheduling** — weaker, higher-credit subjects get more time;
  urgency rises as an exam approaches; the same subject is spaced across
  days (spaced repetition) instead of crammed into one.
- **Mock-paper day** — the day before each exam is reserved for a mock paper
  plus mistake review.
- **Session types rotate** — chapter review, drills, mistake review, recall
  writing, so days don't blur together.
- **Progress check-off** — tick sessions off; everything persists in
  `localStorage`. No account, nothing leaves your browser.
- **Exports that fit student life** — `.ics` calendar import, Markdown copy
  for notes/classmates, JSON backup import/export, print view.
- **Daily budget control** — set how many minutes you really have per day
  and your preferred session length; the plan respects both.
- Dark/light theme, keyboard-focus styles, reduced-motion support,
  responsive from phone to desktop.

## Quick start

Open the live demo, click **载入虚构示例 (load fictional sample)** to see a
plan instantly, then replace it with your own subjects. Or run locally:

```bash
git clone https://github.com/jk1186439-dotcom/exam-sprint-planner.git
cd exam-sprint-planner
python3 -m http.server 8000   # then open http://localhost:8000
```

No build step, no dependencies. `index.html` + `planner.js` is the whole app.

## How the scheduling works

1. Each subject gets a target review budget from credit weight, mastery gap
   and chapter count (with floor/ceiling so far-off exams stay finite).
2. Each day, sessions are allocated by
   `weight × weakness × urgency × spacing × remaining-need`, within your
   daily minute budget.
3. The core is a pure function in [`planner.js`](planner.js) — deterministic,
   unit-tested, reusable outside the page.

## Tests

```bash
node tests/planner.test.js   # 8 tests: validation, budgets, exam-day rules,
                             # mock-paper day, determinism, MD/ICS export, caps
```


## Privacy

All data stays in your browser's `localStorage`. The page makes no network
requests beyond loading its own two files. JSON backups contain your subjects
and progress — store them yourself.

## Known limits

- The plan is a scheduling suggestion, not a guarantee of results; adjust for
  your teacher's stated exam scope.
- ICS export starts sessions at 09:00 with 10-minute breaks; edit times in
  your calendar app if needed.
- No cloud sync by design — use JSON backup to move between devices.
- Sample subjects are fictional and labelled as such.

## Roadmap

- Reschedule overdue sessions with one tap
- Per-subject chapter checklist
- Shareable read-only plan link (encoded in URL, still no server)

## Contributing

Issues and PRs welcome. Keep the zero-dependency, local-first design; add a
test in `tests/` for any scheduling change.

## License

[MIT](LICENSE)
