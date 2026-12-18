// The chapter lists live in ../../shared/syllabus.json (also read by the server).
import data from '../../shared/syllabus.json';

export const ALL = data.subjects;
export const GROUPS = { science: 'Science', commerce: 'Commerce', arts: 'Arts' };
export const subjectsFor = u => ALL.filter(s => s.level === (u.level || 'HSC') && s.groups.includes(u.group || 'science'));

// Each chapter has 4 parts (concepts, book, MCQ, CQ). Old saves with only {d:true} count as all four.
export const partsDone = x => (x?.p ? x.p.filter(Boolean).length : x?.d ? 4 : 0);

// Each chapter = 1 study unit (filled in quarters) + R revision units. Revisions only count once all 4 parts are done.
export function calc(progress, R, subjects) {
  let total = 0, done = 0;
  subjects.forEach(s => s.ch.forEach((_, i) => {
    const p = progress[`${s.id}-${i}`], n = partsDone(p); total += 1 + R; done += n / 4;
    if (n === 4) for (let k = 0; k < R; k++) if (p.r?.[k]) done++;
  }));
  return total ? (done / total) * 100 : 0;
}

// Per-column breakdown for the rings.
export function parts(progress, R, subjects) {
  let n = 0, s = 0; const r = [0, 0, 0];
  subjects.forEach(x => x.ch.forEach((_, i) => {
    n++; const p = progress[`${x.id}-${i}`], d = partsDone(p); s += d / 4;
    if (d === 4) for (let k = 0; k < R; k++) if (p.r?.[k]) r[k]++;
  }));
  const pc = v => (n ? (v / n) * 100 : 0);
  return { study: pc(s), revs: r.slice(0, R).map(pc), total: n };
}
