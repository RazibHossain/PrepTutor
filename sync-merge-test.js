// Extracts the pure merge/diff functions from PrepTutor.html and tests them.
const fs = require('fs');
const html = fs.readFileSync('PrepTutor.html', 'utf8');
const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
function grab(a, b) {
  const s = js.indexOf(a);
  if (s < 0) throw new Error('missing start: ' + a);
  const e = js.indexOf(b, s);
  if (e < 0) throw new Error('missing end: ' + b);
  return js.slice(s, e);
}
const src = grab('function normalizeQuestion', 'function touchQuestion')
  + grab('function qMap(', 'function diffSummaryHtml(');
const fn = new Function('genId', src + '\n; return { normalizeQuestion, qMap, mergeQuestionLists, diffCounts };');
const M = fn(() => 'id' + Math.random().toString(36).slice(2, 8));

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) pass++; else { fail++; console.error('FAIL: ' + name); } };
const T = (o) => Object.assign({ question: 'q', answer: 'a', topic: 't', subtopic: 's', level: 'medium', revisionType: 'regular', tags: [], favorite: false, practiceCount: 0, lastPracticed: null, known: false, deleted: false, deletedAt: null }, o);

// 1. defaults
const n = M.normalizeQuestion({ question: 'x', answer: 'y', topic: 'z' });
ok(!!n.id && !!n.createdAt && n.updatedAt === n.createdAt && n.deleted === false && n.revisionType === 'regular', 'normalize defaults');

// 2. union
let merged = M.mergeQuestionLists([T({ id: 'a', updatedAt: 100 }), T({ id: 'b', updatedAt: 100 })], [T({ id: 'b', updatedAt: 100 }), T({ id: 'c', updatedAt: 200 })]);
ok(merged.length === 3 && merged.map(x => x.id).sort().join(',') === 'a,b,c', 'union merge');

// 3. remote newer wins
merged = M.mergeQuestionLists([T({ id: 'a', question: 'old', updatedAt: 100 })], [T({ id: 'a', question: 'new', updatedAt: 200 })]);
ok(merged[0].question === 'new', 'remote newer wins');

// 4. local newer wins
merged = M.mergeQuestionLists([T({ id: 'a', question: 'mine', updatedAt: 300 })], [T({ id: 'a', question: 'theirs', updatedAt: 200 })]);
ok(merged[0].question === 'mine', 'local newer wins');

// 5. tombstone propagation
const tomb = T({ id: 'a', deleted: true, deletedAt: 500, updatedAt: 500 });
merged = M.mergeQuestionLists([T({ id: 'a', updatedAt: 400 })], [tomb]);
ok(merged[0].deleted === true, 'deletion propagates');

// 6. edit after delete resurrects
merged = M.mergeQuestionLists([T({ id: 'a', question: 'edited', updatedAt: 600 })], [tomb]);
ok(merged[0].deleted === false && merged[0].question === 'edited', 'edit after delete resurrects');

// 7. diff counts
const base = [T({ id: 'a', updatedAt: 1 }), T({ id: 'b', updatedAt: 1 })];
const cur = [T({ id: 'a', updatedAt: 2 }), T({ id: 'c', updatedAt: 3 }), T({ id: 'b', deleted: true, deletedAt: 5, updatedAt: 5 })];
const d = M.diffCounts(cur, base);
ok(d.added === 1 && d.edited === 1 && d.deleted === 1, 'diff counts ' + JSON.stringify(d));

// 8. no changes
const z = M.diffCounts(base, base);
ok(z.added === 0 && z.edited === 0 && z.deleted === 0, 'diff no change');

// 9. merge of identical banks is a no-op diff
const same = M.mergeQuestionLists(base, base);
const z2 = M.diffCounts(same, base);
ok(z2.added === 0 && z2.edited === 0 && z2.deleted === 0, 'identical merge -> clean');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
