import { pageHero, sectionHead, dataTable, noteList, button } from '../templates/components.js';
import { articleBar } from '../templates/blog.js';

/**
 * Blog article: "What matters most when looking at a Forex bonus" — /{lang}/forex-bonus.html
 * Copy: i18n → pages["forex-bonus"]; card on the blog index: i18n → blog.items (slug "forex-bonus").
 * General education. The 20% terms link uses the official URL and the label "20% Tradable Bonus terms".
 */
export default {
  title: (t) => t.pages['forex-bonus'].title,
  render(ctx) {
    const a = ctx.t.pages['forex-bonus'];
    const b = ctx.t.pages.blog;
    return `
    ${pageHero(a, ctx)}
    ${articleBar(ctx, 'forex-bonus')}

    <article class="article">
      <section class="section section--tight">
        <div class="container narrow">
          <p class="article__intro">${a.intro}</p>
        </div>
      </section>

      <section class="section section--alt" id="margin-bonus">
        <div class="container narrow">
          ${sectionHead({ title: a.check1Title })}
          ${noteList(a.check1Points)}
          <p class="article__close">${a.check1Close}</p>
        </div>
      </section>

      <section class="section" id="withdraw">
        <div class="container narrow">
          ${sectionHead({ title: a.check2Title })}
          ${noteList(a.check2Points)}
          <p class="article__close">${a.check2Close}</p>
        </div>
      </section>

      <section class="section section--alt" id="cancel">
        <div class="container narrow">
          ${sectionHead({ title: a.check3Title, sub: a.check3Lead })}
          ${dataTable(a.check3Cols, a.check3Rows, { label: a.check3Title })}
          <p class="article__close">${a.check3Close}</p>
        </div>
      </section>

      <section class="section" id="volume">
        <div class="container narrow">
          ${sectionHead({ title: a.check4Title, sub: a.check4Lead })}
          ${dataTable(a.volumeCols, a.volumeRows, { label: a.check4Title })}
          <p class="article__close">${a.check4Close}</p>
        </div>
      </section>

      <section class="section section--alt" id="example">
        <div class="container">
          ${sectionHead({ title: a.exampleTitle })}
          <div class="grid grid-2">
            <div class="card article-example">
              <h3>${a.tradableTitle}</h3>
              ${dataTable(a.tradableCols, a.tradableRows, { label: a.tradableTitle })}
              <p>${a.tradableNote}</p>
            </div>
            <div class="card article-example">
              <h3>${a.nonTradableTitle}</h3>
              ${dataTable(a.nonTradableCols, a.nonTradableRows, { label: a.nonTradableTitle })}
              <p>${a.nonTradableNote}</p>
            </div>
          </div>
        </div>
      </section>

      <section class="section" id="advice">
        <div class="container narrow">
          ${sectionHead({ title: a.adviceTitle })}
          <p class="body-text">${a.adviceBody}</p>
          <p class="body-text">${a.advicePartners}</p>
          <p class="footnote">${ctx.t.pages.promotions.eligibility}</p>
          ${button(ctx.t.pages.promotions.bonusTermsCta, ctx.config.promoTerms.bonus, 'link', { arrow: true, external: true })}
          ${button(ctx.t.pages.promotions.bonus100TermsCta, ctx.config.promoTerms.bonus100, 'link', { arrow: true, external: true })}
        </div>
      </section>

      <section class="section section--alt" id="risk">
        <div class="container narrow">
          <div class="card callout article-risk">
            <h2>${a.riskTitle}</h2>
            <p>${a.riskBody}</p>
          </div>
          <div class="center">${button(b.backToBlog, ctx.href('blog'), 'outline')}</div>
        </div>
      </section>
    </article>`;
  },
};
