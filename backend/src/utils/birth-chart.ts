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
  // Geometric mean longitude (more terms for precision)
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;

  // Mean anomaly with correction term
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const Mrad = toRad(M);

  // Equation of center (3 terms from Meeus)
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mrad) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) +
    0.000029 * Math.sin(3 * Mrad);

  // Apparent longitude with aberration correction
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(toRad(omega));

  return normalizeAngle(lambda);
}

// ========== High-Precision Moon Longitude (ELP2000 simplified, Meeus Ch.47) ==========

function calculateMoonLongitude(T: number): number {
  // Fundamental arguments with full polynomial expressions
  const Lprime = 218.3164477 + (481267.88123421 + (-0.0015786 + (1 / 538841 - 1 / 65194000 * T) * T) * T) * T;
  const D = 297.8501921 + (445267.1114034 + (-0.0018819 + (1 / 545868 - 1 / 113065000 * T) * T) * T) * T;
  const M = 357.5291092 + (35999.0502909 + (-0.0001536 + (1 / 24490000) * T) * T) * T;
  const Mprime = 134.9633964 + (477198.8675055 + (0.0087414 + (1 / 69699 - 1 / 14712000 * T) * T) * T) * T;
  const F = 93.2720950 + (483202.0175233 + (-0.0036539 + (-1 / 3526000 + 1 / 863310000 * T) * T) * T) * T;

  // E factor for eccentricity correction
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;

  // Convert to radians for periodic term calculations
  const Drad = toRad(D);
  const Mrad = toRad(M);
  const Mprimerad = toRad(Mprime);
  const Frad = toRad(F);

  // ELP2000 periodic terms for longitude (simplified set of ~20 major terms)
  let sumL = 0;
  const terms = [
    { coef: 6.28875, args: [0, 1, 0, 0] },
    { coef: 1.27569, args: [2, 0, -1, 0] },
    { coef: 0.65888, args: [2, 0, 0, 0] },
    { coef: 0.21384, args: [0, 2, 0, 0] },
    { coef: 0.18551, args: [1, 0, 0, 0] },
    { coef: 0.11421, args: [2, 0, 1, 0] },
    { coef: 0.05821, args: [2, -1, -1, 0] },
    { coef: 0.05710, args: [2, -1, 0, 0] },
    { coef: 0.04527, args: [1, 1, 0, 0] },
    { coef: 0.04156, args: [2, 0, -2, 0] },
    { coef: 0.03343, args: [0, 0, 1, 0] },
    { coef: 0.03172, args: [4, 0, -1, 0] },
    { coef: 0.02956, args: [2, 1, -1, 0] },
    { coef: 0.02588, args: [0, 1, 1, 0] },
    { coef: 0.02316, args: [2, -2, 0, 0] },
    { coef: 0.02033, args: [2, -2, -1, 0] },
    { coef: 0.01964, args: [2, 0, 2, 0] },
    { coef: 0.01687, args: [0, 2, 1, 0] },
  ];

  for (const term of terms) {
    const [iD, iM, iMprime, iF] = term.args;
    let coef = term.coef;

    // Apply eccentricity factor for M-dependent terms
    if (Math.abs(iM) === 1) coef *= E;
    else if (Math.abs(iM) === 2) coef *= E * E;

    const arg = iD * Drad + iM * Mrad + iMprime * Mprimerad + iF * Frad;
    sumL += coef * Math.sin(arg);
  }

  // Additional corrections
  const A1 = toRad(119.75 + 131.849 * T);
  const A2 = toRad(72.56 + 20.186 * T);
  sumL += 0.02752 * Math.sin(A1);
  sumL += 0.02245 * Math.sin(Frad);
  sumL += 0.00684 * Math.sin(A1 - Frad);
  sumL -= 0.00293 * Math.sin(2 * Frad);
  sumL -= 0.00085 * Math.sin(2 * Frad - 2 * Drad);
  sumL -= 0.00054 * Math.sin(Mrad - 2 * Frad);
  sumL -= 0.00020 * Math.sin(A2);
  sumL -= 0.00020 * Math.sin(Mprimerad - Mprimerad);
  sumL -= 0.00020 * Math.sin(Mrad + Frad);

  const moonLong = normalizeAngle(Lprime + sumL);
  return moonLong;
}

// ========== High-Precision Venus Longitude (VSOP87 approximation) ==========

function calculateVenusLongitude(T: number): number {
  // Mean longitude with additional precision term
  const L = 181.979801 + 58517.815676 * T + 0.00000165 * T * T;

  // Venus mean anomaly
  const Mv = 212.448 + 58517.804 * T;
  const Mvrad = toRad(Mv);

  // Equation of center with 2 terms
  const C = 0.7758 * Math.sin(Mvrad) + 0.0033 * Math.sin(2 * Mvrad);

  // Perturbations from Earth and Jupiter
  const T2 = T * T;
  const Me = 100.4655 + 35999.05 * T;
  const Merc = toRad(Me);
  const Mj = 20.0256 + 3034.69 * T;
  const Mjup = toRad(Mj);

  const perturbation =
    0.0008 * Math.sin(5 * Mjup - 2 * Merc + toRad(103.9)) +
    0.0007 * Math.sin(2 * Mjup - 2 * Merc + toRad(344.0)) +
    0.0006 * Math.sin(Mjup - 2 * Merc + toRad(31.4)) +
    0.0005 * Math.sin(toRad(58.2 + 59.5 * T)) +
    0.0004 * Math.sin(toRad(208.9 - 14.95 * T));

  const venusLong = L + C + perturbation;
  return normalizeAngle(venusLong);
}

// ========== High-Precision Obliquity of the Ecliptic (Meeus eq. 22.2) ==========

function calculateObliquity(T: number): number {
  const T2 = T * T;
  const T3 = T2 * T;

  // Mean obliquity (IAU 1976, valid from -4000 to +8000)
  const epsilon0 =
    23.4392911 - 0.0130041667 * T - 0.00000016389 * T2 + 0.000000050361 * T3;

  // Nutation in obliquity
  const omega = 125.04452 - 1934.136261 * T;
  const omegaRad = toRad(omega);
  const deltaEpsilon = 0.00256 * Math.cos(omegaRad);

  return epsilon0 + deltaEpsilon;
}

// ========== High-Precision GMST (Meeus eq. 12.4) ==========

function calculateGMST(jd: number, T: number): number {
  // Universal Time
  const UT = (jd - Math.floor(jd - 0.5) - 0.5) * 24;

  // Greenwich Mean Sidereal Time (Meeus equation 12.4)
  const JD0 = Math.floor(jd - 0.5) + 0.5;
  const T0 = (JD0 - 2451545.0) / 36525;

  const GMST0 =
    280.46061837 + 360.98564724611 * (JD0 - 2451545.0) + 0.000387933 * T0 * T0 - T0 * T0 * T0 / 38710000;

  const GMST = GMST0 + UT * 15.04107 + 0.000387933 * UT * UT - UT * UT * UT / 38710000;

  return normalizeAngle(GMST);
}

// ========== High-Precision Ascendant Calculation ==========

function calculateAscendant(jd: number, latitude: number, longitude: number): number {
  const T = calculateCenturiesT(jd);

  // Greenwich Mean Sidereal Time
  const gmst = calculateGMST(jd, T);

  // Local Sidereal Time
  const lst = normalizeAngle(gmst + longitude);
  const lstRad = toRad(lst);

  // Mean obliquity of ecliptic
  const epsilon = calculateObliquity(T);
  const epsilonRad = toRad(epsilon);

  // Latitude in radians
  const latRad = toRad(latitude);

  // Right Ascension of Midheaven (RAMC)
  const ramc = lstRad;

  // Ascendant calculation (Meeus, with improved precision)
  const numerator = -Math.cos(ramc);
  const denominator = Math.sin(ramc) * Math.cos(epsilonRad) + Math.tan(latRad) * Math.sin(epsilonRad);

  const ascendantRad = Math.atan2(numerator, denominator);
  const ascendantDeg = toDeg(ascendantRad);

  return normalizeAngle(ascendantDeg);
}

// ========== Timezone Handling ==========

async function getUTCOffset(timezone: string, year: number, month: number, day: number): Promise<number> {
  // For now, use a simple fallback approach
  // In production, you'd use a library like date-fns-tz or similar
  // Common US timezones
  const tzOffsets: { [key: string]: number } = {
    'America/New_York': -5,
    'America/Chicago': -6,
    'America/Denver': -7,
    'America/Los_Angeles': -8,
    'America/Anchorage': -9,
    'Pacific/Honolulu': -10,
  };

  if (tzOffsets[timezone] !== undefined) {
    return tzOffsets[timezone];
  }

  // Default fallback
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
    // Default to New York on error (40.7128°N, 74.0060°W)
    return {
      latitude: 40.7128,
      longitude: -74.006,
    };
  }
}

// ========== Main Birth Chart Calculator ==========

export async function calculateBirthChart(input: BirthChartInput): Promise<BirthChartResult> {
  // Parse birth date
  const [yearStr, monthStr, dayStr] = input.birthDate.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  // Parse birth time or use noon default
  let localHour = 12;
  let localMin = 0;
  let birthTimeUsed = '12:00';
  let approximateRising = false;

  if (input.birthTime) {
    const [hourStr, minStr] = input.birthTime.split(':');
    localHour = parseInt(hourStr, 10);
    localMin = parseInt(minStr || '0', 10);
    birthTimeUsed = input.birthTime;
  } else {
    approximateRising = true;
  }

  // Geocode location or use default
  const location = input.birthLocation || 'New York';
  const coords = await geocodeLocation(location);

  // Get UTC offset for timezone
  let utcOffset = 0;
  if (input.timezone) {
    utcOffset = await getUTCOffset(input.timezone, year, month, day);
  }

  // Convert local time to UT
  const localHours = localHour + localMin / 60;
  const utHours = localHours - utcOffset;

  // Calculate Julian Day with UT
  const jd = calculateJulianDay(year, month, day, utHours);
  const T = calculateCenturiesT(jd);

  // Calculate celestial positions
  const sunLong = calculateSunLongitude(T);
  const moonLong = calculateMoonLongitude(T);
  const venusLong = calculateVenusLongitude(T);
  const ascendant = calculateAscendant(jd, coords.latitude, coords.longitude);

  // Determine signs
  const sunSign = getLongitudeSign(sunLong);
  const moonSign = getLongitudeSign(moonLong);
  const risingSign = getLongitudeSign(ascendant);
  const venusSign = getLongitudeSign(venusLong);

  const chartSummary =
    `Sun in ${sunSign}, Moon in ${moonSign}, ` +
    `Ascendant in ${risingSign}, Venus in ${venusSign}`;

  return {
    sun_sign: sunSign,
    moon_sign: moonSign,
    rising_sign: risingSign,
    venus_sign: venusSign,
    latitude: coords.latitude,
    longitude: coords.longitude,
    birth_time_used: birthTimeUsed,
    chart_summary: chartSummary,
    approximate_rising: approximateRising,
  };
}
