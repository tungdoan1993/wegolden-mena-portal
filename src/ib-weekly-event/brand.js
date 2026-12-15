/** Yellow TM logo for the dark event hero. Header and footer keep their own logos. */
export function eventLogo(ctx) {
  const widths = [440, 600];
  const png = (width) => ctx.asset(`img/logo/wegolden-tm-logo-yellow-${width}w.png`);
  const webp = (width) => ctx.asset(`img/logo/wegolden-tm-logo-yellow-${width}w.webp`);
  const sizes = '(max-width: 600px) 168px, 220px';
  return `<picture class="ib-logo">
      <source srcset="${widths.map((width) => `${webp(width)} ${width}w`).join(', ')}" sizes="${sizes}" type="image/webp">
      <img src="${png(440)}" srcset="${widths.map((width) => `${png(width)} ${width}w`).join(', ')}" sizes="${sizes}" alt="WeGolden" width="440" height="195">
    </picture>`;
}

export function jarMark(ctx) {
  return `<img class="ib-tank__mark" src="${ctx.asset('img/logo/wegolden-mark-yellow.png')}" alt="" width="72" height="80" aria-hidden="true">`;
}
