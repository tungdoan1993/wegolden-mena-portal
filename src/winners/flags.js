/**
 * Small inline flags for the winner cards. Colours follow the national flags.
 * Syria uses the green-white-black flag with three red stars.
 * An unknown code falls back to the two letters on a dark badge.
 */

function stripes(colors) {
  const height = 16 / colors.length;
  return colors
    .map((color, index) => `<rect x="0" y="${(index * height).toFixed(2)}" width="24" height="${height.toFixed(2)}" fill="${color}"/>`)
    .join('');
}

function star(cx, cy, radius, fill) {
  const points = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.38;
    points.push(`${(cx + Math.cos(angle) * r).toFixed(2)},${(cy + Math.sin(angle) * r).toFixed(2)}`);
  }
  return `<polygon points="${points.join(' ')}" fill="${fill}"/>`;
}

const FLAGS = {
  EG: stripes(['#ce1126', '#fff', '#000']),
  SA: '<rect width="24" height="16" fill="#006c35"/>',
  AE: `${stripes(['#00732f', '#fff', '#000'])}<rect x="0" y="0" width="6" height="16" fill="#ff0000"/>`,
  IR: stripes(['#239f40', '#fff', '#da0000']),
  SY: `${stripes(['#007a3d', '#fff', '#000'])}${[8, 12, 16].map((x) => star(x, 8, 1.35, '#ce1126')).join('')}`,
  IQ: stripes(['#ce1126', '#fff', '#000']),
  JO: `${stripes(['#000', '#fff', '#007a3d'])}<polygon points="0,0 9,8 0,16" fill="#ce1126"/>`,
  KW: `${stripes(['#007a3d', '#fff', '#ce1126'])}<polygon points="0,0 7,5 7,11 0,16" fill="#000"/>`,
  QA: '<rect width="9" height="16" fill="#fff"/><rect x="9" width="15" height="16" fill="#8d1b3d"/>',
  BH: '<rect width="9" height="16" fill="#fff"/><rect x="9" width="15" height="16" fill="#ce1126"/>',
  OM: `${stripes(['#fff', '#db161b', '#008000'])}<rect x="0" y="0" width="6" height="16" fill="#db161b"/>`,
  LB: stripes(['#ee161f', '#fff', '#ee161f']),
  MA: `<rect width="24" height="16" fill="#c1272d"/>${star(12, 8, 4, '#006233')}`,
  DZ: '<rect width="12" height="16" fill="#006233"/><rect x="12" width="12" height="16" fill="#fff"/><circle cx="12" cy="8" r="3.2" fill="none" stroke="#d21034" stroke-width="1.2"/>',
  TN: '<rect width="24" height="16" fill="#e70013"/><circle cx="12" cy="8" r="4" fill="#fff"/><circle cx="13.1" cy="8" r="3" fill="#e70013"/>',
  LY: `${stripes(['#e70013', '#000', '#239f40'])}<circle cx="12" cy="8" r="2.2" fill="none" stroke="#fff" stroke-width="0.9"/>`,
  YE: stripes(['#ce1126', '#fff', '#000']),
};

export function countryFlag(code) {
  const body =
    FLAGS[code] ||
    `<rect width="24" height="16" fill="#1b1b1b"/><text x="12" y="11" text-anchor="middle" fill="#ffc400" font-size="7" font-family="Poppins,sans-serif">${code}</text>`;
  return `<svg class="winner-flag" viewBox="0 0 24 16" width="24" height="16" aria-hidden="true" focusable="false">${body}</svg>`;
}
