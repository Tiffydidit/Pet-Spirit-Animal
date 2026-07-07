export interface BirthChartInput {
  birthDate: string;      // YYYY-MM-DD
  birthTime?: string;     // HH:MM (optional, defaults to 12:00 noon)
  birthLocation?: string; // city name (optional, defaults to New York)
  timezone?: string;      // IANA timezone (e.g., "America/New_York", optional)
}

export interface BirthChartResult {
  sun_sign: string;
  moon_sign: string;
  rising_sign: string;
  venus_sign: string;
  latitude: number;
  longitude: number;
  birth_time_used: string;
  chart_summary: string;
  approximate_rising: boolean;
}

const SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
];

// ========== Helper Functions ==========

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

function getLongitudeSign(longitude: number): string {
  const normalized = normalizeAngle(longitude);
  const signIndex = Math.floor(normalized / 30);
  return SIGNS[Math.min(signIndex, 11)];
}

// ========== Julian Day Calculation (Meeus Ch.7) ==========

function calculateJulianDay(year: number, month: number, day: number, ut: number): number {
  let y = year;
  let m = month;

  if (m <= 2) {
    y -= 1;
    m += 12;
  }

  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);

  const JD = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
  return JD + ut / 24;
}

function calculateCenturiesT(jd: number): number {
  return (jd - 2451545.0) / 36525;
}

// ========== High-Precision Sun Longitude (Meeus Ch.25) ==========

function calculateSunLongitude(T: number): number {
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const Mrad = toRad(M);

  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mrad) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) +
    0.000029 * Math.sin(3 * Mrad);

  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(toRad(omega));

  return normalizeAngle(lambda);
}

// ========== High-Precision Moon Longitude (Meeus Ch.47, full Table 47.A) ==========

function calculateMoonLongitude(T: number): number {
  // Fundamental arguments (Meeus Ch.47)
  const Lprime = normalizeAngle(218.3164477 + (481267.88123421 + (-0.0015786 + (1 / 538841 - T / 65194000) * T) * T) * T);
  const D      = normalizeAngle(297.8501921 + (445267.1114034  + (-0.0018819 + (1 / 545868  - T / 113065000) * T) * T) * T);
  const M      = normalizeAngle(357.5291092 + (35999.0502909   + (-0.0001536 + T / 24490000) * T) * T);
  const Mprime = normalizeAngle(134.9633964 + (477198.8675055  + (0.0087414  + (1 / 69699   - T / 14712000) * T) * T) * T);
  const F      = normalizeAngle(93.2720950  + (483202.0175233  + (-0.0036539 + (-1 / 3526000 + T / 863310000) * T) * T) * T);

  const E  = 1 - 0.002516 * T - 0.0000074 * T * T;
  const E2 = E * E;

  const Drad      = toRad(D);
  const Mrad      = toRad(M);
  const Mprimerad = toRad(Mprime);
  const Frad      = toRad(F);

  // Full Table 47.A — 60 longitude terms (Σl in units of 0.000001°)
  // Columns: D, M, M', F, Σl coefficient
  const lonTerms: [number, number, number, number, number][] = [
    [ 0,  0,  1,  0,  6288774],
    [ 2,  0, -1,  0,  1274027],
    [ 2,  0,  0,  0,   658314],
    [ 0,  0,  2,  0,   213618],
    [ 0,  1,  0,  0,  -185116],
    [ 0,  0,  0,  2,  -114332],
    [ 2,  0, -2,  0,    58793],
    [ 2, -1, -1,  0,    57066],
    [ 2,  0,  1,  0,    53322],
    [ 2, -1,  0,  0,    45758],
    [ 0,  1, -1,  0,   -40923],
    [ 1,  0,  0,  0,   -34720],
    [ 0,  1,  1,  0,   -30383],
    [ 2,  0,  0, -2,    15327],
    [ 0,  0,  1,  2,   -12528],
    [ 0,  0,  1, -2,    10980],
    [ 4,  0, -1,  0,    10675],
    [ 0,  0,  3,  0,    10034],
    [ 4,  0, -2,  0,     8548],
    [ 2,  1, -1,  0,    -7888],
    [ 2,  1,  0,  0,    -6766],
    [ 1,  0, -1,  0,    -5163],
    [ 1,  1,  0,  0,     4987],
    [ 2, -1,  1,  0,     4036],
    [ 2,  0,  2,  0,     3994],
    [ 4,  0,  0,  0,     3861],
    [ 2,  0, -3,  0,     3665],
    [ 0,  1, -2,  0,    -2689],
    [ 2,  0, -1,  2,    -2602],
    [ 2, -1, -2,  0,     2390],
    [ 1,  0,  1,  0,    -2348],
    [ 2, -2,  0,  0,     2236],
    [ 0,  1,  2,  0,    -2120],
    [ 0,  2,  0,  0,    -2069],
    [ 2, -2, -1,  0,     2048],
    [ 2,  0,  1, -2,    -1773],
    [ 2,  0,  0,  2,    -1595],
    [ 4, -1, -1,  0,     1215],
    [ 0,  0,  2,  2,    -1110],
    [ 3,  0, -1,  0,     -892],
    [ 2,  1,  1,  0,     -810],
    [ 4, -1, -2,  0,      759],
    [ 0,  2, -1,  0,     -713],
    [ 2,  2, -1,  0,     -700],
    [ 2,  1, -2,  0,      691],
    [ 2, -1,  0, -2,      596],
    [ 4,  0,  1,  0,      549],
    [ 0,  0,  4,  0,      537],
    [ 4, -1,  0,  0,      520],
    [ 1,  0, -2,  0,     -487],
    [ 2,  1,  0, -2,     -399],
    [ 0,  0,  2, -2,     -381],
    [ 1,  1,  1,  0,      351],
    [ 3,  0, -2,  0,     -340],
    [ 4,  0, -3,  0,      330],
    [ 2, -1,  2,  0,      327],
    [ 0,  2,  1,  0,     -323],
    [ 1,  1, -1,  0,      299],
    [ 2,  0,  3,  0,      294],
    [ 2,  0, -1, -2,        0],
  ];

  let sumL = 0;
  for (const [iD, iM, iMp, iF, coef] of lonTerms) {
    let c = coef;
    if (Math.abs(iM) === 1) c *= E;
    else if (Math.abs(iM) === 2) c *= E2;
    const arg = iD * Drad + iM * Mrad + iMp * Mprimerad + iF * Frad;
    sumL += c * Math.sin(arg);
  }

  // Additional corrections (Meeus §47, in units of 0.000001°)
  const A1 = toRad(normalizeAngle(119.75 + 131.849 * T));
  const A2 = toRad(normalizeAngle(53.09  + 479264.290 * T));
  const A3 = toRad(normalizeAngle(313.45 + 481266.484 * T));
  const LprimeRad = toRad(Lprime);

  sumL += 3958 * Math.sin(A1);
  sumL += 1962 * Math.sin(LprimeRad - Frad);
  sumL +=  318 * Math.sin(A2);

  // sumL is in 0.000001° — divide by 1e6 to get degrees
  const moonLong = normalizeAngle(Lprime + sumL / 1e6);
  return moonLong;
}

// ========== Venus Geocentric Longitude (VSOP87 heliocentric → geocentric) ==========

function calculateVenusLongitude(T: number, sunLong: number): number {
  // Venus heliocentric longitude (VSOP87 truncated)
  const Lv = 181.979801 + 58517.815676 * T + 0.00000165 * T * T;
  const Mv = 212.448 + 58517.804 * T;
  const Mvrad = toRad(Mv);

  // Equation of center
  const C = 0.7758 * Math.sin(Mvrad) + 0.0033 * Math.sin(2 * Mvrad);

  // Perturbations from Earth and Jupiter
  const Me  = 100.4655 + 35999.05 * T;
  const Mj  = 20.0256  + 3034.69  * T;
  const Merc = toRad(Me);
  const Mjup = toRad(Mj);

  const perturbation =
    0.0008 * Math.sin(5 * Mjup - 2 * Merc + toRad(103.9)) +
    0.0007 * Math.sin(2 * Mjup - 2 * Merc + toRad(344.0)) +
    0.0006 * Math.sin(    Mjup - 2 * Merc + toRad(31.4))  +
    0.0005 * Math.sin(toRad(58.2  +  59.5 * T))           +
    0.0004 * Math.sin(toRad(208.9 - 14.95 * T));

  const venusHelioLong = normalizeAngle(Lv + C + perturbation);

  // Earth heliocentric longitude = Sun apparent longitude + 180°
  const earthHelioLong = normalizeAngle(sunLong + 180);

  // Geocentric conversion using vector subtraction
  // Venus mean distance ≈ 0.723332 AU; Earth ≈ 1.0 AU
  const rv = 0.723332;
  const re = 1.0;

  const LvRad = toRad(venusHelioLong);
  const LeRad = toRad(earthHelioLong);

  const x = rv * Math.cos(LvRad) - re * Math.cos(LeRad);
  const y = rv * Math.sin(LvRad) - re * Math.sin(LeRad);

  const geocentricLong = toDeg(Math.atan2(y, x));
  return normalizeAngle(geocentricLong);
}

// ========== Obliquity of the Ecliptic (Meeus eq. 22.2) ==========

function calculateObliquity(T: number): number {
  const T2 = T * T;
  const T3 = T2 * T;
  const epsilon0 =
    23.4392911 - 0.0130041667 * T - 0.00000016389 * T2 + 0.000000050361 * T3;
  const omega = 125.04452 - 1934.136261 * T;
  const deltaEpsilon = 0.00256 * Math.cos(toRad(omega));
  return epsilon0 + deltaEpsilon;
}

// ========== GMST (Meeus eq. 12.4 — single formula with full JD) ==========

function calculateGMST(jd: number): number {
  // Meeus eq. 12.4: θ₀ = 280.46061837 + 360.98564724611*(JD−2451545) + 0.000387933*T² − T³/38710000
  // T here is Julian centuries from J2000 for the full JD (not JD0)
  const T = (jd - 2451545.0) / 36525;
  const GMST =
    280.46061837 +
    360.98564724611 * (jd - 2451545.0) +
    0.000387933 * T * T -
    (T * T * T) / 38710000;
  return normalizeAngle(GMST);
}

// ========== Ascendant Calculation ==========

function calculateAscendant(jd: number, latitude: number, longitude: number): number {
  const T = calculateCenturiesT(jd);

  const gmst = calculateGMST(jd);

  // Local Sidereal Time
  const lst    = normalizeAngle(gmst + longitude);
  const lstRad = toRad(lst);

  const epsilon    = calculateObliquity(T);
  const epsilonRad = toRad(epsilon);
  const latRad     = toRad(latitude);

  // Ascendant formula (Meeus)
  const numerator   = -Math.cos(lstRad);
  const denominator =  Math.sin(lstRad) * Math.cos(epsilonRad) + Math.tan(latRad) * Math.sin(epsilonRad);

  const ascendantDeg = toDeg(Math.atan2(numerator, denominator));
  return normalizeAngle(ascendantDeg);
}

// ========== Timezone Handling (Open-Meteo API with hardcoded fallback) ==========

async function getUTCOffset(
  timezone: string,
  year: number,
  month: number,
  day: number,
  latitude: number,
  longitude: number,
): Promise<number> {
  // Try Open-Meteo timezone API for exact offset including DST
  try {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${latitude}&longitude=${longitude}` +
      `&timezone=auto` +
      `&start_date=${dateStr}&end_date=${dateStr}` +
      `&hourly=temperature_2m`;

    const resp = await fetch(url);
    if (resp.ok) {
      const data = (await resp.json()) as any;
      if (typeof data.utc_offset_seconds === 'number') {
        return data.utc_offset_seconds / 3600;
      }
    }
  } catch {
    // fall through to table
  }

  // Hardcoded standard-time fallback (DST-aware for common US zones)
  // Determine if date is in DST for US zones (second Sunday March → first Sunday November)
  function isUSDST(y: number, mo: number, d: number): boolean {
    if (mo < 3 || mo > 11) return false;
    if (mo > 3 && mo < 11) return true;
    if (mo === 3) {
      // DST starts second Sunday of March
      const firstDay = new Date(y, 2, 1).getDay(); // 0=Sun
      const secondSunday = 8 + ((7 - firstDay) % 7);
      return d >= secondSunday;
    }
    // mo === 11: DST ends first Sunday of November
    const firstDay = new Date(y, 10, 1).getDay();
    const firstSunday = 1 + ((7 - firstDay) % 7);
    return d < firstSunday;
  }

  const dst = isUSDST(year, month, day);

  const tzOffsets: { [key: string]: number } = {
    'America/New_York':    dst ? -4 : -5,
    'America/Chicago':     dst ? -5 : -6,
    'America/Denver':      dst ? -6 : -7,
    'America/Los_Angeles': dst ? -7 : -8,
    'America/Anchorage':   dst ? -8 : -9,
    'Pacific/Honolulu':    -10,
    'America/Phoenix':     -7,
    'Europe/London':       dst ?  1 :  0,
    'Europe/Paris':        dst ?  2 :  1,
    'Europe/Berlin':       dst ?  2 :  1,
    'Asia/Tokyo':           9,
    'Asia/Shanghai':        8,
    'Asia/Kolkata':         5.5,
    'Australia/Sydney':    dst ? 11 : 10,
  };

  if (tzOffsets[timezone] !== undefined) {
    return tzOffsets[timezone];
  }

  return 0;
}

// ========== Geocoding ==========

async function geocodeLocation(location: string): Promise<{ latitude: number; longitude: number }> {
  try {
    const encoded = encodeURIComponent(location);
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encoded}&count=1&language=en&format=json`
    );

    if (!response.ok) {
      throw new Error(`Geocoding API error: ${response.status}`);
    }

    const data = (await response.json()) as any;

    if (data.results && data.results.length > 0) {
      const result = data.results[0];
      return {
        latitude: result.latitude,
        longitude: result.longitude,
      };
    }

    throw new Error('Location not found');
  } catch {
    return {
      latitude: 40.7128,
      longitude: -74.006,
    };
  }
}

// ========== Main Birth Chart Calculator ==========

export async function calculateBirthChart(input: BirthChartInput): Promise<BirthChartResult> {
  const [yearStr, monthStr, dayStr] = input.birthDate.split('-');
  const year  = parseInt(yearStr,  10);
  const month = parseInt(monthStr, 10);
  const day   = parseInt(dayStr,   10);

  let localHour = 12;
  let localMin  = 0;
  let birthTimeUsed    = '12:00';
  let approximateRising = false;

  if (input.birthTime) {
    const [hourStr, minStr] = input.birthTime.split(':');
    localHour = parseInt(hourStr, 10);
    localMin  = parseInt(minStr || '0', 10);
    birthTimeUsed = input.birthTime;
  } else {
    approximateRising = true;
  }

  const location = input.birthLocation || 'New York';
  const coords   = await geocodeLocation(location);

  let utcOffset = 0;
  if (input.timezone) {
    utcOffset = await getUTCOffset(input.timezone, year, month, day, coords.latitude, coords.longitude);
  }

  const localHours = localHour + localMin / 60;
  const utHours    = localHours - utcOffset;

  const jd = calculateJulianDay(year, month, day, utHours);
  const T  = calculateCenturiesT(jd);

  const sunLong   = calculateSunLongitude(T);
  const moonLong  = calculateMoonLongitude(T);
  const venusLong = calculateVenusLongitude(T, sunLong);
  const ascendant = calculateAscendant(jd, coords.latitude, coords.longitude);

  const sunSign    = getLongitudeSign(sunLong);
  const moonSign   = getLongitudeSign(moonLong);
  const risingSign = getLongitudeSign(ascendant);
  const venusSign  = getLongitudeSign(venusLong);

  const chartSummary =
    `Sun in ${sunSign}, Moon in ${moonSign}, ` +
    `Ascendant in ${risingSign}, Venus in ${venusSign}`;

  return {
    sun_sign:          sunSign,
    moon_sign:         moonSign,
    rising_sign:       risingSign,
    venus_sign:        venusSign,
    latitude:          coords.latitude,
    longitude:         coords.longitude,
    birth_time_used:   birthTimeUsed,
    chart_summary:     chartSummary,
    approximate_rising: approximateRising,
  };
}
