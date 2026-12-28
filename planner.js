/* Exam Sprint Planner — pure scheduling core. No network, no dependencies.
   Works in the browser (window.ExamPlanner) and in Node for tests. */
(function (global) {
  'use strict';
  var DAY = 86400000;
  function parseDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var p = s.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    if (d.getUTCFullYear() !== p[0] || d.getUTCMonth() !== p[1] - 1 || d.getUTCDate() !== p[2]) return null;
    return d;
  }
  function fmtDate(d) { return d.toISOString().slice(0, 10); }
  function addDays(d, n) { return new Date(d.getTime() + n * DAY); }
  function daysBetween(a, b) { return Math.round((b - a) / DAY); }

  function validateSubject(s, startStr) {
    var errors = [];
    if (!s || typeof s.name !== 'string' || !s.name.trim()) errors.push('科目名称不能为空');
    if (s && s.name && s.name.trim().length > 40) errors.push('科目名称过长（最多40字）');
    var exam = s && parseDate(s.exam);
    if (!exam) errors.push('考试日期格式应为 YYYY-MM-DD');
    var start = parseDate(startStr);
    if (exam && start && daysBetween(start, exam) < 1) errors.push('考试日期须晚于计划开始日');
    if (!s || !(s.mastery >= 1 && s.mastery <= 5)) errors.push('掌握度须为 1–5');
    if (!s || !(s.weight >= 1 && s.weight <= 10)) errors.push('学分/权重须为 1–10');
    if (!s || !(s.chapters >= 1 && s.chapters <= 60)) errors.push('章节数须为 1–60');
    return errors;
  }

  /* Total review minutes a subject deserves: weaker mastery and higher
     credit weight earn more time, with a floor and a ceiling so a far-off
     exam does not produce an endless plan. */
  function targetMinutes(s) {
    var raw = 240 + s.weight * 90 * (6 - s.mastery) + s.chapters * 12;
    return Math.min(3600, Math.max(240, Math.round(raw / 10) * 10));
  }

  var TYPES = ['章节复习', '刷题巩固', '错题回顾', '要点默写'];

  function generatePlan(subjects, settings) {
    var start = parseDate(settings.start);
    if (!start || !Array.isArray(subjects) || subjects.length === 0) return { days: [], totalMinutes: 0, totalSessions: 0 };
    var daily = Math.max(30, Math.min(720, settings.dailyMinutes || 240));
    var session = Math.max(15, Math.min(120, settings.sessionMinutes || 50));
    var subs = subjects.filter(function (s) { return validateSubject(s, settings.start).length === 0; })
      .map(function (s) {
        return { s: s, exam: parseDate(s.exam), target: targetMinutes(s), allocated: 0, sessions: 0, lastDay: -99 };
      });
    if (!subs.length) return { days: [], totalMinutes: 0, totalSessions: 0 };
    var lastExam = subs.reduce(function (m, x) { return x.exam > m ? x.exam : m; }, subs[0].exam);
    var horizon = Math.min(daysBetween(start, lastExam), 120);
    var days = [], totalMinutes = 0, totalSessions = 0;
    for (var di = 0; di < horizon; di++) {
      var date = addDays(start, di), dateStr = fmtDate(date);
      var budget = daily, todays = [], perSubjectToday = {};
      while (budget >= Math.min(session, 25)) {
        var best = null, bestScore = -1;
        for (var i = 0; i < subs.length; i++) {
          var x = subs[i], until = daysBetween(date, x.exam);
          if (until < 1 || x.allocated >= x.target) continue;
          var urgency = 1 + 10 / (until + 4);              // rises as the exam nears
          var weakness = 6 - x.s.mastery;
          var spacing = (di - x.lastDay === 1 && until > 2) ? 0.55 : 1; // spaced repetition
          var sameDay = 1 / (1 + (perSubjectToday[x.s.id] || 0) * 0.9);
          var remainingRatio = 1 - x.allocated / x.target;
          var score = x.s.weight * weakness * urgency * spacing * sameDay * (0.4 + remainingRatio);
          if (score > bestScore || (score === bestScore && best && x.s.name < best.s.name)) { bestScore = score; best = x; }
        }
        if (!best) break;
        var minutes = Math.min(session, budget, best.target - best.allocated);
        if (minutes < 15) { best.allocated = best.target; continue; }
        var untilBest = daysBetween(date, best.exam);
        var type = untilBest === 1 ? '模拟卷+错题' : TYPES[best.sessions % TYPES.length];
        todays.push({
          id: dateStr + '|' + best.s.id + '|' + (perSubjectToday[best.s.id] || 0),
          subjectId: best.s.id, name: best.s.name, minutes: minutes, type: type,
          exam: best.s.exam, daysUntilExam: untilBest
        });
        perSubjectToday[best.s.id] = (perSubjectToday[best.s.id] || 0) + 1;
        best.allocated += minutes; best.sessions++; best.lastDay = di;
        budget -= minutes; totalMinutes += minutes; totalSessions++;
      }
      if (todays.length) days.push({ date: dateStr, sessions: todays, minutes: daily - budget });
      if (subs.every(function (x) { return x.allocated >= x.target; })) break;
    }
    return { days: days, totalMinutes: totalMinutes, totalSessions: totalSessions,
             targets: subs.map(function (x) { return { id: x.s.id, name: x.s.name, target: x.target, allocated: x.allocated }; }) };
  }

  function planToMarkdown(plan, subjects) {
    var lines = ['# 期末复习计划（Exam Sprint Planner 导出）', ''];
    (subjects || []).forEach(function (s) { lines.push('- ' + s.name + '：考试 ' + s.exam + '，掌握度 ' + s.mastery + '/5，权重 ' + s.weight); });
    lines.push('');
    plan.days.forEach(function (d) {
      lines.push('## ' + d.date + '（' + d.minutes + ' 分钟）');
      d.sessions.forEach(function (x) { lines.push('- [ ] ' + x.name + ' · ' + x.type + ' · ' + x.minutes + ' 分钟（距考试 ' + x.daysUntilExam + ' 天）'); });
      lines.push('');
    });
    return lines.join('\n');
  }

  function icsEscape(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function planToICS(plan, startHour) {
    var hour = (startHour >= 0 && startHour <= 20) ? startHour : 9;
    var out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Exam Sprint Planner//CN', 'CALSCALE:GREGORIAN'];
    plan.days.forEach(function (d) {
      var cursor = hour * 60;
      d.sessions.forEach(function (x) {
        var ymd = d.date.replace(/-/g, '');
        function stamp(mins) {
          var h = Math.floor(mins / 60), m = mins % 60;
          return ymd + 'T' + String(h).padStart(2, '0') + String(m).padStart(2, '0') + '00';
        }
        out.push('BEGIN:VEVENT', 'UID:' + x.id.replace(/[^A-Za-z0-9]/g, '-') + '@exam-sprint-planner',
          'DTSTAMP:' + ymd + 'T000000', 'DTSTART:' + stamp(cursor), 'DTEND:' + stamp(cursor + x.minutes),
          'SUMMARY:' + icsEscape(x.name + ' · ' + x.type + '（' + x.minutes + '分钟）'),
          'DESCRIPTION:' + icsEscape('距考试 ' + x.daysUntilExam + ' 天；由 Exam Sprint Planner 本地生成'),
          'END:VEVENT');
        cursor += x.minutes + 10;
      });
    });
    out.push('END:VCALENDAR');
    return out.join('\r\n');
  }

  var api = { parseDate: parseDate, fmtDate: fmtDate, addDays: addDays, daysBetween: daysBetween,
              validateSubject: validateSubject, targetMinutes: targetMinutes,
              generatePlan: generatePlan, planToMarkdown: planToMarkdown, planToICS: planToICS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.ExamPlanner = api;
})(typeof window !== 'undefined' ? window : globalThis);
