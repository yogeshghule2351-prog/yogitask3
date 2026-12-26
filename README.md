# Live Weather Dashboard with Fetch API (Project 04)

A responsive weather web app built with semantic HTML, CSS, and vanilla JavaScript using the free, keyless [Open-Meteo](https://open-meteo.com/) Geocoding and Forecast APIs.

## Features
- **Live city search** using `fetch` and `async/await` (only triggers on submit or quick-city click, never on every keypress).
- **Current conditions card** showing temperature, feels like, humidity, wind speed, today's high/low range, crisp inline SVG weather icons, and emoji-free condition labels (`Clear`, `Cloudy`, `Rain`, `Fog`, `Drizzle`, `Snow`, `Storm`).
- **5-day forecast grid** with dates formatted via `toLocaleDateString`, daily highs/lows, and weather icons.
- **°C / °F toggle** that converts values client-side without extra API calls.
- **XSS-safe DOM injection** using `document.createElement` and `textContent` (no `innerHTML`).
- **Last-city persistence** using `localStorage` wrapped in `try/catch`.

## How Errors and States Are Handled
1. **Empty Input Validation:** Before any network request is made, `searchWeather()` trims the input and rejects empty or whitespace-only queries with a friendly inline message (`"Please enter a city name before searching."`).
2. **Loading & Duplicate-Request Protection:** While requests are in flight, the status banner switches to a loading state with a spinner and the Search button is disabled so users cannot spam requests.
3. **Network Errors:** Both `fetch()` calls in `findCity()` and `getWeather()` are wrapped in `try/catch` blocks to catch offline or connectivity failures and surface a clear `"Network problem..."` message.
4. **HTTP Status Checks:** Every response checks `if (!response.ok)` before calling `response.json()`, preventing silent JSON parsing crashes when an API returns a 4xx or 5xx error.
5. **Unknown Cities:** If the geocoding API returns an empty `results` list, `findCity()` throws a user-friendly `"City not found"` error that is displayed safely in the status area via `textContent`.
6. **URL Encoding & Safe Storage:** City queries are encoded with `encodeURIComponent()`, and `localStorage` access is wrapped in `try/catch` so restricted or private browser environments never break the app.

## Running Locally
1. Open this folder in VS Code and start **Live Server** on `index.html`.
2. Open Browser DevTools → **Network** to inspect the live Open-Meteo JSON responses.
3. Deploy easily by pushing the folder to GitHub and enabling **GitHub Pages**.
