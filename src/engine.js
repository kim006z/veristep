/* =====================================================================
   Veristep engine — checks a hand-solved algebra line by line.

   No DOM, no network, no dependencies. Everything is exact: coefficients
   are integer fractions, so "2(x + 3) = 14" -> "2x + 6 = 14" is decided
   by algebra, not by a float comparison.

   A step is "equivalent" to the one above it when the difference
   (lhs - rhs) of the two lines is a non-zero constant multiple of each
   other — the same equation written a different way. If the difference
   breaks, the engine says where and offers the most likely cause.
   ===================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Veristep = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // ------------------------------------------------------------ errors
  function EngineError(message) {
    this.name = 'EngineError';
    this.message = message;
  }
  EngineError.prototype = Object.create(Error.prototype);

  // ------------------------------------------------------------ rationals
  // A rational is a two-element array [num, den] of integers, den > 0, gcd = 1.
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var t = a % b; a = b; b = t; }
    return a || 1;
  }
  function rat(n, d) {
    if (d === undefined) d = 1;
    if (d === 0) throw new EngineError('Division by zero');
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d);
    return [n / g, d / g];
  }
  function rAdd(a, b) { return rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]); }
  function rSub(a, b) { return rat(a[0] * b[1] - b[0] * a[1], a[1] * b[1]); }
  function rMul(a, b) { return rat(a[0] * b[0], a[1] * b[1]); }
  function rDiv(a, b) { if (b[0] === 0) throw new EngineError('Division by zero'); return rat(a[0] * b[1], a[1] * b[0]); }
  function rNeg(a) { return [-a[0], a[1]]; }
  function rIsZero(a) { return a[0] === 0; }
  function rEq(a, b) { return a[0] === b[0] && a[1] === b[1]; }
  function rSign(a) { return a[0] < 0 ? -1 : (a[0] > 0 ? 1 : 0); }
  function rIsInt(a) { return a[1] === 1; }
  function rNum(a) { return a[0] / a[1]; }
  function rStr(a) { return a[1] === 1 ? String(a[0]) : a[0] + '/' + a[1]; }
  function rAbs(a) { return [Math.abs(a[0]), a[1]]; }
  function rSqrtInt(n) { // integer square root or -1
    if (n < 0) return -1;
    var r = Math.round(Math.sqrt(n));
    return r * r === n ? r : -1;
  }

  // decimal string -> rational ("0.25" -> 1/4, "12" -> 12, "1.5" -> 3/2)
  function parseDecimal(raw) {
    var parts = String(raw).split('.');
    if (parts.length === 1) return rat(parseInt(parts[0], 10), 1);
    var whole = parts[0] === '' ? '0' : parts[0];
    var frac = parts[1] || '';
    var den = Math.pow(10, frac.length);
    return rat(parseInt(whole + frac, 10), den);
  }

  // ------------------------------------------------------------ polynomials
  // A polynomial is a Map: canonical monomial key -> { m: {x: exp, ...}, c: rat }
  function monoKey(m) {
    var names = Object.keys(m).filter(function (k) { return m[k] !== 0; }).sort();
    if (!names.length) return '';
    return names.map(function (k) { return m[k] === 1 ? k : k + '^' + m[k]; }).join('*');
  }
  function polyZero() { return new Map(); }
  function polyConst(c) {
    var p = new Map();
    if (!rIsZero(c)) p.set('', { m: {}, c: c });
    return p;
  }
  function polyVar(name) {
    var p = new Map();
    p.set(name, { m: (function () { var m = {}; m[name] = 1; return m; })(), c: [1, 1] });
    return p;
  }
  function polyAdd(a, b) { return polyCombine(a, b, 1); }
  function polySub(a, b) { return polyCombine(a, b, -1); }
  function polyCombine(a, b, sign) {
    var out = new Map();
    a.forEach(function (v, k) { out.set(k, { m: v.m, c: v.c }); });
    b.forEach(function (v, k) {
      var add = sign > 0 ? v.c : rNeg(v.c);
      if (out.has(k)) {
        var t = out.get(k);
        var c = rAdd(t.c, add);
        if (rIsZero(c)) out.delete(k); else out.set(k, { m: t.m, c: c });
      } else if (!rIsZero(add)) {
        out.set(k, { m: v.m, c: add });
      }
    });
    return out;
  }
  function polyNeg(a) {
    var out = new Map();
    a.forEach(function (v, k) { out.set(k, { m: v.m, c: rNeg(v.c) }); });
    return out;
  }
  function polyMul(a, b) {
    var out = new Map();
    a.forEach(function (va, ka) {
      b.forEach(function (vb, kb) {
        var m = {};
        Object.keys(va.m).forEach(function (v) { m[v] = va.m[v]; });
        Object.keys(vb.m).forEach(function (v) { m[v] = (m[v] || 0) + vb.m[v]; });
        var key = monoKey(m);
        var c = rMul(va.c, vb.c);
        if (out.has(key)) {
          var t = out.get(key);
          var cc = rAdd(t.c, c);
          if (rIsZero(cc)) out.delete(key); else out.set(key, { m: t.m, c: cc });
        } else if (!rIsZero(c)) {
          out.set(key, { m: m, c: c });
        }
      });
    });
    return out;
  }
  function polyPow(a, n) {
    if (n < 0) throw new EngineError('Exponent must be a whole number (no negative powers)');
    var r = polyConst([1, 1]);
    var base = a, e = n;
    while (e > 0) {
      if (e & 1) r = polyMul(r, base);
      e = Math.floor(e / 2);
      if (e) base = polyMul(base, base);
    }
    return r;
  }
  function polyIsZero(a) { return a.size === 0; }
  function polyVars(a) {
    var set = {};
    a.forEach(function (v) { Object.keys(v.m).forEach(function (n) { set[n] = 1; }); });
    return Object.keys(set).sort();
  }
  function polyDegree(a, v) {
    var d = 0;
    a.forEach(function (val) { var e = val.m[v] || 0; if (e > d) d = e; });
    return d;
  }
  function polyCoeff(a, v, exp) { // coefficient of v^exp (other vars absent) -> rat
    var key = exp === 0 ? '' : (exp === 1 ? v : v + '^' + exp);
    return a.has(key) ? a.get(key).c : [0, 1];
  }
  function polyEqual(a, b) {
    if (a.size !== b.size) return false;
    var ok = true;
    a.forEach(function (v, k) {
      if (!b.has(k) || !rEq(v.c, b.get(k).c)) ok = false;
    });
    return ok;
  }
  // Normalise by the leading (highest-degree) non-zero coefficient -> shape of the equation.
  function leadKey(a) {
    var keys = Array.from(a.keys()).sort(function (x, y) {
      var dx = degreeOfKey(x), dy = degreeOfKey(y);
      if (dy !== dx) return dy - dx;
      return x < y ? -1 : x > y ? 1 : 0;
    });
    return keys.length ? keys[0] : null;
  }
  function polyNormalize(a) {
    var first = leadKey(a);
    if (first === null) return null;
    var keys = Array.from(a.keys()).sort(function (x, y) {
      var dx = degreeOfKey(x), dy = degreeOfKey(y);
      if (dy !== dx) return dy - dx;
      return x < y ? -1 : x > y ? 1 : 0;
    });
    var lead = a.get(first).c;
    var out = new Map();
    keys.forEach(function (k) {
      var v = a.get(k);
      out.set(k, { m: v.m, c: rDiv(v.c, lead) });
    });
    return out;
  }
  function seesawMul(a, b) {
    // a = s*b for some non-zero rational s ?
    var keys = Array.from(a.keys()).sort();
    var kb = Array.from(b.keys()).sort();
    if (keys.length !== kb.length) return false;
    if (!keys.length) return true;
    if (keys.join('|') !== kb.join('|')) return false;
    var first = rDiv(a.get(keys[0]).c, b.get(kb[0]).c);
    if (rIsZero(first)) return false;
    for (var i = 0; i < keys.length; i++) {
      var q = rDiv(a.get(keys[i]).c, b.get(kb[i]).c);
      if (!rEq(q, first)) return false;
    }
    return true;
  }

  // ------------------------------------------------------------ tokenizer
  var OPS = { '+': '+', '-': '-', '*': '*', '/': '/', '^': '^', '(': '(', ')': ')', '=': '=' };
  var UNICODE = { '\u2212': '-', '\u2013': '-', '\u2014': '-', '\u00d7': '*', '\u00b7': '*', '\u00f7': '/', '\uff0b': '+', '\uff0d': '-', '\uff08': '(', '\uff09': ')', '\uff1d': '=' };

  function tokenize(src) {
    var s = String(src);
    var out = [];
    var i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (ch in UNICODE) ch = UNICODE[ch];
      if (ch === ' ' || ch === '\t' || ch === '\u00a0') { i++; continue; }
      if (ch >= '0' && ch <= '9') {
        var j = i;
        while (j < s.length && s[j] >= '0' && s[j] <= '9') j++;
        if (s[j] === '.' && s[j + 1] >= '0' && s[j + 1] <= '9') {
          j++;
          while (j < s.length && s[j] >= '0' && s[j] <= '9') j++;
        }
        out.push({ type: 'num', raw: s.slice(i, j) });
        i = j; continue;
      }
      if (ch === '.') {
        // .5
        var k = i + 1;
        if (s[k] >= '0' && s[k] <= '9') {
          var m = k;
          while (m < s.length && s[m] >= '0' && s[m] <= '9') m++;
          out.push({ type: 'num', raw: '0' + s.slice(i, m) });
          i = m; continue;
        }
        throw new EngineError('Unexpected "." at position ' + (i + 1));
      }
      if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
        // one variable per letter: "xy" means x*y
        out.push({ type: 'ident', name: ch });
        i++; continue;
      }
      if (ch in OPS) { out.push({ type: 'op', op: ch }); i++; continue; }
      throw new EngineError('Unexpected character "' + s[i] + '" at position ' + (i + 1));
    }
    return out;
  }

  // ------------------------------------------------------------ parser
  // expr := term (('+'|'-') term)*
  // term := unary (('*'|'/') unary | unary)*        (juxtaposition = multiply)
  // unary := ('-'|'+') unary | power
  // power := primary ('^' unary)?
  // primary := num | ident | '(' expr ')'
  function Parser(tokens) { this.t = tokens; this.i = 0; }
  Parser.prototype.peek = function () { return this.t[this.i]; };
  Parser.prototype.eat = function (type, op) {
    var tok = this.t[this.i];
    if (!tok) return null;
    if (tok.type !== type) return null;
    if (op !== undefined && tok.op !== op) return null;
    this.i++;
    return tok;
  };
  Parser.prototype.parseExpr = function () {
    var node = this.parseTerm();
    for (;;) {
      var tok = this.peek();
      if (tok && tok.type === 'op' && (tok.op === '+' || tok.op === '-')) {
        this.i++;
        var rhs = this.parseTerm();
        node = { type: 'bin', op: tok.op, left: node, right: rhs };
      } else break;
    }
    return node;
  };
  Parser.prototype.startsUnary = function () {
    // only a value can follow a value as an implicit product: 2x, 3(x+1), (x+1)(x-1)
    var tok = this.peek();
    if (!tok) return false;
    if (tok.type === 'num' || tok.type === 'ident') return true;
    if (tok.type === 'op' && tok.op === '(') return true;
    return false;
  };
  Parser.prototype.parseTerm = function () {
    var node = this.parseUnary();
    for (;;) {
      var tok = this.peek();
      if (tok && tok.type === 'op' && (tok.op === '*' || tok.op === '/')) {
        this.i++;
        var rhs = this.parseUnary();
        node = { type: 'bin', op: tok.op, left: node, right: rhs };
      } else if (this.startsUnary()) {
        // implicit multiplication: 2x, 3(x+1), (x+1)(x-1), x y
        var rhs2 = this.parseUnary();
        node = { type: 'bin', op: '*', left: node, right: rhs2, implicit: true };
      } else break;
    }
    return node;
  };
  Parser.prototype.parseUnary = function () {
    var tok = this.peek();
    if (tok && tok.type === 'op' && (tok.op === '-' || tok.op === '+')) {
      this.i++;
      var arg = this.parseUnary();
      return tok.op === '-' ? { type: 'neg', arg: arg } : arg;
    }
    return this.parsePower();
  };
  Parser.prototype.parsePower = function () {
    var base = this.parsePrimary();
    var tok = this.peek();
    if (tok && tok.type === 'op' && tok.op === '^') {
      this.i++;
      var exp = this.parseUnary();
      return { type: 'bin', op: '^', left: base, right: exp };
    }
    return base;
  };
  Parser.prototype.parsePrimary = function () {
    var tok = this.peek();
    if (!tok) throw new EngineError('The line ends too early — an operand is missing');
    if (tok.type === 'num') { this.i++; return { type: 'num', value: parseDecimal(tok.raw) }; }
    if (tok.type === 'ident') { this.i++; return { type: 'var', name: tok.name }; }
    if (tok.type === 'op' && tok.op === '(') {
      this.i++;
      var inner = this.parseExpr();
      var close = this.peek();
      if (!close || close.type !== 'op' || close.op !== ')') throw new EngineError('A "(" is never closed');
      this.i++;
      return inner;
    }
    if (tok.type === 'op' && tok.op === ')') throw new EngineError('A ")" has no matching "("');
    throw new EngineError('Unexpected "' + (tok.op || tok.raw || tok.name) + '"');
  };

  function parseExpression(text) {
    var tokens = tokenize(text);
    if (!tokens.length) throw new EngineError('Empty expression');
    var p = new Parser(tokens);
    var node = p.parseExpr();
    if (p.i < tokens.length) {
      var tok = tokens[p.i];
      throw new EngineError('Unexpected "' + (tok.op || tok.raw || tok.name) + '"');
    }
    return node;
  }

  // AST -> polynomial
  function toPoly(node) {
    if (node.type === 'num') return polyConst(node.value);
    if (node.type === 'var') return polyVar(node.name);
    if (node.type === 'neg') return polyNeg(toPoly(node.arg));
    if (node.type === 'bin') {
      if (node.op === '+') return polyAdd(toPoly(node.left), toPoly(node.right));
      if (node.op === '-') return polySub(toPoly(node.left), toPoly(node.right));
      if (node.op === '*') return polyMul(toPoly(node.left), toPoly(node.right));
      if (node.op === '/') {
        var num = toPoly(node.left), den = toPoly(node.right);
        if (polyVars(den).length || den.size !== 1) {
          throw new EngineError('Only division by a number is supported (e.g. x/2). Division by an expression with x is outside this checker.');
        }
        var c = den.values().next().value.c;
        var out = new Map();
        num.forEach(function (v, k) { out.set(k, { m: v.m, c: rDiv(v.c, c) }); });
        return out;
      }
      if (node.op === '^') {
        var ex = toPoly(node.right);
        if (polyVars(ex).length || ex.size !== 1 || !rIsInt(ex.values().next().value.c)) {
          throw new EngineError('The exponent must be a whole number (e.g. x^2)');
        }
        var e = ex.values().next().value.c[0];
        if (e < 0) throw new EngineError('Negative exponents are outside this checker');
        if (e > 12) throw new EngineError('Exponent too large (max 12)');
        return polyPow(toPoly(node.left), e);
      }
    }
    throw new EngineError('Could not read this expression');
  }

  // ------------------------------------------------------------ printing
  function polyStr(p) {
    if (!p.size) return '0';
    var keys = Array.from(p.keys()).sort(function (a, b) {
      // by degree desc, then key
      var da = degreeOfKey(a), db = degreeOfKey(b);
      if (db !== da) return db - da;
      return a < b ? -1 : a > b ? 1 : 0;
    });
    var out = '';
    keys.forEach(function (k, idx) {
      var v = p.get(k);
      var neg = rSign(v.c) < 0;
      var c = rAbs(v.c);
      var signStr = idx === 0 ? (neg ? '-' : '') : (neg ? ' - ' : ' + ');
      var coeffStr;
      if (k === '') coeffStr = rStr(c);
      else if (rEq(c, [1, 1])) coeffStr = '';
      else if (rIsInt(c)) coeffStr = rStr(c);
      else coeffStr = rStr(c) + '*';
      out += signStr + coeffStr + k;
    });
    return out;
  }
  function degreeOfKey(k) {
    if (!k) return 0;
    return k.split('*').reduce(function (s, part) {
      var i = part.indexOf('^');
      return s + (i < 0 ? 1 : parseInt(part.slice(i + 1), 10));
    }, 0);
  }

  // ------------------------------------------------------------ solutions
  // Returns { kind, text, roots, exact }
  // kind: 'identity' | 'none' | 'linear' | 'quadratic' | 'poly' | 'multi'
  function solveDiff(diff) {
    var vars = polyVars(diff);
    if (polyIsZero(diff)) return { kind: 'identity', text: 'identity (true for every number)', roots: [] };
    if (vars.length === 0) return { kind: 'none', text: 'no solution', roots: [] };
    if (vars.length > 1) {
      return { kind: 'multi', text: vars.length + ' variables (' + vars.join(', ') + ')', roots: [] };
    }
    var v = vars[0];
    var deg = polyDegree(diff, v);
    if (deg === 1) {
      var a = polyCoeff(diff, v, 1);
      var b = polyCoeff(diff, v, 0);
      var root = rDiv(rNeg(b), a);
      return { kind: 'linear', text: v + ' = ' + rStr(root), roots: [rNum(root)], exactRoot: root };
    }
    if (deg === 2) {
      var A = polyCoeff(diff, v, 2), B = polyCoeff(diff, v, 1), C = polyCoeff(diff, v, 0);
      // clear denominators: quadratic formula on rationals
      var disc = rSub(rMul(B, B), rMul([4, 1], rMul(A, C)));
      if (rSign(disc) < 0) return { kind: 'quadratic', text: v + ' has no real solution', roots: [] };
      var sqrtN = rSqrtInt(disc[0]), sqrtD = rSqrtInt(disc[1]);
      var exact = sqrtN >= 0 && sqrtD >= 0;
      var r1, r2;
      if (exact) {
        var sq = rat(sqrtN, sqrtD);
        r1 = rDiv(rSub(rNeg(B), sq), rMul([2, 1], A));
        r2 = rDiv(rAdd(rNeg(B), sq), rMul([2, 1], A));
        var pair = [[rNum(r1), rStr(r1)], [rNum(r2), rStr(r2)]].sort(function (x, y) { return x[0] - y[0]; });
        var uniq = Math.abs(pair[0][0] - pair[1][0]) < 1e-12;
        var text = uniq ? v + ' = ' + pair[0][1] : v + ' = ' + pair[0][1] + ' or ' + v + ' = ' + pair[1][1];
        return { kind: 'quadratic', text: text, roots: uniq ? [pair[0][0]] : [pair[0][0], pair[1][0]], exact: true };
      }
      var D = rNum(disc);
      var sqd = Math.sqrt(D);
      var aN = rNum(A), bN = rNum(B);
      r1 = (-bN - sqd) / (2 * aN);
      r2 = (-bN + sqd) / (2 * aN);
      var lo = Math.min(r1, r2), hi = Math.max(r1, r2);
      return {
        kind: 'quadratic',
        text: v + ' ≈ ' + lo.toFixed(4).replace(/\.?0+$/, '') + ' or ' + v + ' ≈ ' + hi.toFixed(4).replace(/\.?0+$/, ''),
        roots: [lo, hi]
      };
    }
    return { kind: 'poly', text: 'degree ' + deg + ' in ' + v, roots: [] };
  }

  function rootsEqual(a, b) {
    if (!a || !b) return false;
    if (a.kind !== b.kind) return false;
    if (a.kind === 'linear' || a.kind === 'quadratic') {
      if (a.roots.length !== b.roots.length) return false;
      for (var i = 0; i < a.roots.length; i++) {
        if (Math.abs(a.roots[i] - b.roots[i]) > 1e-9 * (1 + Math.abs(a.roots[i]))) return false;
      }
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ one line
  // Returns { ok, text, diff, vars, solution, canonical, lhsText, rhsText }
  function analyzeLine(text) {
    var raw = String(text || '').trim();
    if (!raw) return { ok: false, empty: true, error: 'Empty line' };
    // "x = 2 or x = 3" — a set of alternative solutions for one variable
    var orParts = raw.split(/\s+or\s+/i);
    if (orParts.length > 1) {
      var parts = [];
      var roots = [];
      var varsSet = {};
      for (var pi = 0; pi < orParts.length; pi++) {
        var partRes = analyzeLine(orParts[pi].trim());
        if (!partRes.ok) return { ok: false, error: partRes.error || ('Could not read "' + orParts[pi] + '"') };
        if (partRes.isOr) return { ok: false, error: 'Nested "or" is not supported' };
        if (!partRes.solution.roots.length && partRes.solution.kind !== 'identity' && partRes.solution.kind !== 'none') {
          return { ok: false, error: 'Each part of an "or" line must solve to a number (e.g. x = 2)' };
        }
        parts.push(partRes);
        roots = roots.concat(partRes.solution.roots);
        partRes.vars.forEach(function (v) { varsSet[v] = 1; });
      }
      roots.sort(function (x, y) { return x - y; });
      var vlist = Object.keys(varsSet).sort();
      var txt = parts.map(function (p) { return p.solution.text; }).join(' or ');
      return {
        ok: true, isOr: true, orParts: parts, text: raw, vars: vlist,
        solution: { kind: 'or', text: txt, roots: roots },
        canonical: parts.map(function (p) { return p.canonical; }).join('   |   ')
      };
    }
    var eqCount = 0;
    for (var i = 0; i < raw.length; i++) {
      var c = raw[i];
      if (c === '=' || c === '\uff1d') eqCount++;
    }
    if (eqCount === 0) return { ok: false, error: 'No "=" on this line — every step must be an equation' };
    if (eqCount > 1) return { ok: false, error: 'More than one "=" on this line' };
    var parts = raw.split(/[=\uff1d]/);
    var lhsText = parts[0].trim(), rhsText = parts[1].trim();
    if (!lhsText || !rhsText) return { ok: false, error: 'One side of "=" is empty' };
    try {
      var lhs = toPoly(parseExpression(lhsText));
      var rhs = toPoly(parseExpression(rhsText));
      var diff = polySub(lhs, rhs);
      var vars = polyVars(diff);
      var sol = solveDiff(diff);
      return {
        ok: true,
        text: raw,
        lhsText: lhsText,
        rhsText: rhsText,
        diff: diff,
        vars: vars,
        solution: sol,
        canonical: polyStr(diff) + ' = 0'
      };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  }

  function sameRootSet(a, b) {
    if (!a || !b || !a.length || !b.length || a.length !== b.length) return false;
    var sa = a.slice().sort(function (x, y) { return x - y; });
    var sb = b.slice().sort(function (x, y) { return x - y; });
    for (var i = 0; i < sa.length; i++) {
      if (Math.abs(sa[i] - sb[i]) > 1e-9 * (1 + Math.abs(sa[i]))) return false;
    }
    return true;
  }

  // ------------------------------------------------------------ equivalence
  function isEquivalent(prev, cur) {
    if (!prev.ok || !cur.ok) return false;
    if (prev.isOr || cur.isOr) {
      if (prev.vars.length === 1 && cur.vars.length === 1 && prev.vars[0] === cur.vars[0]) {
        return sameRootSet(prev.solution.roots, cur.solution.roots);
      }
      return false;
    }
    if (seesawMul(prev.diff, cur.diff)) return true;       // zero polynomials match too
    if (polyIsZero(prev.diff) || polyIsZero(cur.diff)) return false;
    // same single-variable equation whose solution sets agree (e.g. 2x = 8 and x = 4)
    if (prev.vars.length === 1 && cur.vars.length === 1 && prev.vars[0] === cur.vars[0]) {
      if (rootsEqual(prev.solution, cur.solution)) return true;
      if (sameRootSet(prev.solution.roots, cur.solution.roots)) return true;
    }
    return false;
  }

  // ------------------------------------------------------------ diagnosis
  // Looks for the usual slips between two non-equivalent lines.
  function diagnose(prev, cur) {
    var out = { code: 'unknown', title: 'This line is not the same equation as the one above', hint: '' };
    if (!cur.ok) {
      out.code = 'syntax';
      out.title = 'Could not read this line';
      out.hint = cur.error || '';
      return out;
    }
    if (cur.isOr || prev.isOr) {
      out.code = 'unknown';
      out.title = 'The roots do not match';
      out.hint = 'The line above: ' + prev.solution.text + ' — this line: ' + cur.solution.text + '.';
      return out;
    }
    // 1. single-variable linear: compare the roots
    if (prev.vars.length === 1 && cur.vars.length === 1 && prev.vars[0] === cur.vars[0] &&
        prev.solution.kind === 'linear' && cur.solution.kind === 'linear') {
      var v = prev.vars[0];
      var r1 = prev.solution.roots[0], r2 = cur.solution.roots[0];
      if (Math.abs(r1 + r2) < 1e-9 && Math.abs(r1 - r2) > 1e-9) {
        out.code = 'sign';
        out.title = 'A sign looks flipped';
        out.hint = 'The line above solves to ' + v + ' = ' + rStr(prev.solution.exactRoot) +
          ', this one to ' + v + ' = ' + rStr(cur.solution.exactRoot) +
          ' — the sign flipped. Check any step that divides by a negative number or moves a term across "=".';
        return out;
      }
      out.hint = 'The line above solves to ' + v + ' = ' + rStr(prev.solution.exactRoot) +
        ', this one to ' + v + ' = ' + rStr(cur.solution.exactRoot) + '.';
    }
    // 2. parentheses on either line: distribution is the usual suspect
    if (/\(/.test(prev.text) && !/\(/.test(cur.text)) {
      out.code = 'distribute';
      out.title = 'Check the distribution';
      out.hint = 'The line above has parentheses. Multiply the factor outside by every term inside: a(b + c) = ab + ac.';
      return out;
    }
    if (/\(/.test(cur.text) && !/\(/.test(prev.text)) {
      out.code = 'distribute';
      out.title = 'Check the parentheses';
      out.hint = 'This line has parentheses. A factor outside the bracket multiplies every term inside: a(b + c) = ab + ac.';
      return out;
    }
    // 3. same variable part, different constant: arithmetic slip
    if (prev.vars.length === 1 && cur.vars.length === 1 && prev.vars[0] === cur.vars[0]) {
      var pn = polyNormalize(prev.diff), cn = polyNormalize(cur.diff);
      if (pn && cn && pn.size === cn.size) {
        var sameNonConst = true, constPrev = null, constCur = null;
        pn.forEach(function (val, k) {
          if (k === '') { constPrev = val.c; return; }
          if (!cn.has(k) || !rEq(cn.get(k).c, val.c)) sameNonConst = false;
        });
        if (sameNonConst && constPrev !== null && cn.has('')) {
          constCur = cn.get('').c;
          if (!rEq(constPrev, constCur)) {
            out.code = 'constant';
            out.title = 'The x-term is right; the constant changed';
            out.hint = 'After normalising, the line above ends with ' + rStr(constPrev) +
              ' and this one with ' + rStr(constCur) + '. Re-check the arithmetic on the numbers.';
            return out;
          }
        }
      }
    }
    // 4. an equation became an identity or a contradiction
    if (cur.solution.kind === 'identity' && prev.solution.kind !== 'identity') {
      out.code = 'identity';
      out.title = 'This line became an identity (0 = 0)';
      out.hint = 'An equation loses its x-term when both sides end up equal. Check whether a term was dropped on the way.';
      return out;
    }
    if (cur.solution.kind === 'none' && prev.solution.kind !== 'none') {
      out.code = 'contradiction';
      out.title = 'This line has no solution';
      out.hint = 'The line above still has a solution, so a term was probably lost or moved without changing sign.';
      return out;
    }
    out.code = 'unknown';
    out.title = 'This line is not the same equation as the one above';
    if (prev.solution && prev.solution.text && cur.solution && cur.solution.text) {
      out.hint = 'The line above solves to ' + prev.solution.text + ', this one to ' + cur.solution.text + '.';
    }
    return out;
  }

  // ------------------------------------------------------------ whole sheet
  // lines: array of strings. Returns { steps, firstBreak, summary }
  function checkSteps(lines) {
    var steps = [];
    var prev = null;
    var firstBreak = -1;
    for (var i = 0; i < lines.length; i++) {
      var raw = String(lines[i] || '').trim();
      if (!raw) continue;
      var a = analyzeLine(raw);
      var step = { index: steps.length, lineNo: i + 1, text: raw, analysis: a, status: 'first', equivalent: null, diagnosis: null };
      if (!a.ok) {
        step.status = 'invalid';
        step.equivalent = false;
        if (firstBreak < 0) firstBreak = step.index;
        if (prev) step.diagnosis = diagnose(prev.analysis, a);
        else step.diagnosis = { code: 'syntax', title: 'Could not read this line', hint: a.error };
      } else if (!prev) {
        step.status = 'first';
      } else if (!prev.analysis.ok) {
        step.status = 'unchecked';
      } else {
        step.equivalent = isEquivalent(prev.analysis, a);
        if (step.equivalent) {
          step.status = 'same';
        } else {
          step.status = 'break';
          step.diagnosis = diagnose(prev.analysis, a);
          if (firstBreak < 0) firstBreak = step.index;
        }
      }
      steps.push(step);
      prev = step;
    }
    var firstInvalid = -1;
    for (var j = 0; j < steps.length; j++) {
      if (steps[j].status === 'break' || steps[j].status === 'invalid') { firstInvalid = j; break; }
    }
    // summary from the last sound line: the line just before the first break
    var lastGood = null;
    for (var k = 0; k < steps.length; k++) {
      if (firstInvalid >= 0 && k >= firstInvalid) break;
      if (steps[k].status === 'first' || steps[k].status === 'same') lastGood = steps[k];
    }
    var summary = {
      total: steps.length,
      valid: steps.filter(function (s) { return s.analysis.ok; }).length,
      same: steps.filter(function (s) { return s.status === 'same' || s.status === 'first'; }).length,
      breaks: steps.filter(function (s) { return s.status === 'break' || s.status === 'invalid'; }).length,
      firstBreak: firstInvalid,
      lastGoodIndex: lastGood ? lastGood.index : -1,
      solution: lastGood ? lastGood.analysis.solution : null,
      complete: firstInvalid < 0 && steps.length > 0
    };
    return { steps: steps, firstBreak: firstInvalid, summary: summary };
  }

  function sampleAgrees(d1, d2) {
    var vars = polyVars(d1).concat(polyVars(d2)).filter(function (v, i, arr) { return arr.indexOf(v) === i; });
    if (!vars.length) return null;
    function evalAt(p, point) {
      var sum = 0;
      p.forEach(function (val) {
        var term = rNum(val.c);
        Object.keys(val.m).forEach(function (v) { term *= Math.pow(point[v], val.m[v]); });
        sum += term;
      });
      return sum;
    }
    var seed = 12345;
    function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    var pts = [];
    for (var k = 0; k < 40; k++) {
      var pt = {};
      vars.forEach(function (v) { pt[v] = Math.round((rnd() * 8 - 4) * 100) / 100; });
      pts.push([evalAt(d1, pt), evalAt(d2, pt)]);
    }
    // equivalent differences have a constant ratio a(x)/b(x) at every point
    var ratios = [];
    pts.forEach(function (ab) {
      if (Math.abs(ab[0]) > 1e-12 && Math.abs(ab[1]) > 1e-12) ratios.push(ab[0] / ab[1]);
    });
    var agreed = 0;
    if (!ratios.length) {
      var allZeroA = pts.every(function (ab) { return Math.abs(ab[0]) < 1e-12; });
      var allZeroB = pts.every(function (ab) { return Math.abs(ab[1]) < 1e-12; });
      agreed = allZeroA && allZeroB ? pts.length : 0;
      return { tested: pts.length, agreed: agreed };
    }
    var r0 = ratios[0];
    pts.forEach(function (ab) {
      var a = ab[0], b = ab[1];
      if (Math.abs(a) < 1e-12 && Math.abs(b) < 1e-12) { agreed++; return; }
      if (Math.abs(b) < 1e-12) return;
      var ratio = a / b;
      if (Math.abs(ratio - r0) <= 1e-6 * (1 + Math.abs(r0))) agreed++;
    });
    return { tested: pts.length, agreed: agreed };
  }

  return {
    // rationals
    gcd: gcd, rat: rat, rAdd: rAdd, rSub: rSub, rMul: rMul, rDiv: rDiv, rStr: rStr, parseDecimal: parseDecimal,
    // polynomials
    polyZero: polyZero, polyConst: polyConst, polyVar: polyVar, polyAdd: polyAdd, polySub: polySub,
    polyMul: polyMul, polyPow: polyPow, polyIsZero: polyIsZero, polyVars: polyVars, polyDegree: polyDegree,
    polyCoeff: polyCoeff, polyNormalize: polyNormalize, polyEqual: polyEqual, polyStr: polyStr,
    seesawMul: seesawMul,
    // input
    tokenize: tokenize, parseExpression: parseExpression, toPoly: toPoly,
    // analysis
    analyzeLine: analyzeLine, solveDiff: solveDiff, isEquivalent: isEquivalent, diagnose: diagnose,
    checkSteps: checkSteps, sampleAgrees: sampleAgrees,
    EngineError: EngineError
  };
});
