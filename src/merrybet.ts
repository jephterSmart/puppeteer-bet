import { Browser, Page } from "puppeteer";
import { getDateString, withAsync } from "./helper";

const MerryBet = "https://www.merrybet.com/sports";

export async function* getMBSoccerDataForBTS(browser: Browser) {
  // Launch the browser and open a new blank page

  const page = await browser.newPage();

  // Navigate the page to a URL
  await page.goto(MerryBet, { timeout: 120000 });

  // Set screen size
  await page.setViewport({ width: 1080, height: 1024 });

  //Login popup
  await page.waitForSelector(".forms", { timeout: 60000 });
  await page.type("#login", process.env.MB_USERNAME);
  await page.type("#password", process.env.MB_PASSWORD);
  await page.click(".login-btn");
  await page.waitForSelector(".topMenuCustomerInfoPartial");
  await page.click(".eye-icon-on.active");
  const accountBalance = await page.waitForSelector(
    ".show-balance-value-wrapper .selectric"
  );
  const textC = await accountBalance?.evaluate((el) => el.textContent);
  console.log(textC, "Balance");
  const allSideMenu = await page.$$(
    '[data-test="dropdownMenu_category_level1"] .title'
  );
  console.log("GOT HERE");
  for (const menuItem of allSideMenu) {
    const itemText = await menuItem?.evaluate((el) => el.textContent);
    if (itemText.trim().toLowerCase() !== "soccer") continue;

    await menuItem.click();
    await page.waitForSelector("ul.dropdown-submenu");
    const countries = await page.$$(
      "ul.dropdown-submenu > .dropdown-menu-item"
    );
    const countryData: Record<string, any> = {};
    for (const country of countries) {
      const countryText = await country?.evaluate((el) =>
        el.textContent.trim()
      );
      console.log(countryText);
      countryData[countryText.replace(/\d+$/, "")] = {};
      await country.click();
      await country.waitForSelector("ul.dropdown-submenu");
      const leagues = await country.$$(
        "ul.dropdown-submenu > .dropdown-menu-item"
      );

      const leagueData: Record<string, any[]> = {};
      for (const league of leagues) {
        const { error: clickErr } = await withAsync(() => league.click());
        if (clickErr) continue;
        await page.waitForNetworkIdle();
        const { error, response: container } = await withAsync(() =>
          page.waitForSelector(
            ".main-container .col-all-12 .eventsListComponent  .col-all-12 .league-header .col-all-12"
          )
        );
        if (error) {
          console.warn((error as any).message);
          continue;
        }
        const leagueText = await league?.evaluate((el) =>
          el.textContent.trim()
        );
        console.log(leagueText);
        // console.log(await container.evaluate(el => el.outerHTML), l)
        leagueData[leagueText] = [];
        const marketTypes = await container.$$(".group .container");
        for (const marketType of marketTypes) {
          const marketTypeText = await marketType?.evaluate(
            (count) => count.textContent
          );
          if (marketTypeText.trim() !== "Both teams to score") {
            continue;
          }

          await marketType?.click();
          await page.waitForNetworkIdle();
          await withAsync(() =>
            page.waitForSelector('.league-panel .single-events [title="Yes"]')
          );
          const events = await page.$$(
            `.single-events li[event-date="${getDateString(new Date())}"]`
          );
          for (const event of events) {
            const data: Record<string, string> = {};
            const timeHandle = await event.$(".time");
            const teamHandle = await event.$(".event-name");
            const gg = await event.$('.game button[title="Yes"]');
            const ng = await event.$('.game button[title="No"]');

            const text = await gg?.evaluate((el) => el.textContent.trim());
            if (text) {
              data.time = await timeHandle?.evaluate((el) =>
                el.textContent.trim()
              );
              const teamTexts = await teamHandle?.evaluate((el) =>
                el.textContent.split(" - ").filter((el) => el)
              );
              data.home = teamTexts[0];
              data.away = teamTexts[1];
              data.gg = text;
              data.ng = await ng?.evaluate((el) => el.textContent.trim());
              leagueData[leagueText].push(data);
            }
          }

          break;
        }
      }
      countryData[countryText.replace(/\d+$/, "")] = leagueData;
      console.log(leagues.length, leagueData, "leaqgues");
      yield countryData;
      // break
    }

    return countryData;
  }
  //   await page.waitForSelector(".menu-list");
  //   await page.click('[title="UEFA EURO 2024 - Qualification"]');
  //   await page.waitForSelector(".main-content tbody");
  //   const finalRes: Record<string, any> = {};
  //   const trs = await page.$$("tbody tr");

  //   console.log(finalRes, "Final Res");
}
