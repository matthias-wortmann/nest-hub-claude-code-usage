// Funke, the pixel spark. Drawn from text maps on an 8-px grid (16 × 18 cells) so it
// stays crisp at any size and is easy to remix. Original artwork, MIT licensed.
'use strict';

(function () {
  const CELL = 8;
  const PALETTE = {
    o: '#b4502b', // outline
    f: '#ee7b44', // flame
    y: '#ffb95e', // warm core
    l: '#ffe7bf', // shine
    e: '#24140d', // eyes / mouth
    w: '#ffffff', // eye glint
    k: '#ff8a80', // cheeks
    g: '#4f5563', // laptop lid
    G: '#737b8c', // laptop base
    s: '#8fd0ff', // sweat
  };

  // Body: left halves, mirrored to 16 columns (rows 4–16)
  const BODY_HALF = [
    '....oooo',
    '..ooffff',
    '.offffff',
    '.offfyyy',
    'offfyyyy',
    'offyyyyy',
    'offyyyyy',
    'offyyyyy',
    'offfyyyy',
    '.offfyyy',
    '.offffff',
    '..oooooo',
    '...ooo..',
  ];
  // The flickering flame on top (rows 0–3), deliberately a bit lopsided
  const TIP = ['........o.......', '.......ofo......', '......ofyfo.....', '......ofyyfo....'];

  const mirror = half => {
    if (half.length !== 8) throw new Error(`mascot row must be 8 cells: ${half}`);
    return half + half.split('').reverse().join('');
  };

  // cells: [col, row, colorKey]
  function fromMap(rows, top) {
    const cells = [];
    rows.forEach((row, r) => [...row].forEach((ch, c) => ch !== '.' && cells.push([c, top + r, ch])));
    return cells;
  }

  function group(cls, cells) {
    const byColor = {};
    for (const [c, r, k] of cells) (byColor[k] = byColor[k] || []).push(`M${c * CELL} ${r * CELL}h${CELL}v${CELL}h-${CELL}z`);
    const paths = Object.entries(byColor).map(([k, d]) => `<path fill="${PALETTE[k]}" d="${d.join('')}"/>`);
    return `<g class="${cls}">${paths.join('')}</g>`;
  }

  const body = fromMap(BODY_HALF.map(mirror), 4);
  const shine = [[4, 6, 'l'], [5, 6, 'l'], [3, 7, 'l']];
  // tall eyes with a glint in the top-left corner (rows 8–10)
  const eyes = [
    [5, 8, 'w'], [6, 8, 'e'], [5, 9, 'e'], [6, 9, 'e'], [5, 10, 'e'], [6, 10, 'e'],
    [9, 8, 'w'], [10, 8, 'e'], [9, 9, 'e'], [10, 9, 'e'], [9, 10, 'e'], [10, 10, 'e'],
  ];
  const eyesClosed = [[5, 10, 'e'], [6, 10, 'e'], [9, 10, 'e'], [10, 10, 'e']];
  const eyesHappy = [[5, 10, 'e'], [6, 9, 'e'], [9, 9, 'e'], [10, 10, 'e']];
  const cheeks = [[3, 11, 'k'], [4, 11, 'k'], [11, 11, 'k'], [12, 11, 'k']];
  const mouth = [[6, 11, 'e'], [7, 12, 'e'], [8, 12, 'e'], [9, 11, 'e']];
  const mouthOpen = [[7, 12, 'e'], [8, 12, 'e'], [7, 13, 'e'], [8, 13, 'e']];
  const laptop = [
    ...[11, 12, 13, 14].flatMap(r => [4, 5, 6, 7, 8, 9, 10, 11].map(c => [c, r, 'g'])),
    [7, 12, 'y'], [8, 13, 'y'],
    ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(c => [c, 15, 'G']),
  ];
  const paws = [[3, 14, 'f'], [12, 14, 'f']];
  const sweat = [[14, 5, 's'], [13, 6, 's'], [14, 6, 's']];

  const svg = `
<svg class="mascot" viewBox="-16 -24 160 176" shape-rendering="crispEdges" aria-hidden="true">
  <g class="zzz"><text x="118" y="8">z</text><text x="130" y="-4">z</text><text x="142" y="-16">Z</text></g>
  <g class="m-hop"><g class="m-bob">
    ${group('m-tip', fromMap(TIP, 0))}
    ${group('m-body', body)}
    ${group('m-shine', shine)}
    ${group('m-eyes', eyes)}
    ${group('m-eyes-closed', eyesClosed)}
    ${group('m-eyes-happy', eyesHappy)}
    ${group('m-cheeks', cheeks)}
    ${group('m-mouth', mouth)}
    ${group('m-mouth-open', mouthOpen)}
    ${group('m-laptop', laptop)}
    ${group('m-paw-l', [paws[0]])}
    ${group('m-paw-r', [paws[1]])}
    ${group('m-sweat', sweat)}
  </g></g>
  <rect class="m-ground" x="-8" y="140" width="144" height="5"/>
</svg>`;

  window.Mascot = { svg };
})();
