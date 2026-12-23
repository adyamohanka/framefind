// Draws a generic frame from its listed attributes when there is no photo.
const HEX = { pink: '#e08a9b', red: '#a92a3a', orange: '#dd7440', yellow: '#e0ac3a', green: '#6f9468', blue: '#4a72ab', purple: '#8d6aab', brown: '#8a5a3a', beige: '#dcc7a8', tortoise: '#8a5228', black: '#29272a', grey: '#8b8a8e', white: '#f4f1ec', silver: '#c3c7cc', gold: '#d3a650', multicolour: '#a2607a' };
// Stage colours for each family: centre glow, then edge.
const STAGE = { pink: ['#c9546f', '#7a2239'], red: ['#c4394b', '#5c0d1a'], orange: ['#ea7a2f', '#8a3508'], yellow: ['#d79a22', '#744a05'], green: ['#6f9a72', '#24452f'], blue: ['#5585c2', '#1a3560'], purple: ['#9a78bd', '#432a63'], brown: ['#a8744d', '#482a17'], beige: ['#b89d7a', '#5a4630'], tortoise: ['#b8763c', '#4a2711'], black: ['#77757c', '#222125'], grey: ['#97979d', '#3b3b42'], white: ['#9fa4ad', '#434954'], silver: ['#97a0ab', '#38414d'], gold: ['#c08f35', '#573a0b'], multicolour: ['#b06a94', '#432148'] };
export const stage = (r) => STAGE[r?.colours[0]] ?? (r?.finish ? ['#86a3ad', '#2c4650'] : STAGE.pink);
const LENS = {
  round: 'M55 4A39 39 0 1 1 54.9 4Z',
  panto: 'M55 5C80 5 95 17 94 39C93 63 76 80 55 80C34 80 17 63 16 39C15 17 30 5 55 5Z',
  oval: 'M55 14C84 14 102 26 102 43C102 60 84 71 55 71C26 71 8 60 8 43C8 26 26 14 55 14Z',
  square: 'M18 8H92Q101 8 100 17L96 67Q95 76 86 76H24Q15 76 14 67L10 17Q9 8 18 8Z',
  'soft-square': 'M55 6C84 6 99 10 99 32C99 62 86 78 55 78C24 78 11 62 11 32C11 10 26 6 55 6Z',
  rectangle: 'M14 18H96Q105 18 104 27L101 59Q100 68 91 68H19Q10 68 9 59L6 27Q5 18 14 18Z',
  'soft-rectangle': 'M55 15C90 15 104 18 104 36C104 60 92 70 55 70C18 70 6 60 6 36C6 18 20 15 55 15Z',
  wayfarer: 'M10 9Q50 5 96 12Q102 14 101 24L96 60Q92 76 74 77H38Q20 77 15 60L7 21Q5 10 10 9Z',
  'cat-eye': 'M4 6Q30 14 60 13Q98 13 99 30Q98 74 58 74Q22 74 14 40Q12 24 2 12Q0 5 4 6Z',
  butterfly: 'M4 8Q50 4 92 20Q101 25 98 40Q92 66 60 76Q24 84 12 54Q6 36 2 16Q1 9 4 8Z',
  aviator: 'M14 12Q40 6 78 9Q100 11 101 26Q101 48 84 66Q66 83 42 76Q14 66 8 34Q6 16 14 12Z',
  geometric: 'M28 8H82L102 32L88 76H22L8 32Z', hexagonal: 'M32 7H78L101 42L78 77H32L9 42Z',
  browline: 'M12 14H98Q102 14 101 24Q98 74 55 76Q12 74 9 24Q8 14 12 14Z', shield: 'M4 12H108V60Q80 80 40 74Q8 66 4 12Z',
};
const mix = (hex, to, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('')}`;
let n = 0;
export function illustrate(r, { hero = false } = {}) {
  const id = `f${n++}`, light = r.tones?.some((t) => t === 'pastel' || t === 'light');
  let main = HEX[r.colours[0]] ?? (r.finish ? '#dbe6e8' : '#9d958d');
  if (light || (hero && r.finish === 'translucent')) main = mix(main, 255, 0.3);
  if (r.tones?.includes('dark')) main = mix(main, 0, 0.3);
  const d = LENS[r.shapes[0]] ?? LENS['soft-square'];
  const thin = ['metal', 'titanium', 'stainless-steel'].includes(r.material), bare = r.rim === 'rimless', sun = r.tint;
  const w = bare ? 1 : thin ? 3.6 : 10, arm = thin || bare ? 3.4 : 9;
  const sheer = r.finish === 'transparent' ? 0.5 : r.finish === 'translucent' ? (hero ? 0.92 : 0.8) : 1;
  const paint = `url(#${id}m)`, clip = r.rim === 'half' ? ` clip-path="url(#${id}h)"` : '';
  const stops = r.colours[0] === 'tortoise' ? [['0', '#35190c'], ['.4', '#8a5228'], ['.62', '#4a260f'], ['1', '#cf9650']] : [['0', mix(main, 255, 0.3)], ['.45', main], ['1', mix(main, 0, 0.28)]];
  const span = r.colours[0] === 'tortoise' ? 'x2="26" y2="18" spreadMethod="reflect"' : 'x2="40" y2="84"';
  const rim = `<path d="${d}" stroke="${paint}" stroke-width="${w}"${clip}/>${r.rim === 'half' ? `<path d="${d}" stroke="${main}" stroke-opacity=".5"/>` : ''}${r.shapes[0] === 'browline' ? '<path d="M8 17H102" stroke="#262324" stroke-width="12"/>' : ''}`;
  const glint = bare ? '' : `<path d="${d}" stroke="#fff" stroke-opacity="${sheer < 1 ? 0.75 : 0.4}" stroke-width="${thin ? 0.8 : 1.5}" transform="translate(-1.2 -1.8)"${clip}/>${thin ? '' : `<path d="${d}" stroke="${mix(main, 0, 0.5)}" stroke-opacity=".35" stroke-width="1" transform="translate(1 3.4)"${clip}/>`}`;
  const lens = `<path d="${d}" fill="${sun ? '#2c2622' : '#fff'}" fill-opacity="${sun ? 0.78 : hero ? 0.13 : 0.4}"/><g clip-path="url(#${id}l)" fill="#fff" fill-opacity="${sun ? 0.13 : hero ? 0.2 : 0.5}"><path d="M20 90L62 -4H80L38 90Z"/><path d="M46 90L88 -4H94L52 90Z"/></g>`;
  const L = 'translate(29 32)', R = 'matrix(-1 0 0 1 271 32)', y = { aviator: 48, round: 60, rectangle: 58 }[r.shapes[0]] ?? 56;
  return `<svg viewBox="8 22 284 108" role="img" aria-label="Illustration of the listed shape and colour, not a product photo"><defs><linearGradient id="${id}m" x1="0" y1="0" ${span} gradientUnits="userSpaceOnUse">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient><clipPath id="${id}l"><path d="${d}"/></clipPath><clipPath id="${id}h"><rect x="-10" y="-10" width="130" height="54"/></clipPath></defs>
<g transform="${L}">${lens}</g><g transform="${R}">${lens}</g>
<g fill="none" stroke-linejoin="round" stroke-linecap="round"><g opacity="${sheer}"><g stroke="${main}" stroke-width="${arm}"><path d="M131 ${y + 2}Q150 ${y - 11} 169 ${y + 2}"/>${r.shapes[0] === 'aviator' ? `<path d="M126 42H174" stroke-width="3"/>` : ''}<path d="M35 53L17 49M265 53L283 49"/></g><g transform="${L}">${rim}</g><g transform="${R}">${rim}</g></g><g transform="${L}">${glint}</g><g transform="${R}">${glint}</g></g></svg>`;
}
