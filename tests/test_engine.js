/*
 * Veristep test suite.
 *
 * Runs the shipping src/engine.js inside QuickJS (tests/run_tests.py), so the code
 * under test is exactly the file the browser loads. Every assertion is checked
 * against a hand-computed result or an algebraic invariant.
 */
(function () {
  'use strict';
  var V = globalThis.Veristep;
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
      results.push({ name: name, ok: false, error: String(err && err.message ? err.message : err) });
      failed += 1;
    }
  }
  function count() { assertions += 1; }
  function assert(cond, msg) { count(); if (!cond) throw new Error(msg || 'expected truthy'); }
  function eq(a, b, msg) { count(); if (a !== b) throw new Error((msg || 'expected equal') + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }
  function close(a, b, tol, msg) {
    count();
    var t = tol === undefined ? 1e-9 : tol;
    if (!(Math.abs(a - b) <= t)) throw new Error((msg || 'expected close') + ': got ' + a + ', want ' + b);
  }
  function poly(text) { return V.toPoly(V.parseExpression(text)); }
  function line(text) { return V.analyzeLine(text); }

  // ---------------------------------------------------------- rationals
  test('rationals reduce to lowest terms', function () {
    eq(V.rat(4, 6).join('/'), '2/3');
    eq(V.rat(-4, 6).join('/'), '-2/3');
    eq(V.rat(6, -3).join('/'), '-2/1');
  });

  test('decimal parses exactly to a fraction', function () {
    eq(V.parseDecimal('0.25').join('/'), '1/4');
    eq(V.parseDecimal('1.5').join('/'), '3/2');
    eq(V.parseDecimal('12').join('/'), '12/1');
    eq(V.parseDecimal('0.05').join('/'), '1/20');
    eq(V.parseDecimal('.5').join('/'), '1/2');
  });

  // ---------------------------------------------------------- tokenizer
  test('tokenizer splits numbers, variables and operators', function () {
    var t = V.tokenize('2x+3');
    eq(t.length, 4);
    eq(t[0].type, 'num'); eq(t[0].raw, '2');
    eq(t[1].type, 'ident'); eq(t[1].name, 'x');
    eq(t[2].op, '+');
    eq(t[3].raw, '3');
  });

  test('tokenizer accepts unicode operators', function () {
    var t = V.tokenize('2\u00d73\u22121');
    eq(t[1].op, '*');
    eq(t[3].op, '-');
  });

  test('tokenizer reads juxtaposed letters as separate variables', function () {
    var t = V.tokenize('xy');
    eq(t.length, 2);
    eq(t[0].name, 'x');
    eq(t[1].name, 'y');
  });

  test('tokenizer rejects an unknown character', function () {
    var threw = false;
    try { V.tokenize('x @ 2'); } catch (e) { threw = true; }
    assert(threw, 'should throw on @');
  });

  // ---------------------------------------------------------- polynomial arithmetic
  test('linear expression normalises', function () {
    eq(V.polyStr(poly('2x+3')), '2x + 3');
  });

  test('difference of squares expands', function () {
    eq(V.polyStr(poly('(x+1)(x-1)')), 'x^2 - 1');
  });

  test('distribution expands 2(x+3)', function () {
    eq(V.polyStr(poly('2(x+3)')), '2x + 6');
  });

  test('unary minus binds after the power', function () {
    eq(V.polyStr(poly('-x^2')), '-x^2');
  });

  test('implicit coefficient binds to the power', function () {
    eq(V.polyStr(poly('2x^2')), '2x^2');
  });

  test('division by a number scales the coefficients', function () {
    eq(V.polyStr(poly('x/2')), '1/2*x');
    eq(V.polyStr(poly('(x+2)/2')), '1/2*x + 1');
  });

  test('operator precedence: + binds looser than *', function () {
    eq(V.polyStr(poly('2+3*4')), '14');
    eq(V.polyStr(poly('(2+3)*4')), '20');
  });

  test('power is right associative', function () {
    eq(V.polyStr(poly('2^3^2')), '512');
  });

  test('like terms combine', function () {
    eq(V.polyStr(poly('2x+3x-5x')), '0');
    eq(V.polyStr(poly('x*x*x')), 'x^3');
  });

  test('multi-variable product keeps both variables', function () {
    eq(V.polyStr(poly('(x+y)^2')), '2x*y + x^2 + y^2');
  });

  test('sqrt-like exponent is rejected', function () {
    var threw = false;
    try { poly('x^0.5'); } catch (e) { threw = true; }
    assert(threw, 'fractional exponent should throw');
  });

  test('division by a variable expression is refused with a message', function () {
    var a = line('1/x = 2');
    eq(a.ok, false);
    assert(a.error.indexOf('division') >= 0 || a.error.indexOf('Division') >= 0, a.error);
  });

  test('negative exponent is refused', function () {
    var a = line('x^-1 = 2');
    eq(a.ok, false);
  });

  // ---------------------------------------------------------- line analysis
  test('a line without "=" is refused', function () {
    var a = line('2x + 3');
    eq(a.ok, false);
    assert(a.error.indexOf('=') >= 0, a.error);
  });

  test('a line with two "=" is refused', function () {
    eq(line('x = 1 = 2').ok, false);
  });

  test('an unclosed bracket is refused', function () {
    eq(line('2(x+1 = 4').ok, false);
  });

  test('an empty side is refused', function () {
    eq(line('= 4').ok, false);
  });

  test('empty input is reported as empty', function () {
    var a = line('   ');
    eq(a.ok, false);
    assert(a.empty === true);
  });

  test('2x = 8 solves to x = 4', function () {
    var a = line('2x = 8');
    eq(a.ok, true);
    eq(a.solution.kind, 'linear');
    eq(a.solution.text, 'x = 4');
  });

  test('x + 3 = 7 solves to x = 4', function () {
    eq(line('x + 3 = 7').solution.text, 'x = 4');
  });

  test('2(x + 3) = 14 solves to x = 4', function () {
    eq(line('2(x + 3) = 14').solution.text, 'x = 4');
  });

  test('x/2 + 1 = 4 solves to x = 6', function () {
    eq(line('x/2 + 1 = 4').solution.text, 'x = 6');
  });

  test('fractional solution is exact: 3x = 1 -> x = 1/3', function () {
    eq(line('3x = 1').solution.text, 'x = 1/3');
  });

  test('quadratic with rational roots is exact: x^2 - 5x + 6 = 0', function () {
    eq(line('x^2 - 5x + 6 = 0').solution.text, 'x = 2 or x = 3');
  });

  test('quadratic with an irrational root gives decimals', function () {
    var a = line('x^2 = 2');
    eq(a.solution.kind, 'quadratic');
    close(a.solution.roots[0], -1.41421356, 1e-6);
    close(a.solution.roots[1], 1.41421356, 1e-6);
  });

  test('quadratic with a negative discriminant has no real root', function () {
    eq(line('x^2 + 1 = 0').solution.text, 'x has no real solution');
  });

  test('an identity is detected', function () {
    var a = line('2x + 2 = 2(x + 1)');
    eq(a.solution.kind, 'identity');
  });

  test('a contradiction has no solution', function () {
    var a = line('x + 1 = x + 2');
    eq(a.solution.kind, 'none');
  });

  test('two variables are reported without a single root', function () {
    var a = line('x + y = 3');
    eq(a.solution.kind, 'multi');
  });

  test('canonical form is lhs - rhs = 0', function () {
    eq(line('2(x + 3) = 14').canonical, '2x - 8 = 0');
    eq(line('x^2 - 5x = -6').canonical, 'x^2 - 5x + 6 = 0');
  });

  // ---------------------------------------------------------- equivalence
  test('equivalent: the same equation scaled', function () {
    assert(V.isEquivalent(line('2x + 6 = 14'), line('4x + 12 = 28')));
  });

  test('equivalent: moving a term across "="', function () {
    assert(V.isEquivalent(line('2x + 6 = 14'), line('2x = 8')));
  });

  test('equivalent: dividing both sides', function () {
    assert(V.isEquivalent(line('2x = 8'), line('x = 4')));
  });

  test('equivalent: expanded vs factored quadratic', function () {
    assert(V.isEquivalent(line('x^2 - 1 = 0'), line('(x-1)(x+1) = 0')));
  });

  test('equivalent: reordered terms', function () {
    assert(V.isEquivalent(line('3x + 2 = 8'), line('2 + 3x = 8')));
  });

  test('equivalent: same single solution in a different degree (x^2 = 0 and x = 0)', function () {
    assert(V.isEquivalent(line('x^2 = 0'), line('x = 0')));
  });

  test('not equivalent: a different solution', function () {
    assert(!V.isEquivalent(line('2x = 8'), line('x = 3')));
  });

  test('not equivalent: sign moved without flipping', function () {
    assert(!V.isEquivalent(line('x + 3 = 7'), line('x = 7 + 3')));
  });

  test('not equivalent: expansion that dropped a term', function () {
    assert(!V.isEquivalent(line('2(x + 3) = 14'), line('2x + 3 = 14')));
  });

  // ---------------------------------------------------------- diagnosis
  test('diagnose: sign flipped root', function () {
    var r = V.checkSteps(['-x = 4', 'x = 4']);
    eq(r.steps[1].status, 'break');
    eq(r.steps[1].diagnosis.code, 'sign');
  });

  test('diagnose: distribution slip', function () {
    var r = V.checkSteps(['2(x + 3) = 14', '2x + 3 = 14']);
    eq(r.steps[1].diagnosis.code, 'distribute');
  });

  test('diagnose: constant arithmetic slip', function () {
    var r = V.checkSteps(['x + 3 = 7', 'x = 7 + 3']);
    eq(r.steps[1].status, 'break');
    eq(r.steps[1].diagnosis.code, 'constant');
  });

  test('diagnose: an equation that became an identity', function () {
    var r = V.checkSteps(['2x + 2 = 2x + 3', '0 = 0']);
    eq(r.steps[1].diagnosis.code, 'identity');
  });

  test('diagnose: an equation that became a contradiction', function () {
    var r = V.checkSteps(['x = 3', '0 = 5']);
    eq(r.steps[1].diagnosis.code, 'contradiction');
  });

  test('diagnose: syntax error line', function () {
    var r = V.checkSteps(['x + 3 = 7', 'x + = 4']);
    eq(r.steps[1].status, 'invalid');
    eq(r.steps[1].diagnosis.code, 'syntax');
  });

  test('diagnose: unknown fallback still reports both solutions', function () {
    var r = V.checkSteps(['x^2 = 4', 'x = 2']);
    eq(r.steps[1].status, 'break');
    eq(r.steps[1].diagnosis.code, 'unknown');
    assert(r.steps[1].diagnosis.hint.indexOf('x = 2') >= 0, r.steps[1].diagnosis.hint);
  });

  // ---------------------------------------------------------- whole sheet
  test('a correct linear sheet is accepted', function () {
    var r = V.checkSteps(['2(x + 3) = 14', '2x + 6 = 14', '2x = 8', 'x = 4']);
    eq(r.summary.total, 4);
    eq(r.summary.breaks, 0);
    eq(r.summary.complete, true);
    eq(r.summary.solution.text, 'x = 4');
    eq(r.steps[0].status, 'first');
    eq(r.steps[1].status, 'same');
    eq(r.steps[2].status, 'same');
    eq(r.steps[3].status, 'same');
  });

  test('the break is located and later lines are still checked against the line above', function () {
    var r = V.checkSteps(['2(x + 3) = 14', '2x + 6 = 14', '2x = 9', 'x = 4.5']);
    eq(r.firstBreak, 2);
    eq(r.summary.lastGoodIndex, 1);
    eq(r.summary.solution.text, 'x = 4');
    eq(r.steps[2].status, 'break');
    eq(r.steps[3].status, 'same');
    eq(r.summary.complete, false);
  });

  test('blank lines are skipped and line numbers stay true', function () {
    var r = V.checkSteps(['2x = 8', '', 'x = 4']);
    eq(r.summary.total, 2);
    eq(r.steps[1].lineNo, 3);
  });

  test('a sheet that starts with a parse error is marked invalid', function () {
    var r = V.checkSteps(['x + = 3']);
    eq(r.steps[0].status, 'invalid');
    eq(r.firstBreak, 0);
  });

  test('steps after an unreadable line are not blamed', function () {
    var r = V.checkSteps(['x + 3 = 7', 'x + = 4', 'x = 4']);
    eq(r.steps[1].status, 'invalid');
    eq(r.steps[2].status, 'unchecked');
    eq(r.firstBreak, 1);
  });

  test('the summary solution comes from the last sound line', function () {
    var r = V.checkSteps(['x/2 + 1 = 4', 'x/2 = 3', 'x = 6']);
    eq(r.summary.solution.text, 'x = 6');
    eq(r.summary.complete, true);
  });

  test('a single line sheet has no breaks', function () {
    var r = V.checkSteps(['x = 4']);
    eq(r.summary.total, 1);
    eq(r.summary.breaks, 0);
    eq(r.summary.complete, true);
  });

  test('empty sheet is incomplete rather than an error', function () {
    var r = V.checkSteps(['', '   ']);
    eq(r.summary.total, 0);
    eq(r.summary.complete, false);
  });

  // ---------------------------------------------------------- independent sample check
  test('sampling agrees with symbolic equivalence on an equivalent pair', function () {
    var a = line('2(x + 3) = 14'), b = line('2x = 8');
    var s = V.sampleAgrees(a.diff, b.diff);
    eq(s.tested, 40);
    eq(s.agreed, 40);
  });

  test('sampling disagrees on a broken pair', function () {
    var a = line('2(x + 3) = 14'), b = line('2x = 9');
    var s = V.sampleAgrees(a.diff, b.diff);
    assert(s.agreed < s.tested, 'a broken pair cannot fully agree');
  });

  globalThis.__veristepResults = { results: results, passed: passed, failed: failed, assertions: assertions };
})();
