import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import { from, combineLatest } from "rxjs";

import { getMBSoccerDataForBTS } from "./merrybet";
import { getBet9jaSoccerDataForBTS } from "./bet9ja";
import { writeLog } from "./helper";
import { config } from "dotenv";
import path from "path";

(async () => {
  // Launch the browser and open a new blank page;
  config({ path: path.resolve(__dirname, "../.env") });
  let mb = [];
  let bet = [];
  const browser1 = await puppeteer
    .use(StealthPlugin())
    .launch({ headless: "new", protocolTimeout: 1 * 60 * 60 * 1000 });
  const browser2 = await puppeteer
    .use(StealthPlugin())
    .launch({ headless: "new", protocolTimeout: 1 * 60 * 60 * 1000 });
  const bet9jaObservable = from(getBet9jaSoccerDataForBTS(browser2));
  const mbDataObservable = from(getMBSoccerDataForBTS(browser1));
  const combinedObs = combineLatest([mbDataObservable, bet9jaObservable]);
  combinedObs.subscribe({
    next: ([mbData, bet9jaData]) => {
      // writeLog([mbData, bet9jaData]);
      const [flattenMb, flattenBet9ja] = [
        flattenData(mbData),
        flattenData(bet9jaData),
      ];
      // console.log(flattenMb, flattenBet9ja, "Flatten Data");
      mb = flattenMb;
      bet = flattenBet9ja;
      for (const events of Object.values(
        generateMatch(flattenMb, flattenBet9ja)
      )) {
        console.log(
          events.filter((el) => el),
          "Events"
        );

        if (events.filter((el) => el).length < 2) return;
        const [maxgg, maxng] = findMax(events);
        const probability = 1 / maxgg.gg + 1 / maxng.ng;
        // writeLog([
        //   probability,
        //   convertGameToString(maxgg),
        //   convertGameToString(maxng),
        // ]);
        console.log(
          probability,
          convertGameToString(maxgg),
          convertGameToString(maxng),
          maxgg,
          maxng
        );
        if (probability < 1) {
          writeLog([
            "I have found one, this is the percentage profit I am going to get",
            probability,
          ]);
        }
      }
      writeLog(
        Object.values(generateMatch(flattenMb, flattenBet9ja))
          .map((events) => {
            if (events.filter((el) => el).length < 2) return null;
            const [maxgg, maxng] = findMax(events);
            const probability = 1 / maxgg.gg + 1 / maxng.ng;
            return [
              probability,
              convertGameToString(maxgg),
              convertGameToString(maxng),
            ];
          })
          .filter((el) => el)
      );
    },
    error: async (error) => {
      await browser1.close();
      await browser2.close();
      writeLog(error);
    },
    complete: async () => {
      writeLog([mb, bet]);

      await browser1.close();
      await browser2.close();
    },
  });
})();

function flattenData(data: any) {
  let result: any[] = [];
  for (const country in data) {
    for (const leagueText in data[country]) {
      result = result.concat(data[country][leagueText]);
    }
  }
  return result;
}

function generateMatch(...platforms) {
  const otherPlatforms = [...platforms];
  // console.log(otherPlatforms, "Both Platforms");
  const firstPlatform = otherPlatforms.shift() || [];
  const allEvent: Record<string, any[]> = {};
  for (const event of firstPlatform) {
    const str = convertGameToString(event);
    const gamesAcrossPlatform = [event];
    otherPlatforms.forEach((platformEvents) => {
      gamesAcrossPlatform.push(getGameInPlatform(platformEvents, event));
    });
    if (gamesAcrossPlatform.filter((el) => el).length > 1)
      allEvent[str] = gamesAcrossPlatform;
  }
  return allEvent;
}
function convertGameToString(game: any) {
  return `${game.time}|${game.home.toLowerCase()}|${game.away.toLowerCase()}`;
}

function getGameInPlatform(platformEvents: any[], eventComparingAgainst: any) {
  const isTheSame = (ev1: any, ev2: any) => {
    const regex = /\s(women|ladies)/i;
    if (ev1.time !== ev2.time) return false;
    if (
      ev1.home
        .replace(regex, "")
        .toLowerCase()
        .includes(ev2.home.replace(regex, "").toLowerCase()) ||
      ev2.home
        .replace(regex, "")
        .toLowerCase()
        .includes(ev1.home.replace(regex, "").toLowerCase()) ||
      ev1.away
        .replace(regex, "")
        .toLowerCase()
        .includes(ev2.away.replace(regex, "").toLowerCase()) ||
      ev2.away
        .replace(regex, "")
        .toLowerCase()
        .includes(ev1.away.replace(regex, "").toLowerCase())
    )
      return true;
    return false;
  };
  return platformEvents.find((ev) => isTheSame(ev, eventComparingAgainst));
}

function findMax(events: any[]) {
  let max = Math.max.apply(
    Math,
    events?.map((ev) => +ev?.gg || 0)
  );
  const maxgg = events.find((ev) => +ev?.gg === max);
  max = Math.max.apply(
    Math,
    events?.map((ev) => +ev?.ng || 0)
  );
  const maxng = events.find((ev) => +ev?.ng === max);
  return [maxgg || {}, maxng || {}] as const;
}
