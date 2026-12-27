// Original piece art, drawn for this app. build.cjs turns it into CSS so pieces need no image files or network.
const base = 'M22 91h56a4 4 0 0 0 4-4c0-7-5-10-11-11H29c-6 1-11 4-11 11a4 4 0 0 0 4 4z';
const skirt = 'M35 54h30c-1 10 2 17 7 23H28c5-6 8-13 7-23z';
const shapes = {
  p: ['M42 47h16c0 13 5 22 13 30H29c8-8 13-17 13-30z', 'M36 41h28a4 4 0 0 1 0 8H36a4 4 0 0 1 0-8z', 'M50 13a15 15 0 1 1 0 30 15 15 0 0 1 0-30z'],
  r: ['M36 42h28l5 35H31z', 'M26 15h12v8h7v-8h10v8h7v-8h12v20l-8 9H34l-8-9z'],
  n: ['M34 77c-1-13 9-18 14-29-6 4-12 4-16 9-4 4-9 4-13 0-3-3-3-8 0-12 6-8 8-14 14-19l-1-14 11 7c22-1 36 20 33 58z'],
  b: ['M42 61h16c1 7 6 12 12 16H30c6-4 11-9 12-16z', 'M34 55h32a4 4 0 0 1 0 8H34a4 4 0 0 1 0-8z', 'M50 16c13 10 19 19 19 28 0 6-3 10-7 12H38c-4-2-7-6-7-12 0-9 6-18 19-28z', 'M50 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12z'],
  q: [skirt, 'M20 27l14 30h32l14-30-16 14-5-24-9 22-9-22-5 24z', 'M33 52h34a4 4 0 0 1 0 8H33a4 4 0 0 1 0-8z', 'M20 20a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11zM41 10a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11zM59 10a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11zM80 20a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11z'],
  k: [skirt, 'M50 31c7-10 28-9 29 6 0 9-8 13-12 20H33c-4-7-12-11-12-20 1-15 22-16 29-6z', 'M32 52h36a4 4 0 0 1 0 8H32a4 4 0 0 1 0-8z', 'M46 6h8v7h7v8h-7v11h-8V21h-7v-8h7z']
};
const details = {
  p: '', r: '<path d="M35 43h30"/>',
  n: '<path d="M48 48c2-3 3-6 3-10M53 27c10 7 15 21 14 42"/><circle cx="38" cy="35" r="2.200" fill="LINE" stroke="none"/><path d="M23 50l3-2"/>',
  b: '<path d="M55 27l-9 14"/>', q: '<path d="M37 69h26"/>', k: '<path d="M37 69h26M50 33v17"/>'
};
const tones = {
  w: { light: '#ffffff', mid: '#fbf1dd', dark: '#d9bf97', line: '#3a2a22' },
  b: { light: '#6b6480', mid: '#3b3548', dark: '#1d1926', line: '#0e0b14' }
};
function pieceSvg(side, type) {
  const t = tones[side], all = [...shapes[type], base];
  const detail = details[type].replace('LINE', side === 'w' ? t.line : '#e8e0f2');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="22" y1="20" x2="80" y2="44"><stop offset="0" stop-color="${t.light}"/><stop offset=".45" stop-color="${t.mid}"/><stop offset="1" stop-color="${t.dark}"/></linearGradient></defs><ellipse cx="51" cy="92" rx="33" ry="4.500" opacity=".22"/><g fill="url(#g)" stroke="${t.line}" stroke-width="3.400" stroke-linejoin="round">${all.map(d => `<path d="${d}"/>`).join('')}</g><g fill="none" stroke="${side === 'w' ? t.line : '#a79fbd'}" stroke-width="2.600" stroke-linecap="round" opacity=".85">${detail}</g></svg>`;
}
const uri = svg => `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[<>#%]/g, c => encodeURIComponent(c))}")`;
function pieceCss() {
  let css = '';
  for (const side of ['w', 'b']) for (const type of Object.keys(shapes)) css += `:root{--pc-${side}${type}:${uri(pieceSvg(side, type))}}.pc-${side}${type}{--art:var(--pc-${side}${type})}\n`;
  // Eyes sit on top of the art, so they can blink and look around. The knight is side-on and shows one.
  // The pictures are written out in full instead of through variables, which is much quicker for a phone to redraw.
  const eye = { p: [50, 29, 34], r: [50, 34, 38], n: [39, 35, 19], b: [50, 45, 34], q: [50, 46, 38], k: [50, 43, 38] };
  const seen = ':is(.square .piece,.preview-square,.moving-piece,.opponent .pc,.strip-face)';
  const art = (one, draw) => uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${one ? 22 : 44} 24">${(one ? [11] : [11, 33]).map(draw).join('')}</svg>`);
  for (const type of Object.keys(shapes)) {
    const [x, y, wide] = eye[type], names = `${seen}:is(.pc-w${type},.pc-b${type})`;
    css += `${names}::before,${names}::after{content:"";left:${2 + .96 * x}%;top:${2 + .96 * y}%;width:${wide}%;aspect-ratio:${type === 'n' ? '22/24' : '44/24'}}\n`;
  }
  for (const side of ['w', 'b']) for (const one of [true, false]) {
    const names = seen + (one ? `.pc-${side}n` : `:is(${['p', 'r', 'b', 'q', 'k'].map(t => `.pc-${side}${t}`).join()})`), line = side === 'w' ? '#3a2a22' : '#0e0b14', smile = side === 'w' ? '#3a2a22' : '#fff3da';
    css += `${names}::before{background-image:${art(one, cx => `<ellipse cx="${cx}" cy="12" rx="8.500" ry="10" fill="#fff" stroke="${line}" stroke-width="2.400"/>`)}}\n${names}::after{background-image:${art(one, cx => `<circle cx="${cx}" cy="12" r="5" fill="#17131f"/><circle cx="${cx + 1.6}" cy="10" r="1.700" fill="#fff"/>`)}}\n${names}.glad::before{background-image:${art(one, cx => `<path d="M${cx - 7} 16q7-13 14 0" fill="none" stroke="${smile}" stroke-width="4" stroke-linecap="round"/>`)}}\n`;
  }
  return css;
}
module.exports = { pieceSvg, pieceCss };
