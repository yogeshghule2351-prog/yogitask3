// Centralized API endpoints (Open-Meteo requires no API key)
const API_CONFIG = {
  geocodingBase: "https://geocoding-api.open-meteo.com/v1/search",
  forecastBase: "https://api.open-meteo.com/v1/forecast",
  lastCityKey: "weather_dashboard_last_city",
};

// WMO Weather Interpretation Codes -> text description, emoji-free label, and icon type
const WEATHER_CODES = {
  0: { label: "Clear", description: "Clear sky", icon: "sun" },
  1: { label: "Clear", description: "Mainly clear", icon: "sun" },
  2: { label: "Cloudy", description: "Partly cloudy", icon: "partly-cloudy" },
  3: { label: "Cloudy", description: "Overcast", icon: "cloud" },
  45: { label: "Fog", description: "Foggy", icon: "fog" },
  48: { label: "Fog", description: "Depositing rime fog", icon: "fog" },
  51: { label: "Drizzle", description: "Light drizzle", icon: "rain" },
  53: { label: "Drizzle", description: "Moderate drizzle", icon: "rain" },
  55: { label: "Drizzle", description: "Dense drizzle", icon: "rain" },
  56: { label: "Drizzle", description: "Light freezing drizzle", icon: "rain" },
  57: { label: "Drizzle", description: "Dense freezing drizzle", icon: "rain" },
  61: { label: "Rain", description: "Slight rain", icon: "rain" },
  63: { label: "Rain", description: "Moderate rain", icon: "rain" },
  65: { label: "Rain", description: "Heavy rain", icon: "rain" },
  66: { label: "Rain", description: "Light freezing rain", icon: "rain" },
  67: { label: "Rain", description: "Heavy freezing rain", icon: "rain" },
  71: { label: "Snow", description: "Slight snowfall", icon: "snow" },
  73: { label: "Snow", description: "Moderate snowfall", icon: "snow" },
  75: { label: "Snow", description: "Heavy snowfall", icon: "snow" },
  77: { label: "Snow", description: "Snow grains", icon: "snow" },
  80: { label: "Rain", description: "Slight rain showers", icon: "rain" },
  81: { label: "Rain", description: "Moderate rain showers", icon: "rain" },
  82: { label: "Rain", description: "Violent rain showers", icon: "rain" },
  85: { label: "Snow", description: "Slight snow showers", icon: "snow" },
  86: { label: "Snow", description: "Heavy snow showers", icon: "snow" },
  95: { label: "Storm", description: "Thunderstorm", icon: "storm" },
  96: { label: "Storm", description: "Thunderstorm with slight hail", icon: "storm" },
  99: { label: "Storm", description: "Thunderstorm with heavy hail", icon: "storm" },
};

// Application state
let currentUnit = "C";
let lastLoadedData = null;
let isLoading = false;

// DOM references
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const quickCities = document.getElementById("quick-cities");
const statusArea = document.getElementById("status-area");
const currentWeatherEl = document.getElementById("current-weather");
const forecastSection = document.getElementById("forecast-section");
const forecastGrid = document.getElementById("forecast-grid");
const forecastTz = document.getElementById("forecast-tz");
const unitButtons = document.querySelectorAll(".unit-btn");

function getWeatherMeta(code) {
  return WEATHER_CODES[code] || { label: "Unknown", description: "Conditions unavailable", icon: "cloud" };
}

function formatTemp(celsius) {
  if (typeof celsius !== "number" || Number.isNaN(celsius)) return "--";
  const value = currentUnit === "F" ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(value)}°${currentUnit}`;
}

function saveLastCity(cityName) {
  try {
    window.localStorage.setItem(API_CONFIG.lastCityKey, cityName);
  } catch (error) {
    // Ignore storage quota or sandbox restrictions
  }
}

function loadLastCity() {
  try {
    return window.localStorage.getItem(API_CONFIG.lastCityKey) || "";
  } catch (error) {
    return "";
  }
}

/**
 * Updates the status banner cleanly without innerHTML.
 */
function setStatus(type, message) {
  statusArea.textContent = "";
  statusArea.className = `status-area is-${type}`;

  if (type === "loading") {
    const spinner = document.createElement("span");
    spinner.className = "spinner";
    spinner.setAttribute("aria-hidden", "true");
    statusArea.appendChild(spinner);
  }

  const textSpan = document.createElement("span");
  textSpan.textContent = message;
  statusArea.appendChild(textSpan);
}

/**
 * Builds crisp inline SVG weather icons using DOM APIs (no innerHTML).
 */
function createWeatherIcon(iconType, sizeClass) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  let tone = "";
  if (iconType === "cloud" || iconType === "fog" || iconType === "partly-cloudy") tone = "tone-cloud";
  if (iconType === "rain" || iconType === "snow") tone = "tone-rain";
  if (iconType === "storm") tone = "tone-storm";
  svg.setAttribute("class", `${sizeClass} ${tone}`.trim());

  const addEl = (tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key, val]) => el.setAttribute(key, val));
    svg.appendChild(el);
  };

  if (iconType === "sun") {
    addEl("circle", { cx: "12", cy: "12", r: "4" });
    addEl("path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" });
  } else if (iconType === "partly-cloudy") {
    addEl("path", { d: "M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.95 11.65a4 4 0 0 0-5.6-3.4" });
    addEl("path", { d: "M17.5 19H9a5 5 0 1 1 1.5-9.77 4 4 0 0 1 7 2.77A3.5 3.5 0 0 1 17.5 19Z" });
  } else if (iconType === "fog") {
    addEl("path", { d: "M4 14h16M4 18h12M6 10h12a3.5 3.5 0 0 0-1-6.85A5 5 0 0 0 7.2 5.5" });
  } else if (iconType === "rain") {
    addEl("path", { d: "M17.5 15H7a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 18.4 8.5 3.5 3.5 0 0 1 17.5 15Z" });
    addEl("path", { d: "M8 19v2M12 19v2M16 19v2" });
  } else if (iconType === "snow") {
    addEl("path", { d: "M17.5 15H7a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 18.4 8.5 3.5 3.5 0 0 1 17.5 15Z" });
    addEl("circle", { cx: "8.5", cy: "19.5", r: "0.9", fill: "currentColor" });
    addEl("circle", { cx: "12.5", cy: "20.5", r: "0.9", fill: "currentColor" });
    addEl("circle", { cx: "16.5", cy: "19.5", r: "0.9", fill: "currentColor" });
  } else if (iconType === "storm") {
    addEl("path", { d: "M17.5 14H7a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 18.4 7.5 3.5 3.5 0 0 1 17.5 14Z" });
    addEl("path", { d: "M13 14l-2 4h3l-2 4" });
  } else {
    addEl("path", { d: "M17.5 19H7a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 11.5 3.75 3.75 0 0 1 17.5 19Z" });
  }

  return svg;
}

/**
 * Step 3: Look up city coordinates via Open-Meteo Geocoding API.
 */
async function findCity(name) {
  const url = `${API_CONFIG.geocodingBase}?count=1&language=en&format=json&name=${encodeURIComponent(name)}`;
  let response;
  try {
    response = await fetch(url);
  } catch (networkErr) {
    throw new Error("Network problem: unable to reach the geocoding service. Check your connection and try again.");
  }

  if (!response.ok) {
    throw new Error(`The city search service returned an error (${response.status}). Please try again.`);
  }

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error(`City not found: "${name}". Please check the spelling and try another city.`);
  }

  const match = data.results[0];
  return {
    name: match.name,
    region: match.admin1 || "",
    country: match.country || "",
    lat: match.latitude,
    lon: match.longitude,
  };
}

/**
 * Step 4: Fetch current weather and 5-day forecast for given coordinates.
 */
async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    forecast_days: "5",
    timezone: "auto",
  });

  const url = `${API_CONFIG.forecastBase}?${params.toString()}`;
  let response;
  try {
    response = await fetch(url);
  } catch (networkErr) {
    throw new Error("Network problem: unable to load weather data. Check your internet connection and try again.");
  }

  if (!response.ok) {
    throw new Error(`Could not load the weather forecast (${response.status}). Please try again.`);
  }

  return response.json();
}

/**
 * Step 6: Render current conditions and 5-day forecast using textContent.
 */
function renderDashboard(city, weather) {
  const current = weather.current;
  const daily = weather.daily;
  const currentMeta = getWeatherMeta(current.weather_code);

  // Build Current Weather Card
  currentWeatherEl.textContent = "";

  const primaryCol = document.createElement("div");
  primaryCol.className = "current-primary";

  const locationRow = document.createElement("div");
  locationRow.className = "location-row";

  const cityHeading = document.createElement("h2");
  cityHeading.className = "city-title";
  cityHeading.textContent = city.name;

  const badge = document.createElement("span");
  badge.className = "condition-pill";
  badge.textContent = currentMeta.label;

  locationRow.append(cityHeading, badge);

  const locationMeta = document.createElement("p");
  locationMeta.className = "location-meta";
  const placeParts = [city.region, city.country].filter(Boolean);
  locationMeta.textContent = placeParts.length > 0 ? placeParts.join(", ") : `${city.lat.toFixed(2)}, ${city.lon.toFixed(2)}`;

  const tempHero = document.createElement("div");
  tempHero.className = "temp-hero";

  const iconEl = createWeatherIcon(currentMeta.icon, "weather-icon-lg");

  const tempWrap = document.createElement("div");
  const tempValue = document.createElement("div");
  tempValue.className = "temp-value";
  tempValue.textContent = formatTemp(current.temperature_2m);

  const descEl = document.createElement("p");
  descEl.className = "condition-desc";
  descEl.textContent = currentMeta.description;

  tempWrap.append(tempValue, descEl);
  tempHero.append(iconEl, tempWrap);
  primaryCol.append(locationRow, locationMeta, tempHero);

  // Secondary Metrics Grid
  const metricsCol = document.createElement("div");
  metricsCol.className = "current-metrics";

  const metrics = [
    { label: "Feels Like", value: formatTemp(current.apparent_temperature) },
    { label: "Humidity", value: `${Math.round(current.relative_humidity_2m)}%` },
    { label: "Wind Speed", value: `${Math.round(current.wind_speed_10m)} km/h` },
    {
      label: "Today's Range",
      value: `${formatTemp(daily.temperature_2m_min[0])} / ${formatTemp(daily.temperature_2m_max[0])}`,
    },
  ];

  metrics.forEach((metric) => {
    const box = document.createElement("div");
    box.className = "metric-box";

    const label = document.createElement("span");
    label.className = "metric-label";
    label.textContent = metric.label;

    const val = document.createElement("span");
    val.className = "metric-value";
    val.textContent = metric.value;

    box.append(label, val);
    metricsCol.appendChild(box);
  });

  currentWeatherEl.append(primaryCol, metricsCol);
  currentWeatherEl.hidden = false;

  // Build 5-Day Forecast Cards
  forecastGrid.textContent = "";
  forecastTz.textContent = weather.timezone ? `Local timezone: ${weather.timezone}` : "";

  const dayCount = Math.min(5, daily.time.length);
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < dayCount; i += 1) {
    const dateObj = new Date(`${daily.time[i]}T00:00:00`);
    const dayName = i === 0
      ? "Today"
      : dateObj.toLocaleDateString(undefined, { weekday: "short" });
    const formattedDate = dateObj.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });

    const dayMeta = getWeatherMeta(daily.weather_code[i]);

    const card = document.createElement("article");
    card.className = "forecast-card";

    const headerGroup = document.createElement("div");
    const dayEl = document.createElement("p");
    dayEl.className = "forecast-day";
    dayEl.textContent = dayName;

    const dateEl = document.createElement("p");
    dateEl.className = "forecast-date";
    dateEl.textContent = formattedDate;
    headerGroup.append(dayEl, dateEl);

    const dayIcon = createWeatherIcon(dayMeta.icon, "weather-icon-sm");

    const dayLabel = document.createElement("span");
    dayLabel.className = "forecast-badge";
    dayLabel.textContent = dayMeta.label;

    const dayDesc = document.createElement("p");
    dayDesc.className = "forecast-desc";
    dayDesc.textContent = dayMeta.description;

    const temps = document.createElement("div");
    temps.className = "forecast-temps";

    const high = document.createElement("span");
    high.className = "temp-high";
    high.textContent = formatTemp(daily.temperature_2m_max[i]);

    const low = document.createElement("span");
    low.className = "temp-low";
    low.textContent = formatTemp(daily.temperature_2m_min[i]);

    temps.append(high, low);
    card.append(headerGroup, dayIcon, dayLabel, dayDesc, temps);
    fragment.appendChild(card);
  }

  forecastGrid.appendChild(fragment);
  forecastSection.hidden = false;
}

/**
 * Orchestrates input validation, loading state, API calls, and error handling.
 */
async function searchWeather(rawName) {
  if (isLoading) return;

  const query = rawName.trim();
  if (!query) {
    setStatus("error", "Please enter a city name before searching.");
    cityInput.focus();
    return;
  }

  isLoading = true;
  searchBtn.disabled = true;
  searchBtn.textContent = "Loading...";
  setStatus("loading", `Fetching live weather for "${query}"...`);

  try {
    const city = await findCity(query);
    const weather = await getWeather(city.lat, city.lon);

    lastLoadedData = { city, weather };
    saveLastCity(city.name);
    renderDashboard(city, weather);

    const updatedTime = new Date().toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
    setStatus("success", `Updated live weather for ${city.name}${city.country ? `, ${city.country}` : ""} at ${updatedTime}.`);
  } catch (err) {
    setStatus("error", err.message || "Something went wrong while fetching weather data.");
  } finally {
    isLoading = false;
    searchBtn.disabled = false;
    searchBtn.textContent = "Search";
  }
}

// Form submission (click Search or press Enter)
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  searchWeather(cityInput.value);
});

// Quick-pick city chips
quickCities.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip-btn");
  if (!chip || isLoading) return;
  const selectedCity = chip.dataset.city;
  cityInput.value = selectedCity;
  searchWeather(selectedCity);
});

// Temperature unit toggle (°C / °F)
unitButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextUnit = btn.dataset.unit;
    if (!nextUnit || nextUnit === currentUnit) return;

    currentUnit = nextUnit;
    unitButtons.forEach((b) => {
      const active = b.dataset.unit === currentUnit;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });

    if (lastLoadedData) {
      renderDashboard(lastLoadedData.city, lastLoadedData.weather);
    }
  });
});

// Startup: restore last searched city from localStorage if available
const savedCity = loadLastCity();
if (savedCity) {
  cityInput.value = savedCity;
  searchWeather(savedCity);
} else {
  setStatus("idle", "Enter a city name above or pick a quick city to load live weather.");
}
