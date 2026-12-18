# Veristep — Devpost submission copy (Syntax Hacks 2026)

Live app: https://kim006z.github.io/veristep/
Source: https://github.com/kim006z/veristep
Video (1:50): https://youtu.be/L8GP9dvjTB0

## Title

Veristep — where did your algebra go wrong?

## Elevator line

Paste a hand-solved equation line by line: Veristep marks which lines are still the same
equation, finds the first one that is not, and names the slip that broke it.

## Inspiration

Every student has heard "check your work". Almost nobody checks the work — they check the
answer, see it is wrong, and erase. The answer at the bottom of the page does not say which
line went wrong, and a line that looks perfectly reasonable can quietly be a different
equation.

A worked solution is a chain of equivalent equations: each line has to have exactly the same
solutions as the line above it. When a line breaks that chain, the mistake is in that step —
not later, not in the final answer. I wanted a checker that reads a hand-written solution the
way a patient tutor does: line by line, and it tells you where it breaks and why.

## What it does

**Type the solution the way you wrote it** — one equation per line:

```
2(x + 3) = 14
2x + 6 = 14
2x = 8
x = 4
```

**A verdict on every line.** Each line is read as an exact polynomial, marked *same equation*
or *not the same*, and shown with its canonical form and the solution it implies:

| Line | canonical form | solves to | verdict |
| --- | --- | --- | --- |
| `2(x + 3) = 14` | `2x - 8 = 0` | `x = 4` | start |
| `2x + 6 = 14` | `2x - 8 = 0` | `x = 4` | same equation |
| `2x = 8` | `2x - 8 = 0` | `x = 4` | same equation |
| `x = 4` | `x - 4 = 0` | `x = 4` | same equation |

**When a line breaks, it names the likely slip.** The banner points at the first line that is
not the same equation, and the diagnosis card explains what changed:

- `5 - x = 1` → `-x = -4` → `x = -4` — *a sign looks flipped* (the line above solves to 4, this one to −4)
- `2(x + 3) = 14` → `2x + 3 = 14` — *check the distribution* (the factor outside the bracket multiplies every term inside)
- `x + 3 = 7` → `x = 7 + 3` — *the x-term is right; the constant changed* (−4 → −10)
- `2x + 2 = 2x + 3` → `0 = 0` — *this line became an identity*
- `x = 3` → `0 = 5` — *this line has no solution*

**It speaks the notation students actually write**: `2x`, `3(x+1)`, `(x+1)(x-1)`, unary minus,
`x^2`, `x/2`, decimals, fractions, two variables, and both roots on one line
(`x = -4 or x = 2`). Identities, contradictions and multi-variable equations are told apart.

**Share** — *Copy link* puts the whole solution in the URL, so a teacher or tutor opens exactly
the same sheet; *Copy report* gives a plain-text verdict list to paste into a message.

## Who it is for, and how to try it

It is for students checking their own worked algebra, and for the teachers, tutors and parents
who are asked "is this right?" and want to point at the step, not the answer.

Open https://kim006z.github.io/veristep/ and press **Distribution slip** — that is the demo in
the video. There is nothing to install, no account, no build step, no server: the page is the
whole application.

## How we built it

`src/engine.js` is pure functions with no DOM, no network and no dependencies:

1. **Tokenizer and recursive-descent parser** for hand-written algebra — implicit
   multiplication, unary minus binding after powers, `x^2`, `x/2`, unicode `− × ÷`.
2. **Exact rational polynomials.** Every coefficient is an integer fraction `[num, den]`
   reduced by GCD, so `1/3` is a third and not `0.333…`. Products and powers expand into
   multivariate monomials (`(x+y)^2` → `x^2 + 2xy + y^2`).
3. **Same-equation test.** A line `lhs = rhs` becomes the polynomial `lhs − rhs`. Two lines are
   the same equation when their difference polynomials are non-zero constant multiples of each
   other — the same solution set. A single-variable line that reaches the same roots by another
   route (`x^2 = 0` and `x = 0`) is accepted too.
4. **Roots** — linear (exact fraction, e.g. `x = 1/3`), quadratic (exact when the discriminant
   is a square, otherwise four decimals), identities, contradictions and multi-variable
   equations are distinguished and written out.
5. **A second opinion.** Equivalence is also sampled at 40 random points: equivalent
   differences have a constant ratio `a(x)/b(x)` everywhere. The self-check panel shows the
   sampled result beside the symbolic one, so a disagreement would be visible.
6. **Slip diagnosis.** On the first break the roots and the shapes of the two lines are
   compared: sign flip (`r` → `−r`), distribution (parentheses on one side only),
   constant-arithmetic change (same x-term, different constant), identity, contradiction —
   with the evidence (both canonical forms and the sampled agreement) printed underneath.

`src/app.js` is the interface: the textarea is read on every keystroke, the gutter counts
lines, and the verdict, step list, diagnosis, answer card and self-check panel are all painted
from one `checkSteps()` result. `data/examples.js` ships five worked examples (three clean,
two slips).

## Verification

- `python3 tests/run_tests.py` → **71 tests, 140 assertions, 0 failures**.
- The suite runs the shipping `src/engine.js` inside QuickJS (not a re-implementation) and
  checks rationals, the tokenizer, parsing and precedence, expansion, every solution kind,
  equivalence and non-equivalence, every diagnosis branch, whole-sheet behaviour and the
  independent sampling check against hand-computed results.
- `tests/test_ui.js` runs the shipping `src/app.js` against a tiny DOM stub: boot, clicking
  every example chip, typing a new sheet, a broken line, an unreadable line and the clear
  button — the kind of script error that leaves a panel stale is caught here.
- Two wiring checks confirm the page loads every asset and that every element id the UI reaches
  for exists in `index.html`.
- GitHub Actions CI (`.github/workflows/ci.yml`) runs the same suite on every push and is green.

## Challenges we ran into

- **What "the same equation" means.** Comparing answers is easy; comparing equations is not.
  Multiplying by a constant, moving a term and factoring all change the polynomial while
  keeping the solutions. Normalising `lhs − rhs` by its leading coefficient made the test both
  simple and exact — and then a second root-set comparison was needed for cases like
  `x^2 = 0` ↔ `x = 0`.
- **Implicit multiplication vs unary minus.** `2x + 3` must read as `2x + 3` and not
  `(2x) × (+3)`; the parser originally let a leading `+` or `−` continue a product, which
  turned every `-` into a multiplication. The test suite caught it on the first run.
- **`2(x + 3) = 14` → `2x + 3 = 14`** is a distribution slip, but it also looks like a
  constant-arithmetic slip by shape. Ordering the diagnosis rules (sign → distribution →
  constant) makes the hint match what a tutor would say.
- **"x = -4 or x = 2"** on one line had to be understood as a set of roots to compare with the
  factored quadratic above it.
- **A stale panel.** Switching to the quadratic example threw inside the self-check panel
  because the "or" line has no single difference polynomial; the verdict updated but the panel
  showed the previous sheet. A UI smoke test now runs every example and asserts that the
  verdict and the self-check panel change together.

## What we learned

- Keep the engine pure and exact: once `lhs − rhs` is a rational polynomial, every question
  ("same equation?", "what are the roots?", "what changed?") becomes a small exact operation
  instead of a guess.
- The second, independent check is worth its code. Sampling at 40 points caught nothing in
  production but it is what lets the page show a reader that the verdict is not just one
  clever argument.
- Test the UI wiring too: two of the bugs above lived between the engine and the DOM, where no
  unit test of the engine would look.

## What's next

- Rational steps (`1/x`), radicals and steps that multiply by a factor which can be zero
  (flagged rather than accepted today).
- Logging each step's *operation* ("subtract 6 from both sides") by diffing consecutive lines,
  so the verdict can read like a worked-solution tutor rather than only a verdict.
- A classroom mode: a teacher pastes a set of common slips and the page becomes a quiz.

## Built with

JavaScript (vanilla, no dependencies), HTML, CSS, Python 3 (test runner), QuickJS, GitHub
Actions, GitHub Pages.

## AI disclosure / credits

The engine, UI, tests, examples and write-up were written for Syntax Hacks 2026; no
third-party code, libraries, templates or datasets are used. An AI coding assistant was used
in development, and all of the code was reviewed and tested against hand-computed results.
The demo video uses synthetic narration and real screenshots of the deployed app.
