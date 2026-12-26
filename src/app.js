/* Veristep UI: wires the textarea to the engine and paints the verdict. */
(function () {
  'use strict';
  var V = globalThis.Veristep;
  var EXAMPLES = globalThis.VeristepExamples || [];

  var stepsEl = document.getElementById('steps');
  var gutterEl = document.getElementById('gutter');
  var examplesEl = document.getElementById('examples');
  var verdictEl = document.getElementById('verdict');
  var listEl = document.getElementById('step-list');
  var diagEl = document.getElementById('diagnosis');
  var answerEl = document.getElementById('answer-value');
  var answerNoteEl = document.getElementById('answer-note');
  var checkRowsEl = document.getElementById('check-rows');
  var btnCopyLink = document.getElementById('btn-copy-link');
  var btnCopyReport = document.getElementById('btn-copy-report');
  var btnClear = document.getElementById('btn-clear');

  var res = null;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function lines() {
    return stepsEl.value.split('\n').map(function (s) { return s.replace(/\s+$/, ''); });
  }

  function paintGutter() {
    var n = Math.max(1, stepsEl.value.split('\n').length);
    var out = [];
    for (var i = 1; i <= n; i++) out.push(String(i));
    gutterEl.textContent = out.join('\n');
  }

  function paintExamples() {
    var current = stepsEl.value.trim();
    examplesEl.innerHTML = '';
    EXAMPLES.forEach(function (ex) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (ex.lines.join('\n').trim() === current ? ' active' : '');
      b.setAttribute('data-example', ex.id);
      b.innerHTML = esc(ex.name) + '<small>' + esc(ex.hint) + '</small>';
      b.addEventListener('click', function () {
        stepsEl.value = ex.lines.join('\n');
        run();
      });
      examplesEl.appendChild(b);
    });
  }

  function verdictBanner(res) {
    var sm = res.summary;
    if (!sm.total) {
      return '<div class="banner warn"><span class="icon">·</span><div><strong>Nothing to check yet</strong>' +
        '<span class="detail">Type at least one equation, or pick an example above.</span></div></div>';
    }
    if (sm.firstBreak < 0) {
      var sol = sm.solution;
      var extra = sol && sol.text ? ' — ' + sol.text : '';
      return '<div class="banner ok"><span class="icon">✓</span><div><strong>Every step is the same equation' + esc(extra) + '</strong>' +
        '<span class="detail">' + sm.total + ' line' + (sm.total === 1 ? '' : 's') + ' read · ' +
        Math.max(0, sm.same - 1) + ' step' + (sm.same - 1 === 1 ? '' : 's') + ' keep the same solutions.</span></div></div>';
    }
    var st = res.steps[sm.firstBreak];
    var isInvalid = st.status === 'invalid';
    var d = st.diagnosis || {};
    var title = isInvalid ? 'Line ' + st.lineNo + ' could not be read' : 'The first break is at line ' + st.lineNo;
    var detail = isInvalid ? (st.analysis.error || '') : (d.title || 'not the same equation as the line above');
    return '<div class="banner bad"><span class="icon">✕</span><div><strong>' + esc(title) + '</strong>' +
      '<span class="detail">' + esc(detail) + '</span></div></div>';
  }

  function stepRow(st, idx) {
    var badges = {
      first: 'start',
      same: '✓ same equation',
      break: '✕ not the same',
      invalid: '⚠ unreadable',
      unchecked: 'not checked'
    };
    var a = st.analysis;
    var meta = '';
    if (a && a.ok) {
      var bits = [];
      if (a.canonical) bits.push('<code>' + esc(a.canonical) + '</code>');
      if (a.solution && a.solution.text) bits.push('solves to <strong>' + esc(a.solution.text) + '</strong>');
      meta = bits.join(' · ');
    } else if (a && a.error) {
      meta = esc(a.error);
    }
    return '<li class="step ' + st.status + '" data-status="' + st.status + '">' +
      '<span class="no">' + st.lineNo + '</span>' +
      '<div><div class="math">' + esc(st.text) + '</div>' + (meta ? '<div class="meta">' + meta + '</div>' : '') + '</div>' +
      '<span class="badge">' + badges[st.status] + '</span>' +
      '</li>';
  }

  function paintSteps() {
    listEl.innerHTML = '';
    res.steps.forEach(function (st) { listEl.insertAdjacentHTML('beforeend', stepRow(st)); });
  }

  function paintDiagnosis() {
    var sm = res.summary;
    if (sm.firstBreak < 0) { diagEl.hidden = true; diagEl.innerHTML = ''; return; }
    var st = res.steps[sm.firstBreak];
    var d = st.diagnosis || {};
    var html = '<h3>' + esc(d.title || 'This line is not the same equation') + '</h3>';
    if (d.hint) html += '<p>' + esc(d.hint) + '</p>';
    var ev = [];
    if (st.status === 'break' && sm.firstBreak > 0) {
      var prev = res.steps[sm.firstBreak - 1].analysis;
      if (prev && prev.ok && prev.diff && st.analysis && st.analysis.ok && st.analysis.diff) {
        ev.push('above: ' + prev.canonical + '   →   this line: ' + st.analysis.canonical);
        var s = V.sampleAgrees(prev.diff, st.analysis.diff);
        if (s) ev.push('sampled at ' + s.tested + ' points: ' + s.agreed + ' agree');
      }
    }
    if (ev.length) html += '<div class="evidence">' + esc(ev.join('  ·  ')) + '</div>';
    diagEl.innerHTML = html;
    diagEl.hidden = false;
  }

  function paintAnswer() {
    var sm = res.summary;
    if (!sm.total) { answerEl.textContent = '—'; answerNoteEl.textContent = ''; return; }
    if (sm.firstBreak < 0) {
      var sol = sm.solution;
      answerEl.textContent = sol && sol.text ? sol.text : '—';
      var note = sm.total + ' line' + (sm.total === 1 ? '' : 's') + ', every step is the same equation.';
      if (sol && sol.kind === 'identity') note = 'This is an identity — true for every value.';
      if (sol && sol.kind === 'none') note = 'This equation has no solution.';
      if (sol && sol.kind === 'multi') note = 'More than one variable — no single number to solve for.';
      answerNoteEl.textContent = note;
    } else {
      var good = sm.lastGoodIndex >= 0 ? res.steps[sm.lastGoodIndex].analysis : null;
      answerEl.textContent = good && good.solution ? good.solution.text : '—';
      answerNoteEl.textContent = 'Last sound line: line ' + (good ? res.steps[sm.lastGoodIndex].lineNo : '—') +
        ' · first break at line ' + res.steps[sm.firstBreak].lineNo;
    }
  }

  function paintChecks() {
    var sm = res.summary;
    var rows = [];
    rows.push(['Lines read', sm.valid + ' / ' + sm.total, sm.valid === sm.total && sm.total > 0]);
    rows.push(['Same-equation steps', Math.max(0, sm.same - 1) + ' / ' + Math.max(0, sm.total - 1),
      sm.firstBreak < 0 && sm.total > 0]);
    if (sm.firstBreak > 0) {
      var prev = res.steps[sm.firstBreak - 1].analysis;
      var cur = res.steps[sm.firstBreak].analysis;
      if (prev && prev.ok && cur && cur.ok && prev.diff && cur.diff) {
        var s = V.sampleAgrees(prev.diff, cur.diff);
        if (s) rows.push(['Sampled at ' + s.tested + ' points (first break pair)',
          s.agreed + ' / ' + s.tested + ' agree', s.agreed === s.tested]);
      }
    } else if (sm.total > 1) {
      var good = true, sampled = 0, rootOnly = 0;
      for (var i = 1; i < res.steps.length; i++) {
        var a = res.steps[i - 1].analysis, b = res.steps[i].analysis;
        if (!a.ok || !b.ok || !a.diff || !b.diff) continue;
        // A step accepted because the roots match (x^2 = 0 -> x = 0) is not a
        // constant-multiple pair, so the ratio sample does not apply to it.
        if (res.steps[i].status === 'same' && !V.seesawMul(a.diff, b.diff)) { rootOnly += 1; continue; }
        sampled += 1;
        var sg = V.sampleAgrees(a.diff, b.diff);
        if (sg && sg.agreed !== sg.tested) good = false;
      }
      if (sampled > 0) rows.push(['Sampled at 40 points (every step)', good ? 'agree' : 'disagree', good]);
      if (rootOnly > 0) rows.push(['Root sets match (' + rootOnly + ' step' + (rootOnly === 1 ? '' : 's') + ')', 'agree', true]);
    }
    checkRowsEl.innerHTML = '';
    rows.forEach(function (r) {
      var cls = r[2] ? 'ok' : 'bad';
      checkRowsEl.insertAdjacentHTML('beforeend',
        '<div class="check-row"><span class="k">' + esc(r[0]) + '</span><span class="v ' + cls + '">' + esc(r[1]) + '</span></div>');
    });
  }

  function run() {
    paintGutter();
    var L = lines();
    res = V.checkSteps(L);
    verdictEl.innerHTML = verdictBanner(res);
    paintSteps();
    paintDiagnosis();
    paintAnswer();
    paintChecks();
    paintExamples();
    try {
      history.replaceState(null, '', stepsEl.value ? '#s=' + encodeURIComponent(stepsEl.value) : location.pathname + location.search);
    } catch (e) { /* file:// may refuse */ }
  }

  function reportText() {
    var out = ['Veristep report'];
    if (!res) return out[0];
    res.steps.forEach(function (st) {
      out.push(st.lineNo + '. ' + st.text + '  [' + st.status + ']' +
        (st.analysis && st.analysis.ok && st.analysis.solution ? '  ' + st.analysis.solution.text : ''));
    });
    out.push('Summary: ' + (res.summary.complete ? 'every step is the same equation' :
      'first break at line ' + (res.steps[res.summary.firstBreak] ? res.steps[res.summary.firstBreak].lineNo : '—')));
    if (res.summary.solution) out.push((res.summary.complete ? 'Solution: ' : 'Last sound line: ') + res.summary.solution.text);
    return out.join('\n');
  }

  function copy(text, btn, label) {
    function done() {
      var old = btn.textContent;
      btn.textContent = label;
      setTimeout(function () { btn.textContent = old; }, 1400);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { done(); });
    } else {
      done();
    }
  }

  btnCopyLink.addEventListener('click', function () {
    try { history.replaceState(null, '', '#s=' + encodeURIComponent(stepsEl.value)); } catch (e) {}
    copy(location.href, btnCopyLink, 'Copied');
  });
  btnCopyReport.addEventListener('click', function () { copy(reportText(), btnCopyReport, 'Copied'); });
  btnClear.addEventListener('click', function () {
    stepsEl.value = '';
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    run();
    stepsEl.focus();
  });
  stepsEl.addEventListener('input', run);

  // boot: hash -> example -> first example
  function boot() {
    var fromHash = null;
    var m = /[#&]s=([^&]*)/.exec(location.hash);
    if (m) {
      try { fromHash = decodeURIComponent(m[1]); } catch (e) { fromHash = null; }
    }
    if (fromHash) stepsEl.value = fromHash;
    else if (EXAMPLES.length) stepsEl.value = EXAMPLES[0].lines.join('\n');
    run();
  }

  boot();
})();
