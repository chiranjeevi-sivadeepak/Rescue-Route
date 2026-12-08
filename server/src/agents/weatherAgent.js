import prisma from '../lib/prisma.js';

function computeWeatherRisk(precipitationMm, period) {
  const thresholds =
    period === '1h'
      ? [2.5, 7.5, 15]
      : period === '3h'
        ? [7.5, 22.5, 45]
        : [25, 60, 95];
  if (precipitationMm >= thresholds[2]) return 'SEVERE';
  if (precipitationMm >= thresholds[1]) return 'HIGH';
  if (precipitationMm >= thresholds[0]) return 'MODERATE';
  return 'LOW';
}

function buildWeatherAdvisory(regionName, precipitationMm, weatherRisk, condition) {
  return `${weatherRisk} WEATHER RISK (${regionName}): ${precipitationMm}mm precipitation; ${condition}.`;
}

async function fetchJson(url, source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`${source} returned HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Read current weather, fall back to Open-Meteo when configured OpenWeather is unavailable,
 * update the region risk, and persist the agent's observation.
 */
export async function runWeatherAgent(regionId = null) {
  const region = regionId
    ? await prisma.region.findUnique({ where: { id: regionId } })
    : await prisma.region.findFirst();

  if (!region) {
    throw new Error('No Region found in database');
  }

  const openWeatherKey = process.env.OPENWEATHER_API_KEY;
  const hasOpenWeatherKey = Boolean(
    openWeatherKey &&
      openWeatherKey.trim() &&
      !openWeatherKey.includes('your_openweather_api_key')
  );
  const providerErrors = [];
  let precipitationMm;
  let temperatureC;
  let condition;
  let weatherSource;
  let precipitationPeriod;

  if (hasOpenWeatherKey) {
    try {
      const url = `https://api.openweathermap.org/data/2.5/weather?lat=${region.centerLat}&lon=${region.centerLng}&appid=${openWeatherKey}&units=metric`;
      const data = await fetchJson(url, 'OpenWeather');
      if (!Number.isFinite(data.main?.temp)) {
        throw new Error('OpenWeather response is missing current temperature');
      }
      const oneHourPrecipitation = data.rain?.['1h'];
      const threeHourPrecipitation = data.rain?.['3h'];
      const currentPrecipitation =
        oneHourPrecipitation ?? threeHourPrecipitation ?? 0;
      if (!Number.isFinite(currentPrecipitation)) {
        throw new Error('OpenWeather response contains invalid precipitation');
      }
      precipitationMm = Number(
        currentPrecipitation.toFixed(1)
      );
      temperatureC = Number(data.main.temp.toFixed(1));
      condition = data.weather?.[0]?.description || 'Current conditions unavailable';
      weatherSource = 'openweathermap';
      precipitationPeriod =
        Number.isFinite(oneHourPrecipitation) ||
        !Number.isFinite(threeHourPrecipitation)
          ? '1h'
          : '3h';
    } catch (error) {
      providerErrors.push(`OpenWeather: ${error.message}`);
    }
  }

  if (!weatherSource) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${region.centerLat}&longitude=${region.centerLng}&current=temperature_2m,precipitation,rain&daily=precipitation_sum&timezone=auto&forecast_days=1`;
      const data = await fetchJson(url, 'Open-Meteo');
      const dailyPrecipitation = data.daily?.precipitation_sum?.[0];
      if (
        !Number.isFinite(data.current?.temperature_2m) ||
        !Number.isFinite(dailyPrecipitation)
      ) {
        throw new Error('Open-Meteo response is missing current weather values');
      }
      precipitationMm = Number(dailyPrecipitation.toFixed(1));
      temperatureC = Number(data.current.temperature_2m.toFixed(1));
      condition =
        precipitationMm >= 25
          ? 'Heavy precipitation forecast'
          : precipitationMm > 0
            ? 'Precipitation forecast'
            : 'No precipitation forecast';
      weatherSource = 'open-meteo';
      precipitationPeriod = '24h forecast';
    } catch (error) {
      providerErrors.push(`Open-Meteo: ${error.message}`);
      throw new Error(`Weather providers unavailable: ${providerErrors.join('; ')}`);
    }
  }

  const weatherRisk = computeWeatherRisk(precipitationMm, precipitationPeriod);
  const advisory = buildWeatherAdvisory(
    region.name,
    precipitationMm,
    weatherRisk,
    condition
  );

  const updatedRegion = await prisma.region.update({
    where: { id: region.id },
    data: {
      rainfallMm: precipitationMm,
      cropRisk: weatherRisk,
    },
  });

  await prisma.agentLog.create({
    data: {
      agent: 'weatherAgent',
      level: weatherRisk === 'SEVERE' || weatherRisk === 'HIGH' ? 'ALERT' : 'INFO',
      message: advisory,
      payload: {
        source: weatherSource,
        precipitationMm,
        precipitationPeriod,
        temperatureC,
        condition,
        weatherRisk,
      },
    },
  });

  return {
    region: updatedRegion,
    weatherSource,
    precipitationMm,
    precipitationPeriod,
    temperatureC,
    condition,
    weatherRisk,
  };
}
