// MISSION 2: look up your Star Wars character on SWAPI.
//
// page.js (your ID card) and droid.js (your droid) both call getCharacter(CHARACTER_ID).
// It returns exactly this shape (any "unknown" or "n/a" value becomes null):
//
// {
//   name:      string,                 // "Luke Skywalker"
//   height:    string | null,          // "172"       (cm)
//   mass:      string | null,          // "77"        (kg)
//   birthYear: string | null,          // "19BBY"
//   gender:    string | null,          // "male"
//   homeworld: {                       // or null if there is no homeworld
//     name, climate, terrain, population   // all strings or null
//   } | null,
//   films:     string[],               // up to 3 film titles
// }
//
// It never throws: on any failure it returns PLACEHOLDER.

// SWAPI's film ids, so you don't need a fetch per film.
const FILM_TITLES = {
  1: "A New Hope",
  2: "The Empire Strikes Back",
  3: "Return of the Jedi",
  4: "The Phantom Menace",
  5: "Attack of the Clones",
  6: "Revenge of the Sith",
};

// What the page shows until Mission 2 works. page.js shows a hint while isPlaceholder is true.
const PLACEHOLDER = {
  isPlaceholder: true,
  name: "Unknown Droid",
  height: null,
  mass: null,
  birthYear: null,
  gender: null,
  homeworld: null,
  films: [],
};

// SWAPI data never changes, so Cloudflare can cache every response for 24 hours.
const CACHE = { cf: { cacheTtl: 86400, cacheEverything: true } };

// Each SWAPI request gets at most this long, so the droid still answers within its 8 s budget.
const FETCH_TIMEOUT_MS = 2500;

const SWAPI_HOSTS = new Set(["swapi.dev", "swapi.info"]);

// GET a URL and return its JSON, or null on any failure (bad status, timeout, bad JSON).
async function fetchJson(url) {
  try {
    const res = await fetch(url, { ...CACHE, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) {
      console.log("SWAPI request failed:", url, res.status);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.log("SWAPI request failed:", url, err.message);
    return null;
  }
}

// Only follow links that point at SWAPI over https (never fetch a URL you don't trust).
function isSwapiUrl(value) {
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === "https:" && SWAPI_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

// SWAPI says "unknown" or "n/a" when it doesn't know: turn those (and empty values) into null.
function clean(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  const lower = text.toLowerCase();
  return text === "" || lower === "unknown" || lower === "n/a" ? null : text;
}

// ".../films/4/" -> "The Phantom Menace"
function filmTitle(url) {
  const id = String(url).match(/(\d+)\/?$/)?.[1];
  return FILM_TITLES[id];
}

async function getPlanet(url) {
  if (!isSwapiUrl(url)) return null;
  const planet = await fetchJson(url);
  if (!planet) return null;
  return {
    name: clean(planet.name),
    climate: clean(planet.climate),
    terrain: clean(planet.terrain),
    population: clean(planet.population),
  };
}

export async function getCharacter(id) {
  try {
    const safeId = String(id ?? "").trim();
    if (!/^\d+$/.test(safeId)) return PLACEHOLDER;

    // swapi.dev first, swapi.info as the fallback
    let person = await fetchJson(`https://swapi.dev/api/people/${safeId}/`);
    if (!person?.name) person = await fetchJson(`https://swapi.info/api/people/${safeId}`);
    if (!person?.name) return PLACEHOLDER;

    const films = (Array.isArray(person.films) ? person.films : [])
      .map(filmTitle)
      .filter(Boolean)
      .slice(0, 3);

    return {
      name: String(person.name),
      height: clean(person.height),
      mass: clean(person.mass),
      birthYear: clean(person.birth_year),
      gender: clean(person.gender),
      homeworld: await getPlanet(person.homeworld),
      films,
    };
  } catch (err) {
    console.log("getCharacter failed:", err.message);
    return PLACEHOLDER;
  }
}
