// Today's weather for a place the person typed. From Open-Meteo: free for projects like this one, no key, and it never asks where you are.
import { PLACES, getJson } from './places.js';
const NAME = 'the weather service', KINDS = [[[0], 'clear sky'], [[1, 2], 'some clouds'], [[3], 'cloudy'], [[45, 48], 'fog'], [[51, 53, 55, 56, 57], 'drizzle'], [[61, 63, 65, 66, 67, 80, 81, 82], 'rain'], [[71, 73, 75, 77, 85, 86], 'snow'], [[95, 96, 99], 'thunderstorms']];
export const say = code => KINDS.find(([l]) => l.includes(code))?.[1] ?? 'mixed weather';
export async function places(text, opts) {
  const j = await getJson(`${PLACES.towns}/v1/search?name=${encodeURIComponent(text)}&count=5&language=en&format=json`, { name: NAME, ...opts });
  return (j.results ?? []).filter(r => Number.isFinite(r.latitude) && Number.isFinite(r.longitude)).map(r => ({ name: String(r.name).slice(0, 60), where: [r.admin1, r.country].filter(Boolean).join(', ').slice(0, 90), lat: Math.round(r.latitude * 100) / 100, lon: Math.round(r.longitude * 100) / 100 }));
}
/** { now, high, low, rain, word, unit } in the units people there use. */
export async function weather(city, country, opts) {
  const f = country === 'US', j = await getJson(`${PLACES.weather}/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1${f ? '&temperature_unit=fahrenheit' : ''}`, { name: NAME, ...opts });
  const d = j.daily, one = k => d?.[k]?.[0], n = [j.current?.temperature_2m, one('temperature_2m_max'), one('temperature_2m_min')]; if (!n.every(Number.isFinite)) throw Error('The weather service sent nothing useful.');
  return { now: Math.round(n[0]), high: Math.round(n[1]), low: Math.round(n[2]), rain: one('precipitation_probability_max') ?? null, word: say(one('weather_code')), sky: say(j.current.weather_code), unit: f ? '°F' : '°C' };
}
