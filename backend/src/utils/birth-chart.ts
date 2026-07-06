export interface BirthChartInput {
  birthDate: string;      // YYYY-MM-DD
  birthTime?: string;     // HH:MM (optional, defaults to 12:00 noon)
  birthLocation?: string; // city name (optional, defaults to New York)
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

function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function radiansToDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

function getLongitudeSign(longitude: number): string {
  const normalized = normalizeAngle(longitude);
  const signIndex = Math.floor(normalized / 30);
  return SIGNS[Math.min(signIndex, 11)];
}

function calculateJulianDay(year: number, month: number, day: number, ut: number): number {
  const a = Math.floor(7 * (year + Math.floor((month + 9) / 12)) / 4);
  const b = Math.floor(275 * month / 9);
  return 367 * year - a + b + day + 1721013.5 + ut / 24;
}

function calculateCenturiesT(jd: number): number {
  return (jd - 2451545.0) / 36525;
}

function calculateSunLongitude(T: number): number {
  const L0 = 280.46646 + 36000.76983 * T;
  const M = 357.52911 + 35999.05029 * T;
  const Mrad = degreesToRadians(M);

  const C =
    (1.914602 - 0.004817 * T) * Math.sin(Mrad) +
    0.019993 * Math.sin(2 * Mrad) +
    0.000289 * Math.sin(3 * Mrad);

  const sunLong = L0 + C;
  return normalizeAngle(sunLong);
}

function calculateMoonLongitude(T: number): number {
  const Lprime = 218.3165 + 481267.8813 * T;
  const D = 297.8502 + 445267.1142 * T;
  const M = 357.5291 + 35999.0503 * T;
  const Mprime = 134.9634 + 477198.8676 * T;
  const F = 93.2721 + 483202.1506 * T;

  const Dprime = degreesToRadians(D);
  const Mrad = degreesToRadians(M);
  const Mprimerad = degreesToRadians(Mprime);
  const Frad = degreesToRadians(F);

  const periodics =
    6.2887 * Math.sin(Mprimerad) +
    1.2740 * Math.sin(2 * Dprime - Mprimerad) +
    0.6583 * Math.sin(2 * Dprime) +
    0.2136 * Math.sin(2 * Mprimerad) +
    0.1856 * Math.sin(Mrad) +
    0.1143 * Math.sin(2 * Frad);

  const moonLong = Lprime + periodics;
  return normalizeAngle(moonLong);
}

function calculateVenusLongitude(T: number): number {
  const L = 181.979801 + 58517.815676 * T;
  const Mv = 212.448 + 58517.804 * T;
  const Mvrad = degreesToRadians(Mv);

  const Cv = 0.7758 * Math.sin(Mvrad);
  const venusLong = L + Cv;
  return normalizeAngle(venusLong);
}

function calculateObliquity(T: number): number {
  return 23.4393 - 0.013 * T;
}

function calculateGMST(T: number, ut: number): number {
  const T0 = Math.floor(T * 36525) / 36525;
  const gmst = 100.4606184 + 36000.77004 * T0 + ut * 15.04107;
  return normalizeAngle(gmst);
}

function calculateAscendant(T: number, ut: number, latitude: number): number {
  const gmst = calculateGMST(T, ut);
  const lstDegrees = gmst;
  const lstRad = degreesToRadians(lstDegrees);

  const obliquity = calculateObliquity(T);
  const obliquityRad = degreesToRadians(obliquity);
  const latRad = degreesToRadians(latitude);

  const ramc = lstRad;
  const ascendantRad = Math.atan2(
    -Math.cos(ramc),
    Math.sin(ramc) * Math.cos(obliquityRad) + Math.tan(latRad) * Math.sin(obliquityRad)
  );

  const ascendantDegrees = radiansToDegrees(ascendantRad);
  return normalizeAngle(ascendantDegrees);
}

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
    // Default to New York on error
    return {
      latitude: 40.7128,
      longitude: -74.006,
    };
  }
}

export async function calculateBirthChart(input: BirthChartInput): Promise<BirthChartResult> {
  // Parse birth date
  const [yearStr, monthStr, dayStr] = input.birthDate.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);

  // Parse birth time or use noon default
  let ut = 12;
  let birthTimeUsed = '12:00';
  let approximateRising = false;

  if (input.birthTime) {
    const [hourStr, minStr] = input.birthTime.split(':');
    const hour = parseInt(hourStr, 10);
    const min = parseInt(minStr || '0', 10);
    ut = hour + min / 60;
    birthTimeUsed = input.birthTime;
  } else {
    approximateRising = true;
  }

  // Geocode location or use New York default
  const location = input.birthLocation || 'New York';
  const coords = await geocodeLocation(location);

  // Calculate Julian Day
  const jd = calculateJulianDay(year, month, day, ut);
  const T = calculateCenturiesT(jd);

  // Calculate celestial positions
  const sunLong = calculateSunLongitude(T);
  const moonLong = calculateMoonLongitude(T);
  const venusLong = calculateVenusLongitude(T);
  const ascendant = calculateAscendant(T, ut, coords.latitude);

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
