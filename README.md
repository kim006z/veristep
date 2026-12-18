# Veristep

**Where did your algebra go wrong? Paste a hand-solved equation line by line and see the first line that is no longer the same equation — and the usual slip that caused it.**

- Live: https://kim006z.github.io/veristep/
- Demo (video): https://youtu.be/L8GP9dvjTB0
- Tests: `python3 tests/run_tests.py` — 64 tests, 114 assertions, 0 failures
- Everything runs in the page. No server, no account, no build step, no dependencies.

## The problem

Every student has heard "check your work". Nobody checks the work — they check the
answer, see it is wrong, and erase. The answer at the bottom does not say *which line*
went wrong, and a line that looks fine can still be a different equation.

A worked solution is a chain of equivalent equations. Each line has to have exactly the
same solutions as the line above it. When a line breaks that chain, the mistake is in
that step — not later, not in the final answer.

## What it does

**Type** — one equation per line, the way you wrote it by hand:

```
2(x + 3) = 14
2x + 6 = 14
2x = 8
x = 4
```

**Verdict per line** — each line is marked *same equation*, *not the same*, or *unreadable*,
with its canonical form and the solution it implies:

| Line | canonical | solves to | verdict |
| --- | --- | --- | --- |
| `2(x + 3) = 14` | `2x - 8 = 0` | `x = 4` | start |
| `2x + 6 = 14` | `2x - 8 = 0` | `x = 4` | ✓ same equation |
| `2x = 8` | `2x - 8 = 0` | `x = 4` | ✓ same equation |
| `x = 4` | `x - 4 = 0` | `x = 4` | ✓ same equation |

**Break diagnosis** — the first line that is not the same equation is where the work stops
being sound. Veristep says why it thinks so. On the sample slips:

- `5 - x = 1` → `-x = -4` → `x = -4` — *a sign looks flipped* (`x = 4` → `x = -4`)
- `2(x + 3) = 14` → `2x + 3 = 14` — *check the distribution* (the factor outside multiplies every term inside)
- `x + 3 = 7` → `x = 7 + 3` — *the x-term is right; the constant changed* (`-4` → `-10`)
- `2x + 2 = 2x + 3` → `0 = 0` — *this line became an identity*

**Handles** — implicit multiplication (`2x`, `3(x+1)`, `(x+1)(x-1)`), unary minus, powers,
division by a number (`x/2`), decimals, multiple variables, fractions, and both roots on
one line (`x = -4 or x = 2`). An equation may become an identity or a contradiction and
each is reported in words.

**Share** — *Copy link* puts the whole solution in the URL; *Copy report* gives a plain-text
verdict list for a teacher or a tutor.

## How it decides

`src/engine.js` is pure functions with no DOM, no network and no dependencies.

1. **Tokenizer and parser** — a recursive-descent parser over the exact notation students
   write: `2x`, `(x+1)(x-1)`, `-x^2`, `x/2`, unicode `− × ÷`.
2. **Exact polynomial arithmetic** — every coefficient is an integer fraction `[num, den]`,
   so `1/3` is a third and not `0.333…`. A line `lhs = rhs` becomes the polynomial `lhs − rhs`
   in `x, y, …` (multivariate monomials included).
3. **Sameness of two equations** — two lines are the same equation when their difference
   polynomials are non-zero constant multiples of each other: same solution set. A single
   variable line that yields the same roots by another route (e.g. `x^2 = 0` and `x = 0`) is
   also accepted.
4. **Roots** — linear (`x = 1/3` exact), quadratic (exact when the discriminant is a square,
   otherwise four decimals), identities, contradictions and multi-variable equations are
   told apart.
5. **Second opinion** — the same comparison is sampled at 40 random points: equivalent
   differences have a constant ratio `a(x)/b(x)` everywhere. The panel shows the sampled
   result beside the symbolic one, so a disagreement would be visible.
6. **Slip diagnosis** — when a line breaks, the roots and the shapes of the two lines are
   compared: sign flip (`r` → `−r`), distribution (parentheses in one line, not the other),
   constant-arithmetic change (same x-term, different constant), identity, contradiction.

## Tests

```
python3 tests/run_tests.py          # 64 tests, 114 assertions
python3 tests/run_tests.py --json   # machine-readable
```

The suite runs the shipping `src/engine.js` inside QuickJS (no re-implementation) and adds
two wiring checks: the page loads every asset, and every element id the UI reaches for
exists in `index.html`. It covers rationals, the tokenizer, parsing and precedence,
expansion, polynomial arithmetic, every solution kind, equivalence and non-equivalence,
all diagnosis branches, whole-sheet behaviour and the independent sampling check.

## Limitations (on purpose)

- Division by an expression that contains a variable (`1/x`) is refused with a message
  rather than guessed at; so are fractional and negative exponents.
- Equivalence is decided for polynomial steps. Steps that multiply by a factor which can be
  zero (and so could add or lose a root) are flagged as a different equation rather than
  silently accepted.
- The checker points at the first break. Steps after the break are still compared with the
  line directly above them, so a second, independent slip is visible too.

## Files

```
index.html            the page
src/engine.js         parser, exact polynomials, equivalence, roots, diagnosis
src/app.js            UI wiring (textarea → verdicts, examples, share)
src/style.css         styling
data/examples.js      five worked examples (three clean, two slips)
tests/run_tests.py    QuickJS runner + wiring checks
tests/test_engine.js  64 tests
docs/submission.md    Devpost write-up
tools/                screenshot and demo-video scripts
```

## AI use

Built for Syntax Hacks 2026. The engine, UI, tests and write-up were written for this
hackathon; no third-party code, libraries, templates or datasets are used. An AI coding
assistant was used in development, and all of the code was reviewed and tested against
hand-computed results (`tests/test_engine.js`).
