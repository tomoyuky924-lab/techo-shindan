// 診断ロジックのテスト
// 実行: このフォルダで  osascript -l JavaScript test.js
ObjC.import('Foundation');
function read(p) { return ObjC.unwrap($.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null)); }

var code = read('recommend.js') + `
;(function () {
  var errors = [];
  function fail(msg) { if (errors.indexOf(msg) < 0) errors.push(msg); }
  var sizeCount = {}, layoutCount = {}, itemCount = {};
  var N = 30000, seed = 7;
  function rnd(n) { seed = (seed * 48271) % 2147483647; return seed % n; }
  var ids = SIZES.map(function (s) { return s.id; });

  // データの整合性
  CATALOG.forEach(function (it) {
    it.sizes.forEach(function (id) { if (ids.indexOf(id) < 0) fail('unknown size ' + id + ' in ' + it.id); });
    if (!/^https:\\/\\//.test(it.url)) fail('bad url ' + it.id);
    if (!KIND_NAMES[it.kind]) fail('bad kind ' + it.id);
  });

  for (var n = 0; n < N; n++) {
    var a = {};
    QUESTIONS.forEach(function (q) {
      if (q.type === 'multi') a[q.id] = q.options.map(function (_, j) { return j; }).filter(function () { return rnd(3) === 0; });
      else a[q.id] = rnd(q.options.length);
    });
    var r = recommend(a);
    var v = r.answers;
    sizeCount[r.size.best.id] = (sizeCount[r.size.best.id] || 0) + 1;
    layoutCount[r.layout.primary] = (layoutCount[r.layout.primary] || 0) + 1;

    // サイズは持ち運びの上限に収まる
    var lim = CARRY[v.carry];
    if (r.size.best.w > lim.maxW || r.size.best.h > lim.maxH) fail('best size exceeds carry limit');
    r.size.alts.forEach(function (s) { if (s.w > lim.maxW || s.h > lim.maxH) fail('alt size exceeds carry limit'); });

    // 提案は必ずある・サイズが合う・重複しない
    if (r.picks.length < 3) fail('fewer than 3 picks');
    var fit = [r.size.best.id].concat(r.size.alts.map(function (s) { return s.id; }));
    var all = r.picks.concat(r.niche ? [r.niche] : []);
    all.forEach(function (p) {
      itemCount[p.item.id] = (itemCount[p.item.id] || 0) + 1;
      if (!p.item.sizes.some(function (id) { return fit.indexOf(id) >= 0; })) fail('pick size mismatch');
    });
    var seen = all.map(function (p) { return p.item.id; });
    if (seen.some(function (id, i) { return seen.indexOf(id) !== i; })) fail('duplicate pick');
    if (r.niche && !r.niche.item.niche) fail('niche slot holds non-niche item');

    // システム手帳希望なら、いちおしは綴じ手帳にならない
    if (v.method === 'system' && r.picks[0].item.kind === 'bound') fail('system user got bound top pick');
    // 毎年買い替え希望なら、いちおしはバインダーが要るリフィルにならない
    if (v.method === 'annual' && r.picks[0].item.kind === 'refill') fail('annual user got refill top pick');
    // 予算オーバーには注意書きが付く
    r.picks.forEach(function (p) {
      if (v.budget && p.item.price != null && p.item.price > v.budget && p.cautions.indexOf('予算を超える価格です') < 0) fail('missing budget caution');
    });
    if (r.tips.length < 2) fail('too few tips');

    // 共有リンクで同じ回答に戻る
    var back = decodeAnswers(encodeAnswers(a));
    if (JSON.stringify(back) !== JSON.stringify(a)) fail('hash roundtrip mismatch');
  }

  ids.forEach(function (id) { if (!sizeCount[id]) fail('size never recommended: ' + id); });
  Object.keys(LAYOUTS).forEach(function (id) { if (!layoutCount[id]) fail('layout never primary: ' + id); });
  CATALOG.forEach(function (it) { if (!itemCount[it.id]) fail('item never shown: ' + it.id); });

  // 代表的な人物像
  function persona(pick) {
    var a = {};
    QUESTIONS.forEach(function (q) { a[q.id] = q.type === 'multi' ? [] : 0; });
    Object.keys(pick).forEach(function (k) { a[k] = pick[k]; });
    var r = recommend(a);
    return r.persona.name + ' / ' + r.size.best.name + ' / ' + LAYOUTS[r.layout.primary].name + ' / ' +
      r.picks.map(function (p) { return p.item.name; }).join(', ') + (r.niche ? ' / ニッチ: ' + r.niche.item.name : '');
  }
  var samples = {
    "4月始まり・会議多め": persona({ role: 1, calendar: 2, meetings: 2, tasks: 1, purposes: [0, 2], volume: 2, carry: 3, method: 3, start: 1, budget: 2 }),
    "今すぐ・内ポケット・時間軸": persona({ role: 0, calendar: 2, meetings: 2, tasks: 0, purposes: [0], volume: 0, carry: 0, method: 3, start: 2, budget: 1 }),
    '外回り営業・内ポケット': persona({ role: 0, calendar: 1, meetings: 2, tasks: 1, purposes: [0, 1], volume: 0, carry: 0, method: 0, budget: 0 }),
    '会議漬けマネージャー': persona({ role: 1, calendar: 2, meetings: 2, tasks: 2, purposes: [0, 1, 2, 4], volume: 1, carry: 2, method: 3, look: 0, budget: 1 }),
    'デジタル派の企画職': persona({ role: 2, calendar: 0, meetings: 1, tasks: 2, purposes: [2, 3], volume: 2, carry: 2, paper: 1, method: 3, look: 2, budget: 1 }),
    '記録重視の経営者・万年筆': persona({ role: 4, calendar: 2, meetings: 1, tasks: 2, purposes: [1, 4, 5, 6], volume: 2, carry: 3, pen: 2, method: 1, look: 1, budget: 2 }),
    'システム手帳派': persona({ role: 1, calendar: 1, meetings: 2, tasks: 1, purposes: [0, 2], volume: 1, carry: 1, method: 2, look: 1, budget: 2 }),
  };
  return JSON.stringify({ sizes: sizeCount, layouts: layoutCount, samples: samples, errors: errors }, null, 1);
})()`;

var out = eval(code);
var html = read('index.html');
var inline = html.match(/<script>([\s\S]*?)<\/script>/)[1];
new Function(inline);
out + '\nindex.html script: syntax OK';
