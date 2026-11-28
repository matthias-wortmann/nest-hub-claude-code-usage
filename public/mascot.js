// Funke, the little 3D crab. Plain SVG: the "3D" look comes from radial light gradients,
// specular highlights and soft contact shadows — no WebGL, light enough for a Nest Hub.
// Original artwork, MIT licensed. Moods are CSS classes on #screen (see style.css).
'use strict';

(function () {
  const svg = `
<svg class="mascot crab" viewBox="0 0 240 230" aria-hidden="true">
  <defs>
    <radialGradient id="c-shell" cx="38%" cy="28%" r="78%">
      <stop offset="0" stop-color="#ffc4a3"/><stop offset=".28" stop-color="#f6935f"/>
      <stop offset=".72" stop-color="#e06a3c"/><stop offset="1" stop-color="#a9472a"/>
    </radialGradient>
    <radialGradient id="c-limb" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="#ffb38c"/><stop offset=".55" stop-color="#e5713f"/><stop offset="1" stop-color="#b04c2c"/>
    </radialGradient>
    <radialGradient id="c-eye" cx="38%" cy="32%" r="70%">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f3ede8"/><stop offset="1" stop-color="#cdbfb4"/>
    </radialGradient>
    <radialGradient id="c-pupil" cx="40%" cy="35%" r="70%">
      <stop offset="0" stop-color="#4a3a33"/><stop offset="1" stop-color="#120b08"/>
    </radialGradient>
    <radialGradient id="c-shine" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="c-shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="c-cheek" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ff7d86" stop-opacity=".85"/><stop offset="1" stop-color="#ff7d86" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="c-laptop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5d6474"/><stop offset="1" stop-color="#363b47"/>
    </linearGradient>
    <radialGradient id="c-drop" cx="35%" cy="35%" r="70%">
      <stop offset="0" stop-color="#e9f7ff"/><stop offset="1" stop-color="#6fc0f5"/>
    </radialGradient>
  </defs>

  <ellipse class="c-ground" cx="120" cy="212" rx="86" ry="11" fill="url(#c-shadow)"/>
  <g class="zzz"><text x="176" y="44">z</text><text x="190" y="28">z</text><text x="204" y="12">Z</text></g>

  <g class="c-hop"><g class="c-bob">
    <!-- legs (behind the shell) -->
    <g class="c-legs" stroke="url(#c-limb)" stroke-width="11" stroke-linecap="round" fill="none">
      <g class="c-legs-l"><path d="M72 172 L44 190"/><path d="M84 184 L60 210"/><path d="M98 191 L86 216"/></g>
      <g class="c-legs-r"><path d="M168 172 L196 190"/><path d="M156 184 L180 210"/><path d="M142 191 L154 216"/></g>
    </g>

    <!-- eye stalks + eyes -->
    <g class="c-stalk c-stalk-l">
      <path d="M100 104 C98 90 94 82 92 72" stroke="url(#c-limb)" stroke-width="10" stroke-linecap="round" fill="none"/>
      <g class="c-eye"><circle cx="91" cy="60" r="17" fill="url(#c-eye)"/><g class="c-pupil"><circle cx="94" cy="63" r="8.5" fill="url(#c-pupil)"/><circle cx="91" cy="59" r="3" fill="#fff"/></g></g>
      <path class="c-lid" d="M74 60 a17 17 0 0 1 34 0 Z" fill="url(#c-shell)"/>
      <path class="c-lid-line" d="M75 61 Q91 70 107 61" stroke="#3a241b" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>
    <g class="c-stalk c-stalk-r">
      <path d="M140 104 C142 90 146 82 148 72" stroke="url(#c-limb)" stroke-width="10" stroke-linecap="round" fill="none"/>
      <g class="c-eye"><circle cx="149" cy="60" r="17" fill="url(#c-eye)"/><g class="c-pupil"><circle cx="146" cy="63" r="8.5" fill="url(#c-pupil)"/><circle cx="143" cy="59" r="3" fill="#fff"/></g></g>
      <path class="c-lid" d="M132 60 a17 17 0 0 1 34 0 Z" fill="url(#c-shell)"/>
      <path class="c-lid-line" d="M133 61 Q149 70 165 61" stroke="#3a241b" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>

    <!-- arms with claws -->
    <g class="c-arm c-arm-l">
      <path d="M58 138 C40 132 30 118 30 104" stroke="url(#c-limb)" stroke-width="13" stroke-linecap="round" fill="none"/>
      <g class="c-claw">
        <path d="M12 96 C8 76 26 62 42 70 C36 78 30 86 30 96 Z" fill="url(#c-shell)"/>
        <g class="c-pincer"><path d="M14 98 C18 112 38 116 46 102 C38 104 30 102 24 96 Z" fill="url(#c-limb)"/></g>
        <ellipse cx="22" cy="78" rx="6" ry="3.5" fill="url(#c-shine)" transform="rotate(-35 22 78)"/>
      </g>
    </g>
    <g class="c-arm c-arm-r">
      <path d="M182 138 C200 132 210 118 210 104" stroke="url(#c-limb)" stroke-width="13" stroke-linecap="round" fill="none"/>
      <g class="c-claw">
        <path d="M228 96 C232 76 214 62 198 70 C204 78 210 86 210 96 Z" fill="url(#c-shell)"/>
        <g class="c-pincer"><path d="M226 98 C222 112 202 116 194 102 C202 104 210 102 216 96 Z" fill="url(#c-limb)"/></g>
        <ellipse cx="214" cy="78" rx="6" ry="3.5" fill="url(#c-shine)" transform="rotate(35 214 78)"/>
      </g>
    </g>

    <!-- shell -->
    <path class="c-body" d="M120 96 C170 96 202 122 202 152 C202 182 166 198 120 198 C74 198 38 182 38 152 C38 122 70 96 120 96 Z" fill="url(#c-shell)"/>
    <ellipse cx="92" cy="116" rx="30" ry="12" fill="url(#c-shine)" opacity=".7" transform="rotate(-14 92 116)"/>
    <circle cx="70" cy="132" r="3.5" fill="#fff" opacity=".55"/>

    <!-- face -->
    <ellipse class="c-cheek" cx="82" cy="160" rx="15" ry="9" fill="url(#c-cheek)"/>
    <ellipse class="c-cheek" cx="158" cy="160" rx="15" ry="9" fill="url(#c-cheek)"/>
    <path class="c-mouth" d="M108 156 Q114 164 120 158 Q126 164 132 156" stroke="#3a241b" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="c-mouth-open"><path d="M106 154 Q120 178 134 154 Z" fill="#3a1d14"/><path d="M112 164 Q120 174 128 164 Q120 160 112 164 Z" fill="#ff8a8f"/></g>

    <!-- working: a tiny laptop, seen from behind -->
    <g class="c-laptop">
      <rect x="78" y="150" width="84" height="50" rx="8" fill="url(#c-laptop)"/>
      <circle cx="120" cy="175" r="6" fill="#ffb38c" opacity=".9"/>
      <rect x="64" y="196" width="112" height="9" rx="4.5" fill="#7c8494"/>
    </g>

    <!-- tired -->
    <path class="c-sweat" d="M176 40 C170 52 168 58 176 62 C184 58 182 52 176 40 Z" fill="url(#c-drop)"/>
  </g></g>
</svg>`;

  const heart =
    '<svg viewBox="0 0 24 22"><defs><radialGradient id="h-g" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffc2c8"/><stop offset=".6" stop-color="#ff6f7d"/><stop offset="1" stop-color="#d94357"/></radialGradient></defs><path d="M12 21 C-6 10 2 -4 12 5 C22 -4 30 10 12 21 Z" fill="url(#h-g)"/></svg>';

  window.Mascot = { svg, heart };
})();
