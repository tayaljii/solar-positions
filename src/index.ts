export type Location = { latitude: number; longitude: number };

export type SunPosition = {
  azimuth: number;
  elevation: number;
  zenith: number;
  declination: number;
  equationOfTime: number;
};

export type SunTimes = {
  solarNoon: Date;
  sunrise: Date | null;
  sunset: Date | null;
  civilDawn: Date | null;
  civilDusk: Date | null;
  dayLengthMinutes: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const MINUTE = 60_000;
const DAY = 86_400_000;

function solarCoordinates(time: number) {
  const jd = time / DAY + 2440587.5;
  const t = (jd - 2451545) / 36525;

  const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);

  const c =
    Math.sin(rad(m)) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(rad(2 * m)) * (0.019993 - 0.000101 * t) +
    Math.sin(rad(3 * m)) * 0.000289;

  const omega = 125.04 - 1934.136 * t;
  const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(rad(omega));
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(rad(omega));

  const declination = deg(Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda))));

  const y = Math.tan(rad(eps / 2)) ** 2;
  const eot =
    4 *
    deg(
      y * Math.sin(2 * rad(l0)) -
        2 * e * Math.sin(rad(m)) +
        4 * e * y * Math.sin(rad(m)) * Math.cos(2 * rad(l0)) -
        0.5 * y * y * Math.sin(4 * rad(l0)) -
        1.25 * e * e * Math.sin(2 * rad(m))
    );

  return { declination, equationOfTime: eot };
}

function refraction(elevation: number): number {
  if (elevation > 85) return 0;
  const te = Math.tan(rad(elevation));
  let r: number;
  if (elevation > 5) r = 58.1 / te - 0.07 / te ** 3 + 0.000086 / te ** 5;
  else if (elevation > -0.575) r = 1735 + elevation * (-518.2 + elevation * (103.4 + elevation * (-12.79 + elevation * 0.711)));
  else r = -20.772 / te;
  return r / 3600;
}

export function sunPosition(date: Date, { latitude, longitude }: Location): SunPosition {
  const time = date.getTime();
  const { declination, equationOfTime } = solarCoordinates(time);

  const utcMinutes = ((time % DAY) + DAY) % DAY / MINUTE;
  const trueSolarTime = (((utcMinutes + equationOfTime + 4 * longitude) % 1440) + 1440) % 1440;
  const hourAngle = trueSolarTime / 4 < 0 ? trueSolarTime / 4 + 180 : trueSolarTime / 4 - 180;

  const lat = rad(latitude);
  const dec = rad(declination);
  const cosZenith = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(rad(hourAngle));
  const zenith = deg(Math.acos(Math.min(1, Math.max(-1, cosZenith))));

  const denom = Math.cos(lat) * Math.sin(rad(zenith));
  let azimuth: number;
  if (Math.abs(denom) < 1e-9) {
    azimuth = latitude > 0 ? 180 : 0;
  } else {
    const a = deg(Math.acos(Math.min(1, Math.max(-1, (Math.sin(lat) * Math.cos(rad(zenith)) - Math.sin(dec)) / denom))));
    azimuth = hourAngle > 0 ? (a + 180) % 360 : (540 - a) % 360;
  }

  const geometric = 90 - zenith;
  const elevation = geometric + refraction(geometric);

  return { azimuth, elevation, zenith: 90 - elevation, declination, equationOfTime };
}

function hourAngleFor(altitude: number, latitude: number, declination: number): number | null {
  const lat = rad(latitude);
  const dec = rad(declination);
  const cos = (Math.sin(rad(altitude)) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
  if (cos < -1 || cos > 1) return null;
  return deg(Math.acos(cos));
}

export function sunTimes(date: Date, { latitude, longitude }: Location): SunTimes {
  const localDay = Math.floor((date.getTime() + (longitude / 15) * 3_600_000) / DAY) * DAY;

  let noon = localDay + (720 - 4 * longitude) * MINUTE;
  noon = localDay + (720 - 4 * longitude - solarCoordinates(noon).equationOfTime) * MINUTE;

  const event = (altitude: number, sign: -1 | 1): Date | null => {
    let t = noon;
    for (let i = 0; i < 2; i++) {
      const { declination, equationOfTime } = solarCoordinates(t);
      const ha = hourAngleFor(altitude, latitude, declination);
      if (ha === null) return null;
      t = localDay + (720 - 4 * longitude - equationOfTime + sign * 4 * ha) * MINUTE;
    }
    return new Date(t);
  };

  const sunrise = event(-0.833, -1);
  const sunset = event(-0.833, 1);
  const { declination } = solarCoordinates(noon);
  const alwaysUp = sunrise === null && latitude * declination > 0;

  return {
    solarNoon: new Date(noon),
    sunrise,
    sunset,
    civilDawn: event(-6, -1),
    civilDusk: event(-6, 1),
    dayLengthMinutes: sunrise && sunset ? Math.round((sunset.getTime() - sunrise.getTime()) / MINUTE) : alwaysUp ? 1440 : 0,
  };
}

export function isDaylight(date: Date, location: Location): boolean {
  return sunPosition(date, location).elevation > -0.833;
}

export function clearSkyIrradiance(elevation: number): number {
  if (elevation <= 0) return 0;
  const airMass = 1 / (Math.sin(rad(elevation)) + 0.50572 * (elevation + 6.07995) ** -1.6364);
  return 1361 * 0.7 ** (airMass ** 0.678) * Math.sin(rad(elevation));
}

export function peakSunHours(date: Date, location: Location, stepMinutes = 10): number {
  const { solarNoon } = sunTimes(date, location);
  const start = solarNoon.getTime() - 12 * 3_600_000;
  let wh = 0;
  for (let t = start; t < start + DAY; t += stepMinutes * MINUTE) {
    wh += clearSkyIrradiance(sunPosition(new Date(t), location).elevation) * (stepMinutes / 60);
  }
  return Math.round((wh / 1000) * 100) / 100;
}

export function optimalTilt(latitude: number): number {
  const lat = Math.abs(latitude);
  return Math.round(lat <= 25 ? lat * 0.87 : lat * 0.76 + 3.1);
}

export function estimateDailyEnergy(capacityKw: number, sunHours: number, performanceRatio = 0.75): number {
  return Math.round(capacityKw * sunHours * performanceRatio * 100) / 100;
}
