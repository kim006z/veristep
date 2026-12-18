/* Worked examples that ship with Veristep. Each is a small hand-written solution,
   some clean and some with a deliberate slip, so a visitor can see the checker work
   without typing first. */
(function (root) {
  'use strict';
  root.VeristepExamples = [
    {
      id: 'linear',
      name: 'Linear — clean',
      hint: 'every step is the same equation',
      lines: ['2(x + 3) = 14', '2x + 6 = 14', '2x = 8', 'x = 4']
    },
    {
      id: 'sign',
      name: 'Sign slip',
      hint: 'x = -4 instead of 4',
      lines: ['5 - x = 1', '-x = -4', 'x = -4']
    },
    {
      id: 'distribute',
      name: 'Distribution slip',
      hint: '2 is multiplied into the first term only',
      lines: ['2(x + 3) = 14', '2x + 3 = 14', '2x = 11', 'x = 5.5']
    },
    {
      id: 'fraction',
      name: 'Fractions',
      hint: 'x/3 + 1/2 = 2',
      lines: ['x/3 + 1/2 = 2', 'x/3 = 3/2', 'x = 9/2']
    },
    {
      id: 'quadratic',
      name: 'Quadratic',
      hint: 'factor, then both roots',
      lines: ['x^2 + 2x = 8', 'x^2 + 2x - 8 = 0', '(x + 4)(x - 2) = 0', 'x = -4 or x = 2']
    }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : this);
