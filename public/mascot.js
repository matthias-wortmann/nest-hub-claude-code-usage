// Funke, the pixel crab. Original artwork (MIT): eyes on stalks, snapping claws, a round
// shell with a highlight, six legs, pink cheeks. Drawn from text maps on an 8-px grid
// (22 × 18 cells) — crisp at any size and easy to remix. Moods are CSS classes on #screen.
'use strict';

(function () {
  const CELL = 8;
  const PALETTE = {
    o: '#7d2a1c', // outline
    b: '#f0664a', // shell coral
    h: '#ffa184', // highlight
    d: '#c8452f', // shade
    w: '#fff8f2', // eye white
    p: '#1f1310', // pupil, mouth
    k: '#ff8fa0', // cheeks
    t: '#ff7d8c', // tongue
    g: '#4f5563', // laptop lid
    G: '#7a8292', // laptop base
    y: '#ffd27a', // laptop logo
    s: '#8fd3ff', // sweat
  };

  // Shell: left halves (11 cells), mirrored to 22 columns, rows 7–16
  const SHELL_HALF = [
    '.....oooooo',
    '...oohhbbbb',
    '..ohhbbbbbb',
    '.ohbbbbbbbb',
    '.obbbbbbbbb',
    '.obbbbbbbbb',
    '.odbbbbbbbb',
    '..oddbbbbbb',
    '...oodddddd',
    '.....oooooo',
  ];

  const cells = (rows, top = 0, left = 0) => {
    const out = [];
    rows.forEach((row, r) => [...row].forEach((ch, c) => ch !== '.' && out.push([left + c, top + r, ch])));
    return out;
  };
  const mirrorRow = half => {
    if (half.length !== 11) throw new Error(`shell row must be 11 cells: ${half}`);
    // highlight only on the left: the light comes from the top left
    return half + half.split('').reverse().join('').replace(/h/g, 'b');
  };
  const flipX = list => list.map(([c, r, k]) => [21 - c, r, k]);

  function paths(list) {
    const byColor = {};
    for (const [c, r, k] of list) (byColor[k] = byColor[k] || []).push(`M${c * CELL} ${r * CELL}h${CELL}v${CELL}h-${CELL}z`);
    return Object.entries(byColor).map(([k, d]) => `<path fill="${PALETTE[k]}" d="${d.join('')}"/>`).join('');
  }
  const group = (cls, list) => `<g class="${cls}">${paths(list)}</g>`;

  const shell = cells(SHELL_HALF.map(mirrorRow), 7);
  // eye on a stalk (left), the right one is mirrored
  const stalkL = [[6, 4, 'o'], [7, 4, 'b'], [8, 4, 'o'], [6, 5, 'o'], [7, 5, 'b'], [8, 5, 'o'], [7, 6, 'd']];
  const eyeL = cells(['.oooo.', 'owwwwo', 'owwwwo', 'owwwwo', '.oooo.'], -1, 4);
  const pupilL = [[7, 1, 'p'], [8, 1, 'w'], [7, 2, 'p'], [8, 2, 'p']];
  const lidL = [[5, 0, 'b'], [6, 0, 'b'], [7, 0, 'b'], [8, 0, 'b'], [5, 1, 'b'], [6, 1, 'b'], [7, 1, 'b'], [8, 1, 'b'], [5, 2, 'p'], [6, 2, 'p'], [7, 2, 'p'], [8, 2, 'p']];
  // claw (left): open pincer on an arm that reaches the shell
  const armL = [[2, 7, 'd'], [2, 8, 'd'], [1, 8, 'o'], [3, 8, 'o'], [3, 9, 'd']];
  const clawL = cells(['oo...', 'ob...', 'obbbo', '.obo.', '..o..'], 2, 0);
  const pincerL = [[3, 2, 'o'], [4, 2, 'o'], [3, 3, 'b'], [4, 3, 'o']];
  const legsL = [[3, 15, 'd'], [2, 16, 'd'], [1, 17, 'o'], [5, 16, 'd'], [4, 17, 'o'], [7, 17, 'o'], [7, 16, 'd']];
  const cheeks = [[5, 11, 'k'], [6, 11, 'k'], [15, 11, 'k'], [16, 11, 'k']];
  const mouth = [[9, 12, 'p'], [10, 13, 'p'], [11, 13, 'p'], [12, 12, 'p']];
  const mouthOpen = [[9, 12, 'p'], [10, 12, 'p'], [11, 12, 'p'], [12, 12, 'p'], [9, 13, 'p'], [10, 13, 't'], [11, 13, 't'], [12, 13, 'p'], [10, 14, 'p'], [11, 14, 'p']];
  const laptop = [
    ...[11, 12, 13, 14].flatMap(r => [6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(c => [c, r, 'g'])),
    [10, 12, 'y'], [11, 12, 'y'], [10, 13, 'y'], [11, 13, 'y'],
    ...[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map(c => [c, 15, 'G']),
  ];
  const sweat = [[20, 2, 's'], [19, 3, 's'], [20, 3, 's'], [20, 4, 's']];

  const svg = `
<svg class="mascot crab pixel" viewBox="-8 -24 192 176" shape-rendering="crispEdges" aria-hidden="true">
  <g class="zzz"><text x="150" y="-2">z</text><text x="162" y="-12">z</text><text x="174" y="-22">Z</text></g>
  <rect class="c-ground" x="0" y="146" width="176" height="5" rx="2"/>
  <g class="c-hop"><g class="c-bob">
    <g class="c-legs"><g class="c-legs-l">${paths(legsL)}</g><g class="c-legs-r">${paths(flipX(legsL))}</g></g>
    <g class="c-stalk c-stalk-l">${paths(stalkL)}<g class="c-eye">${paths(eyeL)}${group('c-pupil', pupilL)}</g>${group('c-lid', lidL)}</g>
    <g class="c-stalk c-stalk-r">${paths(flipX(stalkL))}<g class="c-eye">${paths(flipX(eyeL))}${group('c-pupil', flipX(pupilL))}</g>${group('c-lid', flipX(lidL))}</g>
    <g class="c-arm c-arm-l">${paths(armL)}<g class="c-claw">${paths(clawL)}${group('c-pincer', pincerL)}</g></g>
    <g class="c-arm c-arm-r">${paths(flipX(armL))}<g class="c-claw">${paths(flipX(clawL))}${group('c-pincer', flipX(pincerL))}</g></g>
    ${group('c-body', shell)}
    ${group('c-cheek', cheeks)}
    ${group('c-mouth', mouth)}
    ${group('c-mouth-open', mouthOpen)}
    ${group('c-laptop', laptop)}
    ${group('c-sweat', sweat)}
  </g></g>
</svg>`;

  const heart = '<svg viewBox="0 0 7 6" shape-rendering="crispEdges"><path fill="#ff7f8a" d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z"/></svg>';

  window.Mascot = { svg, heart };
})();
