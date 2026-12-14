import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sunPosition,
  sunTimes,
  isDaylight,
  peakSunHours,
  optimalTilt,
  estimateDailyEnergy,
  clearSkyIrradiance,
} from "../dist/index.js";

const delhi = { latitude: 28.6139, longitude: 77.209 };
const IST = 5.5 * 3_600_000;

const ist = (d) => {
  const t = new Date(d.getTime() + IST);
  return `${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}`;
};
const minutesOf = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const near = (actual, expected, tolerance = 2) =>
  assert.ok(Math.abs(minutesOf(actual) - minutesOf(expected)) <= tolerance, `${actual} vs ${expected}`);

test("delhi sunrise and sunset match published times", () => {
  const june = sunTimes(new Date("2026-06-21T06:30:00Z"), delhi);
  near(ist(june.sunrise), "05:24");
  near(ist(june.sunset), "19:22");
  near(ist(june.solarNoon), "12:23");

  const dec = sunTimes(new Date("2026-12-21T06:30:00Z"), delhi);
  near(ist(dec.sunrise), "07:10");
  near(ist(dec.sunset), "17:29");
  assert.ok(dec.dayLengthMinutes > 610 && dec.dayLengthMinutes < 625);
});

test("sun is due south and high at solar noon near the equinox", () => {
  const { solarNoon } = sunTimes(new Date("2026-03-20T06:00:00Z"), delhi);
  const pos = sunPosition(solarNoon, delhi);
  assert.ok(Math.abs(pos.azimuth - 180) < 1, `azimuth ${pos.azimuth}`);
  assert.ok(Math.abs(pos.elevation - (90 - delhi.latitude)) < 1, `elevation ${pos.elevation}`);
});

test("morning sun is in the east, evening in the west", () => {
  const morning = sunPosition(new Date("2026-06-21T02:30:00Z"), delhi);
  const evening = sunPosition(new Date("2026-06-21T12:30:00Z"), delhi);
  assert.ok(morning.azimuth > 45 && morning.azimuth < 135);
  assert.ok(evening.azimuth > 225 && evening.azimuth < 315);
  assert.equal(isDaylight(new Date("2026-06-21T20:00:00Z"), delhi), false);
});

test("polar day and night", () => {
  const svalbard = { latitude: 78.2, longitude: 15.6 };
  const summer = sunTimes(new Date("2026-06-21T12:00:00Z"), svalbard);
  assert.equal(summer.sunrise, null);
  assert.equal(summer.dayLengthMinutes, 1440);
  assert.equal(sunTimes(new Date("2026-12-21T12:00:00Z"), svalbard).dayLengthMinutes, 0);
});

test("solar estimates are in a sensible range", () => {
  const psh = peakSunHours(new Date("2026-04-15T06:00:00Z"), delhi);
  assert.ok(psh > 6 && psh < 8.5, `peak sun hours ${psh}`);
  assert.equal(clearSkyIrradiance(-5), 0);
  assert.ok(clearSkyIrradiance(90) > 900);
  assert.equal(optimalTilt(28.6), 25);
  assert.equal(optimalTilt(-12), 10);
  assert.equal(estimateDailyEnergy(3, 5), 11.25);
});
