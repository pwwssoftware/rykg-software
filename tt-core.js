const pad2 = n => String(n).padStart(2,'0');
const NP = 8; // periods
const normSp = s => String(s || '').replace(/\s+/g, ' ').trim();
const keyName = s => normSp(s).toLowerCase();
function splitEntries(txt) {
  const out = []; let cur = '', depth = 0;
  for (const ch of String(txt || '')) {
    if (ch === '(') depth++; if (ch === ')') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === '\n') && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur); return out.map(normSp).filter(Boolean);
}
function parseCell(txt) {
  return splitEntries(txt).map(e => {
    const i = e.indexOf(':'); if (i < 0) return { subject: e, teacher: '', from: 1, to: 6, raw: e };
    const subject = normSp(e.slice(0, i)), teacher = normSp(e.slice(i + 1));
    const m = subject.match(/\(\s*(\d)\s*-\s*(\d)\s*\)/);
    return { subject, teacher, from: m ? +m[1] : 1, to: m ? +m[2] : 6, raw: e };
  });
}
function mergeClassNames(names) {
  if (names.length === 1) return names[0];
  const m = names.map(n => n.match(/^(.*-)([A-Za-z])$/));
  if (m.every(x => x) && m.every(x => x[1] === m[0][1])) return m[0][1] + m.map(x => x[2]).join(' + ');
  return names.join(' + ');
}
function rangeText(days) { // days: sorted array of 1..6 -> "1-3, 5"
  const out = []; let s = null, p = null;
  days.forEach(d => { if (s === null) { s = p = d; } else if (d === p + 1) p = d; else { out.push(s === p ? '' + s : s + '-' + p); s = p = d; } });
  if (s !== null) out.push(s === p ? '' + s : s + '-' + p); return out.join(',');
}
function buildTT(classes, teachers) {
  const idx = new Map(); teachers.forEach((t, i) => idx.set(keyName(t.short), i));
  const groups = teachers.map(() => Array.from({ length: NP }, () => new Map())); // label -> [classNames]
  const busy = teachers.map(() => Array.from({ length: NP }, () => new Set()));
  const unknown = [], clash = [];
  classes.forEach(c => {
    for (let p = 0; p < NP; p++) {
      parseCell(c.cells[p]).forEach(e => {
        if (!e.teacher) return;
        const ti = idx.get(keyName(e.teacher));
        if (ti === undefined) { unknown.push({ cls: c.name, period: p + 1, teacher: e.teacher }); return; }
        const g = groups[ti][p]; if (!g.has(e.subject)) g.set(e.subject, []); g.get(e.subject).push(c.name);
        for (let d = e.from; d <= e.to; d++) { if (busy[ti][p].has(d) && !g.get(e.subject).slice(0, -1).length) {} busy[ti][p].add(d); }
      });
    }
  });
  const rows = teachers.map((t, ti) => {
    const cells = [];
    for (let p = 0; p < NP; p++) {
      const g = groups[ti][p]; if (!g.size) { cells.push(''); continue; }
      cells.push([...g.entries()].map(([sub, names]) => sub + ' - ' + mergeClassNames(names)).join('\n'));
    }
    return { t, cells, free: cells.filter(x => !x).length };
  });
  // clash: same teacher, same period, same day in two different classes with different subject labels
  teachers.forEach((t, ti) => { for (let p = 0; p < NP; p++) {
    const seen = new Map();
    classes.forEach(c => parseCell(c.cells[p]).forEach(e => { if (keyName(e.teacher) !== keyName(t.short)) return;
      for (let d = e.from; d <= e.to; d++) { const k = d; if (seen.has(k) && seen.get(k).sub !== e.subject) clash.push({ teacher: t.short, period: p + 1, a: seen.get(k).cls, b: c.name, day: d }); else if (!seen.has(k)) seen.set(k, { sub: e.subject, cls: c.name }); }
    })); } });
  const uniq = new Map(); clash.forEach(x => uniq.set(x.teacher + '|' + x.period + '|' + x.a + '|' + x.b, x));
  // free lists per period
  const freeLists = [];
  for (let p = 0; p < NP; p++) {
    const full = [], part = [];
    teachers.forEach((t, ti) => {
      if (t.inFree === false) return;
      const b = busy[ti][p]; if (!b.size) { full.push(t.short); return; }
      const fd = [1, 2, 3, 4, 5, 6].filter(d => !b.has(d)); if (fd.length && fd.length < 6) part.push(t.short + ' (' + rangeText(fd) + ')');
    });
    freeLists.push({ full, part });
  }
  const allFree = []; for (let p = 0; p < NP; p++) allFree.push(teachers.filter((t, ti) => !groups[ti][p].size).map(t => t.short));
  return { rows, freeLists, allFree, unknown, clash: [...uniq.values()] };
}

/* ================= TIME HELPERS ================= */
const toMin = s => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : 510; };
const fmtT = m => Math.floor(m / 60) + ':' + pad2(m % 60);
export {NP,keyName,parseCell,buildTT,toMin,fmtT};
export const DEF = {"v": 1, "settings": {"school": "Workers Welfare H/S School Girls", "city": "Rahim Yar Khan", "session": "2026-27"}, "timings": {"title": "Winter Timings 2026", "startMT": "08:30", "startFri": "08:30", "assembly": "Tilwat Quran Pak, Naat, Teacher address, National Anthem", "rows": [{"label": "Assembly", "mt": 15, "fr": 15}, {"label": "1", "mt": 35, "fr": 30}, {"label": "2", "mt": 30, "fr": 30}, {"label": "3", "mt": 30, "fr": 30}, {"label": "4", "mt": 30, "fr": 30}, {"label": "5", "mt": 30, "fr": 25}, {"label": "Break", "mt": 20, "fr": 15}, {"label": "6", "mt": 35, "fr": 25}, {"label": "7", "mt": 30, "fr": 25}, {"label": "8", "mt": 30, "fr": null}]}, "classes": [{"name": "2nd Year", "incharge": "Ms Shazia", "cells": ["Eng: Shazia", "Chem: Tahira Basheer, Comp.: Shadab", "Phy: Humaira Iqbal, Psychology: Samina Basheer", "Phy.Edu: Humaira Noreen, Math: Madiha, Bio: Yasmeen", "S.St: Humaira Noreen", "T.Q: Khadija", "Urdu: Tanveer", "Eng: Shazia"], "id": null}, {"name": "1st Year", "incharge": "Ms Samina Basheer", "cells": ["Urdu: Samina Basheer", "Eng: Shazia", "Stat: Madiha, Isl Elc: Farkhanda", "Phy: Humaira Iqbal, Phy.Edu: Humaira Noreen, Eco: Samina Basheer", "Comp: Shadab, Che: Tahira Basheer", "Isl: Samina Gulzar", "T.Q: Khadija", "Library Sci: Samina Gulzar, Bio: Yasmeen"], "id": null}, {"name": "10th", "incharge": "Ms Khadija", "cells": ["Urdu: Khadija", "Phy: Humaira Iqbal, Education: Madiha", "Bio: Tahira Basheer, Comp.: Shadab, Isl Elc: Shazia", "Eng: Rukhsana", "Math: Madiha", "Pak Std: Humaira Noreen", "Che: Tahira Basheer, G.Sci: Madiha", "T.Q: Khadija"], "id": null}, {"name": "9th-A", "incharge": "Humaira Noreen", "cells": ["Isl: Humaira Noreen", "Math: Tahira Kousar", "Eng: Asima", "Bio: Tahira Basheer, Comp.: Shadab, Isl Elec(1-3): Farkhanda, Education(4-6): Shazia", "Phy: Humaira Iqbal,  G.Sci: Tehmina", "Che: Tahira Basheer, Isl Elec (4-6): Farkhanda, Education(1-3): Shazia", "Isl: Anjum", "T.Q: Humaira Noreen"], "id": null}, {"name": "9th-B", "incharge": "Ms Asima", "cells": ["Eng: Asima", "T.Q: Khadija", "Math: Tahira Kousar", "Bio: Tahira Basheer, Comp.: Shadab, Isl Elec(1-3): Farkhanda, Education(4-6): Shazia", "Phy: Humaira Iqbal, G.Sci: Tehmina", "Isl Elec (4-6): Farkhanda, Education(1-3): Shazia", "Isl: Asima", "Urdu: Samina Basheer"], "id": null}, {"name": "8th", "incharge": "Ms Samina Gulzar", "cells": ["S.St: Samina Gulzar", "Eng: Asima", "Science: Yasmeen", "Urdu: Samina Gulzar", "Isl(1-3): Shazia, Nazra(4-6): Fiaz", "Comp.: Shadab", "Math: Tahira Kousar", "H.Eco(4-6): Naima, T.Q(1-3):Fiaz"], "id": null}, {"name": "7th", "incharge": "Ms Rukhsana", "cells": ["Eng: Rukhsana", "S.St: Samina Gulzar", "Urdu: Anjum", "Isl: Shagufta", "Math: Tahira Kousar", "Science: Yasmeen", "Comp.: Yasmeen", "H.Eco/T.Q: Rukhsana"], "id": null}, {"name": "6th-A", "incharge": "Ms Tanveer", "cells": ["Urdu: Tanveer", "Comp.: Tanveer", "Isl: Shagufta", "Math: Alia", "Science: Sana PTI", "Eng: Farhat", "T.Q(4-6): Fiaz, H.Eco(1-3): Naheed", "S.St: Asima"], "id": null}, {"name": "6th-B", "incharge": "Ms Tahira Kousar", "cells": ["Math: Tahira Kousar", "Isl: Shagufta", "Urdu: Tanveer", "S.St: Asima", "Science: Alia", "Eng: Samra", "Comp.: Shadab", "H.Eco(1-3): Samra, T.Q(4-6): Fiaz"], "id": null}, {"name": "5th", "incharge": "Ms Naima", "cells": ["Eng: Naima", "Urdu: Anjum", "Isl : Rukhsana", "Math: Tanveer", "Science: Samina Basheer", "Urdu (1-3): Anjum, Eng (4-6): Naima", "S.St: Samra", "Math: Tanveer"], "id": null}, {"name": "4th", "incharge": "Ms Farhat", "cells": ["Eng: Farhat", "Science: Farhat", "S.St: Naima", "Eng(1-3): Farhat, Urdu(4-6): Anjum", "Math: Azia", "Math(1-3): Azia, Nazra(4-6): Fiaz", "Isl: Shagufta", "Urdu: Anjum"], "id": null}, {"name": "Three", "incharge": "Farkhanda", "cells": ["Urdu: Farkhanda", "Urdu: Farkhanda", "Math: Azia,", "Math: Azia", "Eng: Naheed", "Eng: Naheed", "Isl/Nazra: Farkhanda", "G.K: Farhat"], "id": null}, {"name": "Two", "incharge": "Ms Azia", "cells": ["Math: Azia", "N.Q(1-3): Fiaz, Math(4-6): Azia", "G.K: Farhat", "Eng: Samra", "Eng: Samra", "Urdu: Rukhsana", "Urdu: Rukhsana", "Isl/Nazra: Farkhanda"], "id": null}, {"name": "One", "incharge": "Ms Alia", "cells": ["Math: Alia", "Math: Alia", "Eng: Naheed", "Isl/N.Q: Fiaz", "Urdu: Robina", "Urdu: Robina", "G.K: Naima", "Eng: Naheed"], "id": null}, {"name": "K.G", "incharge": "Ms Robina", "cells": ["Eng: Robina", "Eng: Robina", "Urdu:  Robina", "Urdu:  Robina", "G.K: Khadija", "N.Q(1-3): Fiaz, N.Q(4-6): Shagufta", "Math: Alia", "Math: Alia"], "id": null}, {"name": "ECCE", "incharge": "Ms Yasmeen", "cells": ["Math: Areej", "Activity: Naima", "Eng: Samra", "G.K: Naheed", "Urdu: Naima", "", "", ""], "id": null}, {"name": "III IV V", "incharge": "Ms Areej", "cells": ["Math: Areej", "Activity: Areej", "Eng: Areej", "G.K:Areej", "Urdu: Areej", "", "", ""], "id": null}], "teachers": [{"name": "Ms Humaira Iqbal - S.S (Phys)", "short": "Humaira Iqbal", "inFree": true}, {"name": "Ms Madiha Mehmood - S.S (Stat)", "short": "Madiha", "inFree": true}, {"name": "Ms Shazia Ismail - S.S (Eng)", "short": "Shazia", "inFree": true}, {"name": "Ms Samina Bashir - S.S", "short": "Samina Basheer", "inFree": true}, {"name": "Ms Samina Gulzar - S.S", "short": "Samina Gulzar", "inFree": true}, {"name": "Ms Humaira Noreen-S.S", "short": "Humaira Noreen", "inFree": true}, {"name": "Ms Shabana Anjum - S.S.T (Arts)", "short": "Anjum", "inFree": true}, {"name": "Ms Shagufta Bano - S.S.T (Arts)", "short": "Shagufta", "inFree": true}, {"name": "Ms Asima Ikram - S.S.T (Arts)", "short": "Asima", "inFree": true}, {"name": "Ms Tahira Kousar - S.S.T (Sci)", "short": "Tahira Kousar", "inFree": true}, {"name": "Ms Rukhsana Maqbool - S.S.T (Arts)", "short": "Rukhsana", "inFree": true}, {"name": "Tahira Basheer-SST Science", "short": "Tahira Basheer", "inFree": true}, {"name": "Ms Tanveer Shehzadi - S.S.T (Arts)", "short": "Tanveer", "inFree": true}, {"name": "Ms Shadab Afshan - S.S.T (I.T)", "short": "Shadab", "inFree": true}, {"name": "Mrs Khadija Bano - S.S.T", "short": "Khadija", "inFree": true}, {"name": "Ms Naima Tayyab - S.S.T", "short": "Naima", "inFree": true}, {"name": "Ms Samra Tabassum - S.S.T", "short": "Samra", "inFree": true}, {"name": "Ms Naheed Akhtar - S.S.T", "short": "Naheed", "inFree": true}, {"name": "Ms Farkhanda Jabeen - S.S.T", "short": "Farkhanda", "inFree": true}, {"name": "Ms Farhat Yasmeen - S.S.T", "short": "Farhat", "inFree": true}, {"name": "Ms Robina Bashir - E.S.E", "short": "Robina", "inFree": true}, {"name": "Ms Azia Sadaf - E.S.E", "short": "Azia", "inFree": true}, {"name": "Ms Alia Sadaf - E.S.E", "short": "Alia", "inFree": true}, {"name": "Ms Yasmeen Jalil - E.S.E", "short": "Yasmeen", "inFree": true}, {"name": "Mr. Fiaz Ahamed-ESE Arabic", "short": "Fiaz", "inFree": true}, {"name": "Ms Sana-PTI", "short": "Sana PTI", "inFree": false}, {"name": "Ms Tehmina L-A", "short": "Tehmina", "inFree": false}, {"name": "Ms Areej", "short": "Areej", "inFree": true}, {"name": "Ms Sana", "short": "Ms Sana", "inFree": false}]};
