## The educational problem

"Check your work" is the most common piece of advice in a maths classroom, and the least useful. A student checks the answer, sees it is wrong, erases everything and starts again. The answer at the bottom of the page never says which line went wrong — and the line that broke the work almost always *looks* reasonable.

This is a diagnosis gap, not an effort gap. When a learner solves a linear equation by hand, the algebra is a chain of equivalent equations: every line must have the same solutions as the one above it. Misconceptions in procedural algebra live in the transitions — the factor multiplied into only the first term inside a bracket, the sign that does not change when a term crosses "=", the constant slipped while moving terms. A final answer marked wrong tells a student none of that; a tutor has to read every line by hand. For a class of thirty, that reading never happens one-to-one.

ConstructEd asks for tools that help people "develop deeper understanding" instead of chasing a perfect score. Veristep is aimed at exactly that: make the invisible step visible, to the learner and to the teacher.

## The solution

Veristep is a browser page where a student types a hand-solved equation the way they wrote it — one line per equation:

```
2(x + 3) = 14
2x + 6 = 14
2x = 8
x = 4
```

**Every line gets a verdict.** Veristep reads each line as an exact polynomial, `left − right`, and marks it *the same equation* as the line above or *not the same*. It shows the canonical form of each line and the solution that line implies (`2x - 8 = 0` → `x = 4`), so the student can see that `2x = 8` and `x = 4` are the same equation spelled differently.

**The first break is where the learning is.** On the first line that is not the same equation, a diagnosis card names the likely misconception from the shape of the two lines:

- `5 - x = 1` → `-x = -4` → `x = -4` — *a sign looks flipped* (above solves to 4, this one to −4)
- `2(x + 3) = 14` → `2x + 3 = 14` — *check the distribution*
- `x + 3 = 7` → `x = 7 + 3` — *the x-term is right; the constant changed* (−4 → −10)
- `2x + 2 = 2x + 3` → `0 = 0` — *this line became an identity*
- `x = 3` → `0 = 5` — *this line has no solution*

**It meets the student's notation.** `2x`, `3(x+1)`, `(x+1)(x-1)`, unary minus, `x^2`, `x/2`, decimals, fractions, two variables, and both roots on one line: `x = -4 or x = 2`. Linear and quadratic roots are shown exactly when possible (`x = 1/3` is a third, not `0.333…`).

**Share for the teacher.** *Copy link* puts the whole solution in the URL so a teacher or tutor opens exactly the sheet that was written; *Copy report* gives a plain-text verdict list to paste into a message.

## Thematic track

**Understand and Diagnose** — Veristep classifies the transition where reasoning breaks, the way a misconception classifier should. It also fits **Support and Empower**: the diagnosis is framed as the next thing to look at, not just a score.

## How it was built

`src/engine.js` is pure functions with no DOM, no network and no dependencies.

1. **Tokenizer and recursive-descent parser** for hand-written algebra — implicit multiplication, unary minus binding after powers, `x^2`, `x/2`, unicode `− × ÷`.
2. **Exact rational polynomials** — every coefficient is an integer fraction reduced by GCD, so `1/3` is a third. Products and powers expand into multivariate monomials.
3. **Same-equation test** — two lines are the same equation when their difference polynomials are non-zero constant multiples of each other (same solutions). A single-variable line reaching the same roots another way (`x^2 = 0` and `x = 0`) is accepted.
4. **Roots** — linear (exact fraction), quadratic (exact when the discriminant is a square, otherwise four decimals), identities, contradictions and multi-variable equations are told apart.
5. **A second opinion** — equivalence is also sampled at 40 random points (constant ratio test). The self-check panel shows the symbolic and sampled results side by side.
6. **Diagnosis** — the roots and shapes of the two lines are compared to name the slip: sign flip, distribution, constant-arithmetic change, identity, contradiction — with the evidence printed underneath.

`src/app.js` paints the verdict, step list, diagnosis, answer card and self-check panel from one `checkSteps()` result on every keystroke. `data/examples.js` ships five worked examples (three clean, two slips).

## Evaluation and verification

- **71 tests, 140 assertions, 0 failures** (`python3 tests/run_tests.py`). The suite runs the shipping `engine.js` inside QuickJS — rationals, tokenizer, parsing and precedence, expansion, every solution kind, equivalence and non-equivalence, every diagnosis branch, whole-sheet behaviour and the independent sampling check against hand-computed results.
- **UI smoke tests** (`tests/test_ui.js`) drive the shipping `app.js` against a small DOM stub: boot, click every example chip, type a new sheet, a broken line, an unreadable line, the clear button. This caught a real defect: the self-check panel went stale after switching to the quadratic example because the "or" line has no single difference polynomial. Two wiring checks confirm assets and element ids line up. GitHub Actions CI is green.
- **Error analysis in development:** the parser first read `2x + 3` as `(2x) × (+3)` because a leading `+`/`−` continued an implicit product — the test suite caught it on the first run. Diagnosis ordering (sign → distribution → constant) was set so the hint matches what a tutor would say.
- **Limitations stated on purpose:** division by an expression containing a variable (`1/x`) and fractional/negative exponents are refused with a message rather than guessed; steps that multiply by a factor which can be zero are flagged rather than accepted.

## Depth of evaluation and what is next

The tool is evaluated against hand-computed mathematics, not against a snapshot of its own output. The next evaluation step is with learners: take a class set of handwritten solutions, compare the first break Veristep reports with a teacher's own marking, and record which diagnosis labels students act on. Planned next:

- Logging each step's *operation* ("subtract 6 from both sides") by diffing consecutive lines, so feedback reads like a tutor's worked step.
- Rational steps (`1/x`) and radicals; flagging zero-multiplier steps.
- A classroom mode: a teacher loads a set of common slips and the page becomes a quiz, with the misconception label shown only after the student has tried to find it.

## Links

- Try it: https://kim006z.github.io/veristep/
- Source: https://github.com/kim006z/veristep
- Demo video (1:50): https://youtu.be/L8GP9dvjTB0

## Built with

JavaScript (vanilla, no dependencies), HTML, CSS, Python 3 (test runner), QuickJS, GitHub Actions, GitHub Pages.

## AI disclosure

AI coding assistance was used in development; the code was reviewed and tested against hand-computed results. This project was created for Syntax Hacks 2026 and is submitted here because it fits ConstructEd's educational mission. The demo video uses synthetic narration and real screenshots of the deployed app.
