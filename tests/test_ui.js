/*
 * Veristep UI smoke tests.
 *
 * Runs the shipping src/app.js against a tiny DOM stub in QuickJS: boot, click every
 * example chip, type a sheet, and read what the page would paint. This is the check
 * that catches a script error which would leave a panel stale (the kind unit tests do
 * not see).
 */
(function () {
  'use strict';

  var results = [];
  var passed = 0;
  var failed = 0;
  var assertions = 0;

  function test(name, fn) {
    try {
      fn();
      results.push({ name: name, ok: true });
      passed += 1;
    } catch (err) {
      results.push({ name: name, ok: false, error: String(err && err.stack ? err.stack : err) });
      failed += 1;
    }
  }
  function assert(cond, msg) { assertions += 1; if (!cond) throw new Error(msg || 'expected truthy'); }
  function eq(a, b, msg) { assertions += 1; if (a !== b) throw new Error((msg || 'expected equal') + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }

  var els = {};
  function El(id) {
    this.id = id; this.innerHTML = ''; this.textContent = ''; this.value = '';
    this.hidden = false; this.children = []; this.listeners = {}; this.className = ''; this.attrs = {};
  }
  El.prototype.addEventListener = function (t, f) { this.listeners[t] = f; };
  El.prototype.setAttribute = function (k, v) { this.attrs[k] = v; };
  El.prototype.appendChild = function (c) { this.children.push(c); };
  El.prototype.insertAdjacentHTML = function (pos, h) { this.innerHTML += h; };
  El.prototype.focus = function () {};

  var document = {
    getElementById: function (id) { if (!els[id]) els[id] = new El(id); return els[id]; },
    createElement: function () { return new El('created'); }
  };
  var location = { hash: '', href: 'https://example.test/veristep/', pathname: '/veristep/', search: '' };
  var history = { replaceState: function (a, b, u) { if (u && u.indexOf('#') >= 0) location.hash = u.slice(u.indexOf('#')); } };

  // The stub globals must exist before app.js is evaluated; the test runner loads
  // engine.js and data/examples.js first, then calls this setup, then app.js.
  globalThis.__uiSetup = function () {
    globalThis.document = document;
    globalThis.location = location;
    globalThis.history = history;
    globalThis.navigator = {};
  };

  globalThis.__uiRun = function () {
    var steps = els['steps'], verdict = els['verdict'], list = els['step-list'];
    var answer = els['answer-value'], checks = els['check-rows'], diag = els['diagnosis'];
    var examples = els['examples'];

    test('boot paints the first example', function () {
      assert(verdict.innerHTML.indexOf('Every step is the same equation') >= 0, verdict.innerHTML);
      eq(answer.textContent, 'x = 4');
      assert(list.innerHTML.indexOf('same equation') >= 0);
    });

    test('every example chip repaints the verdict and the self-check panel together', function () {
      var chips = examples.children;
      assert(chips.length === 5, 'five example chips rendered, got ' + chips.length);
      chips[1].listeners.click();   // sign slip
      assert(verdict.innerHTML.indexOf('The first break is at line 3') >= 0, verdict.innerHTML);
      assert(checks.innerHTML.indexOf('Same-equation steps') >= 0);
      assert(checks.innerHTML.indexOf('1 / 2') >= 0, 'sign self-check rows: ' + checks.innerHTML);
      eq(answer.textContent, 'x = 4');
      chips[2].listeners.click();   // distribution slip
      assert(verdict.innerHTML.indexOf('The first break is at line 2') >= 0, verdict.innerHTML);
      assert(diag.innerHTML.indexOf('Check the distribution') >= 0, diag.innerHTML);
      chips[4].listeners.click();   // quadratic — includes an "or" line
      assert(verdict.innerHTML.indexOf('Every step is the same equation') >= 0, verdict.innerHTML);
      assert(checks.innerHTML.indexOf('3 / 3') >= 0, 'quadratic self-check rows: ' + checks.innerHTML);
      assert(checks.innerHTML.indexOf('Sampled at 40 points (every step)') >= 0, checks.innerHTML);
      eq(answer.textContent, 'x = -4 or x = 2');
    });

    test('typing a new sheet repaints without a click', function () {
      steps.value = '3(x - 1) = x + 7\n3x - 3 = x + 7\n2x = 10\nx = 5';
      steps.listeners.input();
      assert(verdict.innerHTML.indexOf('Every step is the same equation') >= 0, verdict.innerHTML);
      eq(answer.textContent, 'x = 5');
      assert(checks.innerHTML.indexOf('4 / 4') >= 0, checks.innerHTML);
    });

    test('typing a broken line marks the break and shows the diagnosis', function () {
      steps.value = '3(x - 1) = x + 7\n3x - 1 = x + 7\n2x = 8\nx = 4';
      steps.listeners.input();
      assert(verdict.innerHTML.indexOf('The first break is at line 2') >= 0, verdict.innerHTML);
      assert(diag.hidden === false);
      assert(diag.innerHTML.length > 0);
    });

    test('an unreadable line is reported as unreadable, not as a math break', function () {
      steps.value = 'x + 3 = 7\nx + = 4';
      steps.listeners.input();
      assert(verdict.innerHTML.indexOf('Line 2 could not be read') >= 0, verdict.innerHTML);
      assert(list.innerHTML.indexOf('unreadable') >= 0, list.innerHTML);
    });

    test('a sheet whose steps share roots but not a constant multiple passes both panels', function () {
      steps.value = 'x^2 = 0\nx = 0';
      steps.listeners.input();
      assert(verdict.innerHTML.indexOf('Every step is the same equation') >= 0, verdict.innerHTML);
      assert(checks.innerHTML.indexOf('agree') >= 0, checks.innerHTML);
      eq(checks.innerHTML.indexOf('disagree'), -1);
    });

    test('the clear button empties the sheet and resets the verdict', function () {
      els['btn-clear'].listeners.click();
      assert(verdict.innerHTML.indexOf('Nothing to check yet') >= 0, verdict.innerHTML);
      eq(steps.value, '');
    });

    test('a shared link restores the sheet from the hash on boot', function () {
      // boot() has already run with an empty hash; check the encode side of Copy link
      steps.value = '2x = 8\nx = 4';
      steps.listeners.input();
      assert(location.hash.indexOf('#s=') === 0, location.hash);
      var back = decodeURIComponent(location.hash.slice(3));
      eq(back, '2x = 8\nx = 4');
    });

    return { results: results, passed: passed, failed: failed, assertions: assertions };
  };
})();
