# solar-positions

Where the sun is, when it rises and sets, and roughly how much energy a solar panel can get, for any place on Earth.

Uses the NOAA solar position algorithm, so results agree with published sunrise and sunset tables to within a minute or two. Zero dependencies.

Handy for solar installer websites and calculators, smart home automations, photography apps ("when is golden hour"), or anything that needs to know whether it's dark outside.

## Install

```bash
npm install solar-positions
```

## Usage

```ts
import {
  sunTimes,
  sunPosition,
  isDaylight,
  peakSunHours,
  optimalTilt,
  estimateDailyEnergy,
} from "solar-positions";

const delhi = { latitude: 28.6139, longitude: 77.209 };

sunTimes(new Date("2026-06-21"), delhi);
// { sunrise: 05:23 IST, sunset: 19:21 IST, solarNoon: 12:22 IST,
//   civilDawn, civilDusk, dayLengthMinutes: 838 }

sunPosition(new Date("2026-06-21T09:00:00+05:30"), delhi);
// { azimuth: 84.3, elevation: 44.5, zenith, declination, equationOfTime }

isDaylight(new Date(), delhi);   // true / false

const psh = peakSunHours(new Date("2026-04-15"), delhi); // ~6.5 clear-sky kWh/m² on flat ground
optimalTilt(delhi.latitude);    // 25 degrees, facing south
estimateDailyEnergy(3, psh);    // kWh a 3 kW system might make that day
```

All times are returned as `Date` objects (absolute instants), so format them in whichever timezone you like.

## API

| Function | |
| --- | --- |
| `sunPosition(date, location)` | Azimuth (0 = north, 90 = east) and elevation in degrees, corrected for refraction |
| `sunTimes(date, location)` | Sunrise, sunset, solar noon, civil dawn/dusk and day length. Sunrise/sunset are `null` during polar day or night |
| `isDaylight(date, location)` | Is the sun above the horizon |
| `clearSkyIrradiance(elevation)` | Clear-sky W/m² on flat ground for a sun elevation |
| `peakSunHours(date, location)` | That irradiance added up over the day |
| `optimalTilt(latitude)` | Rule of thumb fixed tilt for year-round output |
| `estimateDailyEnergy(kW, sunHours, performanceRatio)` | Rough daily kWh, with 0.75 for typical losses |

## Accuracy

Sun position is accurate to a fraction of a degree, and sunrise/sunset to about a minute between 1900 and 2100 (outside the polar circles). The energy numbers are clear-sky estimates: real output depends on clouds, dust, shade and the panels, so treat them as the upper end of what to expect, not a quote.

## Tests

```bash
npm install
npm test
```

The tests check Delhi's sunrise and sunset on both solstices against published times.

## License

MIT
