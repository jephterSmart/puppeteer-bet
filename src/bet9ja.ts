import { Browser, Page } from "puppeteer";

import { withAsync } from "./helper";

const Bet9ja = "https://sports.bet9ja.com/";

export async function* getBet9jaSoccerDataForBTS(browser: Browser) {
  const page = await browser.newPage();

  // Navigate the page to a URL
  await page.goto(Bet9ja);

  // Set screen size
  await page.setViewport({
    width: 1600,
    height: 1024,
    isMobile: false,
    isLandscape: true,
    hasTouch: false,
  });

  //Login popup
  const loginPopupSelector = '[title="Login"]';
  await page.waitForSelector(loginPopupSelector);
  await page.click(loginPopupSelector);
  await page.waitForSelector("[for=username]");
  await page.type("#username", process.env.BET9JA_USERNAME);
  await page.type("#password", process.env.BET9JA_PASSWORD);
  await page.click(".btn-primary-l");
  const accountBalance = await page.waitForSelector(".myaccount__balance");
  const textC = await accountBalance?.evaluate((el) => el.textContent);
  console.log(textC, "Balance");
  await page.waitForNetworkIdle();
  await page.waitForSelector('.accordion .accordion-item [id*="soccer_caret"]');

  await page.click('.accordion-item [id*="soccer_caret"]');
  console.log("GOT HERE ");
  await page.waitForSelector('.accordion-inner [id*="soccer_buttonmore"]');
  await page.click('.accordion-inner [id*="soccer_buttonmore"]');
  const countriesCountainer = await page.$(".accordion-inner");
  const countries = await countriesCountainer.$$(
    ".accordion-item:not(.accordion-item--open)"
  );
  const countryDataPerGames: Record<string, any> = {};

  for (const country of countries) {
    const countryText = await country.evaluate(
      (el) => el.querySelector(".accordion-text")?.textContent
    );
    const countryEl = await country.$(".accordion-toggle");

    const { error: invalidCountry } = await withAsync(() => countryEl.click());

    if (invalidCountry) continue;
    await page.waitForNetworkIdle();
    await withAsync(() =>
      country.waitForSelector(".accordion-content .accordion-inner .menu-list")
    );
    const leagues = await country.$$(".menu-list__item");

    const leaguePerGames: Record<string, any[]> = {};
    await leagues[0].click();
    const leagueText = await leagues[0].evaluate(
      (el) => el.querySelector(".menu-list__link")?.textContent
    );
    const { error: leagueErr } = await withAsync(() =>
      page.waitForSelector(
        `.main-content .sports-view__crumbs-item ::-p-text(${leagueText})`,
        { timeout: 10000 }
      )
    );
    if (leagueErr) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
    } else {
      console.log(leagueText, countryText);
      const leaqueRes = await extractGGDataForTodayLeague(page, leagueText);
      leaguePerGames[leagueText] = leaqueRes;
    }

    for (const league of leagues) {
      await page.waitForNetworkIdle();
      const { error: linkErr, response: link } = await withAsync(() =>
        league.$("a.menu-list__link")
      );
      if (linkErr) {
        continue;
      } else {
        await withAsync(() => link.click());
      }

      const leagueText = await league.evaluate(
        (el) => el.querySelector(".menu-list__link")?.textContent
      );

      const { error: leagueViewErr } = await withAsync(() =>
        page.waitForSelector(
          `.main-content .sports-view__crumbs-item ::-p-text(${leagueText})`,
          { timeout: 10000 }
        )
      );
      if (leagueViewErr) {
        continue;
      }
      console.log(leagueText, countryText);
      const leaqueRes = await extractGGDataForTodayLeague(page, leagueText);

      leaguePerGames[leagueText] = leaqueRes;
    }
    countryDataPerGames[countryText] = leaguePerGames;
    console.log(leagues.length, leaguePerGames, "Leagues");
    yield countryDataPerGames;
    // console.log(leagues.length, leaguePerGames);
    // return countryDataPerGames;
  }
  return countryDataPerGames;
}

async function extractGGDataForTodayLeague(page: Page, league: string) {
  await page.waitForNetworkIdle();
  await page.waitForSelector(".grid-table__td--current");
  const leagueGame = await page.waitForSelector(
    `.sports-view__bar ::-p-text(${league})`
  );
  const { error: PageAbsent, response: table } = await withAsync(() =>
    page.waitForSelector('[title="GG/NG"]')
  );
  // console.log(PageAbsent, "Can not wait");
  if (PageAbsent) return [];
  await page.click('[title="GG/NG"]');
  await page.waitForSelector(".accordion .sports-table");
  const result: object[] = [];
  const sportsViews = await page.$$(
    ".accordion .accordion-item:has(.accordion-inner .sports-view)"
  );
  // console.log(sportsViews.length, "Sportviews");
  for (const sportView of sportsViews) {
    await page.waitForNetworkIdle();
    const el = await sportView.$(`::-p-text(${league})`);

    if (el) {
      const allTable = await sportView.$$(".sports-table");
      const allTableHeader = await sportView.$$(".sports-head");
      // console.log(allTable.length, allTableHeader.length);
      let i = 0;
      for (let table of allTable) {
        const table_f = await table.$$(".table-f");
        let j = 0;
        const date = await (
          await allTableHeader[i].$(".sports-head__date")
        )?.evaluate((el) => el.textContent);
        const today = Intl.DateTimeFormat("en-GB", {
          weekday: "short",
          day: "2-digit",
          month: "short",
        })
          .format(new Date())
          .replace(",", "");
        // console.log(date, "Date");
        if (date !== today) {
          break;
        }
        for (let game of table_f) {
          const data: Record<string, any> = {};
          const timeEl = await game.$(".sports-table__time");
          if (timeEl) {
            data.time = await timeEl.evaluate((el) => el.textContent);
            data.home = await (
              await game.$(".sports-table__home")
            )?.evaluate((el) => el.textContent);
            data.away = await (
              await game.$(".sports-table__away")
            )?.evaluate((el) => el.textContent);
            const odds = await game.$$(".sports-table__odds-item");
            data.gg = await odds[0]?.evaluate((el) => el.textContent);
            data.ng = await odds[1]?.evaluate((el) => el.textContent);
            data.date = date;
            result[i + j] = data;
          }
          j++;
        }
        i++;
      }
      const closeBtn = await sportView.$(".sports-view__options .close");
      if (closeBtn) {
        await closeBtn.click();
      }
      break;
    }
  }

  // console.log(result, "Results");
  return result;
}
