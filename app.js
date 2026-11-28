const INDIA_TIME_ZONE = "Asia/Kolkata";
const dateInput = document.querySelector("#journey-date");
const classInput = document.querySelector("#travel-class");
const originInput = document.querySelector("#origin");
const destinationInput = document.querySelector("#destination");
const stopoversInput = document.querySelector("#stopovers");
const tatkalTime = document.querySelector("#tatkal-time");
const tatkalCaption = document.querySelector("#tatkal-caption");
const countdown = document.querySelector("#countdown");
const reminderButton = document.querySelector("#reminder-button");
const reminderNote = document.querySelector("#reminder-note");
const ruleText = document.querySelector("#tatkal-rule-text");
const alternativesContent = document.querySelector("#alternatives-content");
const toast = document.querySelector("#toast");
const journeyForm = document.querySelector("#journey-form");
const clearJourneyButton = document.querySelector("#clear-journey");
const saveTripForm = document.querySelector("#save-trip-form");
const savedTripNameInput = document.querySelector("#saved-trip-name");
const savedTripsList = document.querySelector("#saved-trips-list");
const mapTrainSelect = document.querySelector("#map-train-select");
const routeMap = document.querySelector("#route-map");
const recommendationFilter = document.querySelector("#recommendation-filter");
const recommendationContent = document.querySelector("#recommendation-content");
const connectionsContent = document.querySelector("#connections-content");
const comparisonContent = document.querySelector("#comparison-content");
const tripCardPanel = document.querySelector("#trip-card-panel");
const tripCardContent = document.querySelector("#trip-card-content");
const copyTripCardButton = document.querySelector("#copy-trip-card");
const shareTripCardButton = document.querySelector("#share-trip-card");
const printTripCardButton = document.querySelector("#print-trip-card");
const JOURNEY_STORAGE_KEY = "trackway.journey.v1";
const REMINDER_STORAGE_KEY = "trackway.reminder.v1";
const SAVED_TRIPS_STORAGE_KEY = "trackway.savedTrips.v1";
const stationData = Array.isArray(window.RAIL_STATIONS)
  ? window.RAIL_STATIONS
    .filter((entry) => Array.isArray(entry) && entry.length >= 2 && entry[0] && entry[1])
    .map(([code, name, state = ""]) => ({ code, name, state }))
  : [];
const trainRoutes = Array.isArray(window.RAIL_TRAIN_ROUTES)
  ? window.RAIL_TRAIN_ROUTES.filter((entry) =>
    Array.isArray(entry) && entry.length === 3 && /^\d+$/.test(entry[0]) &&
    typeof entry[1] === "string" && Array.isArray(entry[2]) && entry[2].length > 1,
  ).map(([number, name, codes]) => ({ number, name, codes }))
  : [];
const trainsByStationCode = new Map();
for (const train of trainRoutes) {
  for (const code of new Set(train.codes)) {
    if (!trainsByStationCode.has(code)) trainsByStationCode.set(code, []);
    trainsByStationCode.get(code).push(train);
  }
}
const trainStationNames = window.RAIL_TRAIN_STATION_NAMES && typeof window.RAIL_TRAIN_STATION_NAMES === "object"
  ? window.RAIL_TRAIN_STATION_NAMES
  : {};
const stationByCode = new Map(stationData.map((station) => [station.code.toLocaleUpperCase(), station]));
const trainStationCodeSet = new Set(trainRoutes.flatMap((train) => train.codes));
const routeCodeByStationName = new Map();
const routeCodesByStationName = new Map();
for (const [code, name] of Object.entries(trainStationNames)) {
  const normalizedName = normalizeStationQuery(name);
  if (!normalizedName || normalizedName === normalizeStationQuery(code)) continue;
  if (!routeCodesByStationName.has(normalizedName)) routeCodesByStationName.set(normalizedName, new Set());
  routeCodesByStationName.get(normalizedName).add(code);
}
for (const [name, codes] of routeCodesByStationName) {
  if (codes.size === 1) routeCodeByStationName.set(name, codes.values().next().value);
}
const stationDataStatus = document.querySelector("#station-data-status");
let toastTimeout;
let reminderAt = null;
let reminderJourney = null;
let currentRouteMatches = [];
let recommendationMatches = [];
let tripCardShareText = "";

function getIndiaDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: INDIA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map(({ type, value }) => [type, value]));
}

function formatIndiaClock(date = new Date()) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIA_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

function setJourneyDateMinimum() {
  const { year, month, day } = getIndiaDateParts();
  dateInput.min = `${year}-${month}-${day}`;
}

function getOpeningInstant() {
  if (!dateInput.value) return null;
  const [year, month, day] = dateInput.value.split("-").map(Number);
  const journeyDate = new Date(Date.UTC(year, month - 1, day));
  journeyDate.setUTCDate(journeyDate.getUTCDate() - 1);
  const openingHourUtc = classInput.value === "ac" ? 4 : 5;
  const openingMinuteUtc = classInput.value === "ac" ? 30 : 30;
  return new Date(Date.UTC(
    journeyDate.getUTCFullYear(),
    journeyDate.getUTCMonth(),
    journeyDate.getUTCDate(),
    openingHourUtc,
    openingMinuteUtc,
  ));
}

function formatOpeningDate(date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIA_TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

function updateTatkalCard() {
  const opening = getOpeningInstant();
  if (!opening) {
    tatkalTime.textContent = "Choose a date";
    tatkalCaption.textContent = "The opening window is one day before travel.";
    countdown.textContent = "--:--:--";
    reminderButton.disabled = true;
    if (reminderAt !== null) {
      clearReminder();
    }
    return;
  }

  reminderButton.disabled = false;
  const journeyKey = `${dateInput.value}:${classInput.value}`;
  if (reminderAt !== null && reminderJourney !== journeyKey) {
    clearReminder();
    reminderNote.textContent = "Journey changed; set a new alert. Keep this page open for an in-browser alert.";
  }

  const hour = classInput.value === "ac" ? "10:00 AM" : "11:00 AM";
  ruleText.textContent = classInput.value === "ac"
    ? "AC class opens at 10:00 AM IST, one day before the journey."
    : "Sleeper (non-AC) opens at 11:00 AM IST, one day before the journey.";
  tatkalTime.textContent = `${hour} IST`;
  tatkalCaption.textContent = `Expected opening: ${formatOpeningDate(opening)} · one day before your journey`;

  const remaining = opening.getTime() - Date.now();
  if (remaining <= 0) {
    countdown.textContent = "Opening time passed";
    reminderButton.disabled = true;
    return;
  }
  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  countdown.textContent = days > 0
    ? `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`
    : `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

async function toggleOpeningReminder() {
  if (reminderAt !== null) {
    clearReminder();
    reminderNote.textContent = "Alert cancelled. Keep this page open for an in-browser alert.";
    return;
  }

  const opening = getOpeningInstant();
  if (!opening || opening.getTime() <= Date.now()) {
    showToast("The Tatkal opening time has passed or no journey date is selected.");
    return;
  }

  if ("Notification" in window && Notification.permission === "default") {
    try {
      await Notification.requestPermission();
    } catch (error) {
      showToast(`Could not request notification permission: ${error.message}`);
    }
  }

  reminderAt = opening.getTime();
  reminderJourney = `${dateInput.value}:${classInput.value}`;
  if (!persistReminder()) {
    reminderAt = null;
    reminderJourney = null;
    return;
  }
  reminderButton.textContent = "Cancel opening alert";
  reminderNote.textContent = "Alert set. Keep this page open; browser timing can be delayed.";
  if ("Notification" in window && Notification.permission !== "granted") {
    reminderNote.textContent = "In-page alert set. Allow notifications for an alert outside this tab; keep this page open.";
  }
  showToast(`Opening alert set for ${formatIndiaClock(opening)} IST.`);
}

function checkOpeningReminder() {
  if (reminderAt === null || Date.now() < reminderAt) return;

  const savedJourney = reminderJourney;
  clearReminder();
  reminderButton.textContent = "Set opening alert";
  reminderButton.disabled = true;
  reminderNote.textContent = "Tatkal opening time reached. Continue manually on the official booking service.";
  showToast("Tatkal opening time reached. Review availability and continue manually on IRCTC.");
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("Tatkal opening time", {
      body: `${savedJourney?.split(":")[0] ?? "Your selected journey"} opening window reached. Review availability and continue manually on IRCTC.`,
    });
  }
}

function persistReminder() {
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify({
      at: reminderAt,
      journey: reminderJourney,
    }));
    return true;
  } catch (error) {
    showToast(`Could not save your alert in this browser: ${error.message}`);
    return false;
  }
}

function clearReminder() {
  reminderAt = null;
  reminderJourney = null;
  reminderButton.textContent = "Set opening alert";
  try {
    localStorage.removeItem(REMINDER_STORAGE_KEY);
  } catch (error) {
    showToast(`Could not clear the saved alert: ${error.message}`);
  }
}

function restoreReminder() {
  let saved;
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) return;
    saved = JSON.parse(raw);
  } catch (error) {
    showToast(`Could not read the saved alert: ${error.message}`);
    return;
  }

  if (!saved || !Number.isFinite(saved.at) || typeof saved.journey !== "string") {
    showToast("The saved alert is invalid. Set a new alert for this trip.");
    clearReminder();
    return;
  }
  reminderAt = saved.at;
  reminderJourney = saved.journey;
  reminderButton.textContent = "Cancel opening alert";
  reminderNote.textContent = "Saved alert restored. Keep this page open; browser timing can be delayed.";
}

function saveJourney() {
  const journey = {
    origin: originInput.value.trim(),
    destination: destinationInput.value.trim(),
    date: dateInput.value,
    travelClass: classInput.value,
    stopovers: stopoversInput.value,
  };
  try {
    localStorage.setItem(JOURNEY_STORAGE_KEY, JSON.stringify(journey));
    return true;
  } catch (error) {
    showToast(`Could not save trip details in this browser: ${error.message}`);
    return false;
  }
}

function restoreJourney() {
  let journey;
  try {
    const raw = localStorage.getItem(JOURNEY_STORAGE_KEY);
    if (!raw) return;
    journey = JSON.parse(raw);
  } catch (error) {
    showToast(`Could not read the saved trip: ${error.message}`);
    return;
  }

  if (!journey || typeof journey !== "object") {
    showToast("The saved trip is invalid. Enter your route again.");
    return;
  }
  originInput.value = typeof journey.origin === "string" ? journey.origin : "";
  destinationInput.value = typeof journey.destination === "string" ? journey.destination : "";
  dateInput.value = typeof journey.date === "string" ? journey.date : "";
  classInput.value = journey.travelClass === "ac" ? "ac" : "sleeper";
  stopoversInput.value = typeof journey.stopovers === "string" ? journey.stopovers : "";
  if (originInput.value && destinationInput.value) {
    const origin = resolveStation(originInput.value);
    const destination = resolveStation(destinationInput.value);
    const stopovers = stopoversInput.value.split(",").map((value) => value.trim()).filter(Boolean);
    const resolvedStopovers = stopovers.map(resolveStation);
    if (origin && destination && resolvedStopovers.every(Boolean)) {
      originInput.value = formatStation(origin);
      destinationInput.value = formatStation(destination);
      stopoversInput.value = resolvedStopovers.map(formatStation).join(", ");
      renderSegments();
    } else {
      showToast("A saved station is not in the bundled list. Choose a matching suggestion before preparing the route.");
    }
  }
}

function readSavedTrips() {
  let savedTrips;
  try {
    const raw = localStorage.getItem(SAVED_TRIPS_STORAGE_KEY);
    if (!raw) return [];
    savedTrips = JSON.parse(raw);
  } catch (error) {
    showToast(`Could not read saved trips: ${error.message}`);
    return null;
  }

  if (!Array.isArray(savedTrips)) {
    showToast("Saved trips data is invalid. The saved list could not be loaded.");
    return null;
  }

  const validTrips = savedTrips.filter((trip) =>
    trip && typeof trip.id === "string" && typeof trip.name === "string" &&
    typeof trip.origin === "string" && typeof trip.destination === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(trip.date) &&
    (trip.travelClass === "ac" || trip.travelClass === "sleeper") &&
    typeof trip.stopovers === "string",
  );
  if (validTrips.length !== savedTrips.length) {
    showToast("Some saved trip entries were invalid and have been skipped.");
  }
  return validTrips;
}

function writeSavedTrips(savedTrips) {
  try {
    localStorage.setItem(SAVED_TRIPS_STORAGE_KEY, JSON.stringify(savedTrips));
    return true;
  } catch (error) {
    showToast(`Could not save trips in this browser: ${error.message}`);
    return false;
  }
}

function renderSavedTrips() {
  const savedTrips = readSavedTrips();
  if (!savedTrips) {
    savedTripsList.innerHTML = `<p class="saved-trips-error">Saved trips could not be loaded. Your active journey is still available.</p>`;
    return;
  }
  if (savedTrips.length === 0) {
    savedTripsList.innerHTML = `
      <div class="saved-trips-empty">
        <span aria-hidden="true">✳</span>
        <div><strong>Your next trip, ready when you are.</strong><p>Prepare a route and travel date, then save it here for quick access.</p></div>
      </div>
    `;
    return;
  }

  savedTripsList.innerHTML = savedTrips.map((trip) => `
    <article class="saved-trip-card">
      <button class="saved-trip-open" type="button" data-saved-trip-action="open" data-saved-trip-id="${escapeHtml(trip.id)}">
        <span class="saved-trip-topline">${escapeHtml(formatJourneyDate(trip.date))} · ${trip.travelClass === "ac" ? "AC class" : "Sleeper"}</span>
        <strong>${escapeHtml(trip.name)}</strong>
        <span class="saved-trip-route">${escapeHtml(trip.origin)} <i aria-hidden="true">→</i> ${escapeHtml(trip.destination)}</span>
        ${trip.stopovers ? `<span class="saved-trip-via">Via ${escapeHtml(trip.stopovers)}</span>` : ""}
      </button>
      <button class="saved-trip-remove" type="button" data-saved-trip-action="remove" data-saved-trip-id="${escapeHtml(trip.id)}" aria-label="Remove ${escapeHtml(trip.name)}">×</button>
    </article>
  `).join("");
}

function saveCurrentTrip(event) {
  event.preventDefault();
  dateInput.setCustomValidity("");
  const origin = resolveStation(originInput.value);
  const destination = resolveStation(destinationInput.value);
  const stopoverValues = stopoversInput.value.split(",").map((value) => value.trim()).filter(Boolean);
  const stopovers = stopoverValues.map(resolveStation);

  if (!origin || !destination) {
    showToast("Choose a valid departure and arrival station before saving.");
    return;
  }
  if (origin.code === destination.code) {
    showToast("Choose different departure and arrival stations before saving.");
    return;
  }
  if (stopovers.some((station) => !station)) {
    showToast("Choose each via stop from the station suggestions before saving.");
    return;
  }
  if (!dateInput.value || dateInput.value < dateInput.min) {
    dateInput.setCustomValidity("Choose today or a future travel date before saving.");
    dateInput.reportValidity();
    return;
  }

  const savedTrips = readSavedTrips();
  if (!savedTrips) return;
  const originText = formatStation(origin);
  const destinationText = formatStation(destination);
  const stopoversText = stopovers.map(formatStation).join(", ");
  const tripName = savedTripNameInput.value.trim() || `${origin.name} to ${destination.name}`;
  const trip = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: tripName.slice(0, 48),
    origin: originText,
    destination: destinationText,
    date: dateInput.value,
    travelClass: classInput.value,
    stopovers: stopoversText,
  };
  if (!writeSavedTrips([trip, ...savedTrips])) return;

  originInput.value = originText;
  destinationInput.value = destinationText;
  stopoversInput.value = stopoversText;
  savedTripNameInput.value = "";
  if (!saveJourney()) {
    renderSavedTrips();
    showToast("Trip was added to saved trips, but the active trip could not be updated.");
    return;
  }
  renderSavedTrips();
  showToast("Trip saved on this device.");
}

function handleSavedTripsClick(event) {
  const button = event.target.closest("[data-saved-trip-action]");
  if (!button) return;
  const savedTrips = readSavedTrips();
  if (!savedTrips) return;
  const trip = savedTrips.find((savedTrip) => savedTrip.id === button.dataset.savedTripId);
  if (!trip) {
    showToast("That saved trip could not be found. Refresh the list and try again.");
    renderSavedTrips();
    return;
  }

  if (button.dataset.savedTripAction === "remove") {
    if (writeSavedTrips(savedTrips.filter((savedTrip) => savedTrip.id !== trip.id))) {
      renderSavedTrips();
      showToast("Saved trip removed.");
    }
    return;
  }

  originInput.setCustomValidity("");
  destinationInput.setCustomValidity("");
  stopoversInput.setCustomValidity("");
  originInput.value = trip.origin;
  destinationInput.value = trip.destination;
  dateInput.value = trip.date;
  classInput.value = trip.travelClass;
  stopoversInput.value = trip.stopovers;
  if (!saveJourney()) return;
  updateTatkalCard();
  renderSegments();
  window.scrollTo({ top: 0, behavior: "smooth" });
  showToast(`Loaded "${trip.name}".`);
}

function clearJourney() {
  journeyForm.reset();
  reminderAt = null;
  reminderJourney = null;
  reminderButton.textContent = "Set opening alert";
  reminderNote.textContent = "Journey cleared. Keep this page open for an in-browser alert.";
  alternativesContent.className = "alternatives-content";
  alternativesContent.innerHTML = `
    <div class="empty-state">
      <div class="empty-rail" aria-hidden="true">
        <span></span><span></span><span></span><span></span>
      </div>
      <div>
        <strong>Waiting for a route</strong>
        <p>Enter a valid origin and destination to scan the bundled timetable.</p>
      </div>
    </div>
  `;
  try {
    localStorage.removeItem(JOURNEY_STORAGE_KEY);
    localStorage.removeItem(REMINDER_STORAGE_KEY);
  } catch (error) {
    showToast(`Could not clear saved trip details: ${error.message}`);
  }
  updateTatkalCard();
  resetRouteMap();
  resetRecommendations();
  resetConnections();
  resetRouteComparison();
  resetTripCard();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("visible"), 3200);
}

function getRouteStationCode(station) {
  const code = station.code.toLocaleUpperCase();
  if (trainStationCodeSet.has(code)) return code;
  const routeCode = routeCodeByStationName.get(normalizeStationQuery(station.name));
  return routeCode && trainStationCodeSet.has(routeCode) ? routeCode : null;
}

function getRouteStationLabel(code) {
  const name = trainStationNames[code] || stationByCode.get(code)?.name;
  return name ? `${name} (${code})` : code;
}

function findTrainRouteMatches(origin, destination, requiredStops) {
  const originCode = getRouteStationCode(origin);
  const destinationCode = getRouteStationCode(destination);
  if (!originCode || !destinationCode) return [];

  const matches = [];
  for (const train of trainRoutes) {
    const fromIndex = train.codes.indexOf(originCode);
    const toIndex = train.codes.indexOf(destinationCode, fromIndex + 1);
    if (fromIndex === -1 || toIndex === -1) continue;

    let lastRequiredStopIndex = fromIndex;
    let requiredStopsMatch = true;
    for (const stop of requiredStops) {
      const stopCode = getRouteStationCode(stop);
      if (!stopCode) {
        requiredStopsMatch = false;
        break;
      }
      const stopIndex = train.codes.indexOf(stopCode, lastRequiredStopIndex + 1);
      if (stopIndex === -1 || stopIndex >= toIndex) {
        requiredStopsMatch = false;
        break;
      }
      lastRequiredStopIndex = stopIndex;
    }
    if (!requiredStopsMatch) continue;

    const alternatives = [];
    for (let boardIndex = fromIndex; boardIndex < toIndex; boardIndex += 1) {
      for (let exitIndex = boardIndex + 1; exitIndex <= toIndex; exitIndex += 1) {
        if (boardIndex === fromIndex && exitIndex === toIndex) continue;
        const changes = Number(boardIndex !== fromIndex) + Number(exitIndex !== toIndex);
        alternatives.push({
          board: train.codes[boardIndex],
          exit: train.codes[exitIndex],
          boardStopsLater: boardIndex - fromIndex,
          exitStopsEarlier: toIndex - exitIndex,
          changes,
          coveredStops: exitIndex - boardIndex,
        });
      }
    }
    alternatives.sort((left, right) =>
      left.changes - right.changes ||
      right.coveredStops - left.coveredStops ||
      left.board.localeCompare(right.board),
    );

    matches.push({
      ...train,
      fromIndex,
      toIndex,
      routeStops: train.codes.slice(fromIndex, toIndex + 1),
      alternatives: alternatives.slice(0, 5),
    });
  }
  return matches.sort((left, right) =>
    right.alternatives.length - left.alternatives.length ||
    (right.toIndex - right.fromIndex) - (left.toIndex - left.fromIndex) ||
    left.number.localeCompare(right.number),
  );
}

function findConnectingItineraries(origin, destination, requiredStops) {
  const originCode = getRouteStationCode(origin);
  const destinationCode = getRouteStationCode(destination);
  const requiredCodes = requiredStops.map(getRouteStationCode);
  if (!originCode || !destinationCode || requiredCodes.some((code) => !code)) return [];

  const candidates = new Map();
  for (const firstTrain of trainRoutes) {
    for (let fromIndex = firstTrain.codes.indexOf(originCode); fromIndex !== -1; ) {
      for (let changeIndex = fromIndex + 1; changeIndex < firstTrain.codes.length; changeIndex += 1) {
        const changeCode = firstTrain.codes[changeIndex];
        if (changeCode === originCode || changeCode === destinationCode) continue;

        const secondTrains = trainsByStationCode.get(changeCode) || [];
        for (const secondTrain of secondTrains) {
          if (secondTrain.number === firstTrain.number) continue;
          for (let secondStart = secondTrain.codes.indexOf(changeCode); secondStart !== -1; ) {
            const destinationIndex = secondTrain.codes.indexOf(destinationCode, secondStart + 1);
            if (destinationIndex !== -1) {
              const firstStops = firstTrain.codes.slice(fromIndex, changeIndex + 1);
              const secondStops = secondTrain.codes.slice(secondStart, destinationIndex + 1);
              const fullRoute = firstStops.concat(secondStops.slice(1));
              let lastStopIndex = 0;
              const allViaStopsMatch = requiredCodes.every((code) => {
                const stopIndex = fullRoute.indexOf(code, lastStopIndex + 1);
                if (stopIndex === -1 || stopIndex >= fullRoute.length - 1) return false;
                lastStopIndex = stopIndex;
                return true;
              });
              if (allViaStopsMatch) {
                const key = `${firstTrain.number}|${changeCode}|${secondTrain.number}`;
                const itinerary = {
                  firstTrain,
                  secondTrain,
                  changeCode,
                  firstStops,
                  secondStops,
                  totalStops: firstStops.length + secondStops.length - 3,
                };
                const previous = candidates.get(key);
                if (!previous || itinerary.totalStops < previous.totalStops) {
                  candidates.set(key, itinerary);
                }
              }
            }
            secondStart = secondTrain.codes.indexOf(changeCode, secondStart + 1);
          }
        }
      }
      fromIndex = firstTrain.codes.indexOf(originCode, fromIndex + 1);
    }
  }

  return [...candidates.values()]
    .sort((left, right) =>
      left.totalStops - right.totalStops ||
      Math.abs(left.firstStops.length - left.secondStops.length) -
        Math.abs(right.firstStops.length - right.secondStops.length) ||
      left.firstTrain.number.localeCompare(right.firstTrain.number),
    )
    .slice(0, 5);
}

function resetRouteMap() {
  currentRouteMatches = [];
  mapTrainSelect.disabled = true;
  mapTrainSelect.innerHTML = '<option value="">Prepare a route first</option>';
  routeMap.innerHTML = `
    <div class="map-empty">
      <div class="map-empty-track" aria-hidden="true"><span></span><span></span><span></span></div>
      <div>
        <strong>No route selected</strong>
        <p>Prepare a journey to turn matching train stops into an interactive route diagram.</p>
      </div>
    </div>
  `;
}

function resetRecommendations() {
  recommendationMatches = [];
  recommendationContent.innerHTML = `
    <div class="recommendation-empty">
      <span aria-hidden="true">01</span>
      <div>
        <strong>Waiting for route matches</strong>
        <p>Prepare a journey to receive ranked train suggestions.</p>
      </div>
    </div>
  `;
}

function resetConnections() {
  connectionsContent.innerHTML = `
    <div class="connections-empty">
      <strong>Connection options appear here</strong>
      <p>Prepare a route to find journeys using two scheduled trains and one interchange.</p>
    </div>
  `;
}

function resetRouteComparison() {
  comparisonContent.innerHTML = `
    <p class="comparison-empty">Prepare a route to compare direct and connecting options.</p>
  `;
}

function renderRouteComparison(matches, connections) {
  const bestDirect = matches.slice().sort((left, right) =>
    (left.routeStops.length - right.routeStops.length) ||
    left.number.localeCompare(right.number),
  )[0];
  const bestConnection = connections[0];
  const directStops = bestDirect ? Math.max(0, bestDirect.routeStops.length - 2) : null;
  const connectingStops = bestConnection ? bestConnection.totalStops : null;
  let summary = "Only route matches found in the bundled snapshot are shown.";

  if (bestDirect && bestConnection) {
    if (directStops < connectingStops) {
      summary = `The direct option has ${connectingStops - directStops} fewer intermediate stop${connectingStops - directStops === 1 ? "" : "s"}.`;
    } else if (connectingStops < directStops) {
      summary = `The one-change option has ${directStops - connectingStops} fewer intermediate stop${directStops - connectingStops === 1 ? "" : "s"} in this snapshot.`;
    } else {
      summary = "Both top options have the same number of intermediate stops in this snapshot.";
    }
  }

  comparisonContent.innerHTML = `
    <div class="comparison-grid">
      <article class="comparison-card">
        <div class="comparison-card-head">
          <span>0 changes</span>
          <strong>Direct</strong>
        </div>
        ${bestDirect ? `
          <p class="comparison-train">${escapeHtml(bestDirect.number)} · ${escapeHtml(bestDirect.name)}</p>
          <div class="comparison-metric">
            <strong>${directStops}</strong>
            <span>intermediate stops</span>
          </div>
          <p class="comparison-route">${bestDirect.routeStops.map(getRouteStationLabel).map(escapeHtml).join(" → ")}</p>
        ` : `<p class="comparison-unavailable">No direct match in the bundled route data.</p>`}
      </article>
      <article class="comparison-card comparison-transfer">
        <div class="comparison-card-head">
          <span>1 change</span>
          <strong>Connecting</strong>
        </div>
        ${bestConnection ? `
          <p class="comparison-train">
            ${escapeHtml(bestConnection.firstTrain.number)} · ${escapeHtml(bestConnection.firstTrain.name)}
            <br>then ${escapeHtml(bestConnection.secondTrain.number)} · ${escapeHtml(bestConnection.secondTrain.name)}
          </p>
          <div class="comparison-metric">
            <strong>${connectingStops}</strong>
            <span>intermediate stops</span>
          </div>
          <p class="comparison-route">Change at <strong>${escapeHtml(getRouteStationLabel(bestConnection.changeCode))}</strong></p>
        ` : `<p class="comparison-unavailable">No one-change match in the bundled route data.</p>`}
      </article>
    </div>
    <p class="comparison-summary">${escapeHtml(summary)}</p>
  `;
}

function resetTripCard() {
  tripCardPanel.hidden = true;
  tripCardContent.textContent = "";
  tripCardShareText = "";
}

function formatJourneyDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Date not selected";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day, 12));
}

function renderTripCard(origin, destination, stopovers, matches, connections) {
  const className = classInput.value === "ac" ? "AC class" : "Sleeper (SL)";
  const date = formatJourneyDate(dateInput.value);
  const viaText = stopovers.length ? stopovers.map(formatStation).join(" → ") : "No via stops selected";
  const directOptions = matches.slice(0, 3);
  const connectingOptions = connections.slice(0, 2);

  const routeOptionHtml = directOptions.length
    ? `<ul>${directOptions.map((train) => `
        <li><strong>${escapeHtml(train.number)} · ${escapeHtml(train.name)}</strong></li>
      `).join("")}</ul>`
    : `<p>No direct route match in the bundled schedule.</p>`;
  const connectionOptionHtml = connectingOptions.length
    ? `<ul>${connectingOptions.map((connection) => `
        <li><strong>${escapeHtml(connection.firstTrain.number)} ${escapeHtml(connection.firstTrain.name)}</strong>
          → change at ${escapeHtml(getRouteStationLabel(connection.changeCode))} →
          <strong>${escapeHtml(connection.secondTrain.number)} ${escapeHtml(connection.secondTrain.name)}</strong></li>
      `).join("")}</ul>`
    : `<p>No connecting option found in the bundled schedule.</p>`;

  tripCardShareText = [
    "TRACKWAY · JOURNEY CARD",
    `Date: ${date}`,
    `From: ${formatStation(origin)}`,
    `To: ${formatStation(destination)}`,
    `Class: ${className}`,
    `Via: ${viaText}`,
    "",
    "Direct train route matches:",
    ...(directOptions.length
      ? directOptions.map((train) => `${train.number} · ${train.name}`)
      : ["None in the bundled schedule"]),
    "",
    "Connecting options:",
    ...(connectingOptions.length
      ? connectingOptions.map((connection) =>
        `${connection.firstTrain.number} ${connection.firstTrain.name} → change at ${getRouteStationLabel(connection.changeCode)} → ${connection.secondTrain.number} ${connection.secondTrain.name} (transfer time unverified)`,
      )
      : ["None in the bundled schedule"]),
    "",
    "Community schedule suggestions only. Times, live status, fares, and availability are not verified.",
  ].join("\n");

  tripCardContent.innerHTML = `
    <div class="trip-card-brand">
      <span class="trip-card-mark" aria-hidden="true">T</span>
      <div><strong>TRACKWAY</strong><span>PERSONAL JOURNEY CARD</span></div>
      <span class="trip-card-date">${escapeHtml(date)}</span>
    </div>
    <div class="trip-card-route">
      <div><span>FROM</span><strong>${escapeHtml(formatStation(origin))}</strong></div>
      <span class="trip-card-arrow" aria-hidden="true">→</span>
      <div><span>TO</span><strong>${escapeHtml(formatStation(destination))}</strong></div>
    </div>
    <div class="trip-card-meta">
      <div><span>CLASS</span><strong>${escapeHtml(className)}</strong></div>
      <div><span>VIA</span><strong>${escapeHtml(viaText)}</strong></div>
    </div>
    <div class="trip-card-options">
      <section><h3>Direct route matches</h3>${routeOptionHtml}</section>
      <section><h3>One-change options</h3>${connectionOptionHtml}</section>
    </div>
    <p class="trip-card-disclaimer">Bundled community schedule suggestions only. Departure times, transfer feasibility, live running, fares, and seat availability are not verified.</p>
  `;
  tripCardPanel.hidden = false;
}

async function copyTripCard() {
  try {
    await navigator.clipboard.writeText(tripCardShareText);
    showToast("Trip card copied to the clipboard.");
    return true;
  } catch (error) {
    showToast("Could not access the clipboard. Select the trip card text and copy it manually.");
    return false;
  }
}

async function shareTripCard() {
  if (!tripCardShareText) return;
  if (typeof navigator.share !== "function") {
    if (await copyTripCard()) showToast("Sharing is unavailable here; the trip card was copied instead.");
    return;
  }

  try {
    await navigator.share({ title: "Trackway journey card", text: tripCardShareText });
  } catch (error) {
    if (error.name !== "AbortError") {
      showToast(`Could not share the trip card: ${error.message}`);
    }
  }
}

function renderConnectingItineraries(itineraries) {
  if (itineraries.length === 0) {
    connectionsContent.innerHTML = `
      <div class="connections-empty">
        <strong>No connecting route found in the bundled data</strong>
        <p>Try different stations or remove optional via stops. The schedule snapshot may be incomplete.</p>
      </div>
    `;
    return;
  }

  connectionsContent.innerHTML = `
    <div class="connections-list">
      ${itineraries.map((itinerary, index) => `
        <article class="connection-card">
          <div class="connection-rank">${String(index + 1).padStart(2, "0")}</div>
          <div class="connection-leg">
            <span>Train 1 · ${escapeHtml(itinerary.firstTrain.number)}</span>
            <strong>${escapeHtml(itinerary.firstTrain.name)}</strong>
            <p>${itinerary.firstStops.map(getRouteStationLabel).map(escapeHtml).join(" → ")}</p>
          </div>
          <div class="connection-change">
            <span>Change at</span>
            <strong>${escapeHtml(getRouteStationLabel(itinerary.changeCode))}</strong>
            <small>Transfer time unknown</small>
          </div>
          <div class="connection-leg">
            <span>Train 2 · ${escapeHtml(itinerary.secondTrain.number)}</span>
            <strong>${escapeHtml(itinerary.secondTrain.name)}</strong>
            <p>${itinerary.secondStops.map(getRouteStationLabel).map(escapeHtml).join(" → ")}</p>
          </div>
          <span class="connection-stops">${itinerary.totalStops} scheduled stop${itinerary.totalStops === 1 ? "" : "s"}</span>
        </article>
      `).join("")}
    </div>
  `;
}

function getRecommendationScore(train) {
  const segmentStops = train.routeStops.length - 1;
  const directOptions = train.alternatives.filter((alternative) =>
    alternative.boardStopsLater === 0 && alternative.exitStopsEarlier === 0,
  ).length;
  const preference = recommendationFilter.value;

  if (preference === "direct") {
    return directOptions * 1000 - segmentStops;
  }
  if (preference === "shortest") {
    return (1000 - segmentStops) * 10 + directOptions * 100;
  }
  if (preference === "fewest") {
    return (1000 - train.codes.length) * 10 + directOptions * 100;
  }
  return directOptions * 500 + (1000 - segmentStops) * 2;
}

function renderRecommendations(matches) {
  recommendationMatches = matches.slice();
  if (recommendationMatches.length === 0) {
    resetRecommendations();
    return;
  }

  const ranked = recommendationMatches
    .map((train) => ({ train, score: getRecommendationScore(train) }))
    .sort((left, right) =>
      right.score - left.score ||
      left.train.name.localeCompare(right.train.name),
    )
    .slice(0, 5);

  recommendationContent.innerHTML = `
    <div class="recommendation-list">
      ${ranked.map(({ train }, rankIndex) => {
        const segmentStops = train.routeStops.length - 1;
        const reason = recommendationFilter.value === "direct"
          ? "Keeps the selected boarding and arrival stations unchanged"
          : recommendationFilter.value === "shortest"
            ? "Has the shortest selected stop segment"
            : recommendationFilter.value === "fewest"
              ? "Uses fewer stops across the listed train route"
              : "Balances direct coverage with a shorter route segment";
        return `
          <article class="recommendation-card">
            <div class="recommendation-rank">${String(rankIndex + 1).padStart(2, "0")}</div>
            <div class="recommendation-copy">
              <strong><span>${escapeHtml(train.number)}</span> ${escapeHtml(train.name)}</strong>
              <p>${escapeHtml(reason)} · ${segmentStops} stop${segmentStops === 1 ? "" : "s"} in the segment</p>
            </div>
            <span class="recommendation-tag">${rankIndex === 0 ? "Top match" : "Good match"}</span>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

recommendationFilter.addEventListener("change", () => renderRecommendations(recommendationMatches));

function renderRouteMap(matches) {
  currentRouteMatches = matches.slice(0, 20);
  if (currentRouteMatches.length === 0) {
    resetRouteMap();
    return;
  }

  mapTrainSelect.disabled = false;
  mapTrainSelect.innerHTML = currentRouteMatches.map((train, index) =>
    `<option value="${index}">${escapeHtml(train.number)} · ${escapeHtml(train.name)}</option>`,
  ).join("");
  renderSelectedTrainMap(0);
}

function renderSelectedTrainMap(matchIndex) {
  const train = currentRouteMatches[Number(matchIndex)];
  if (!train) return;

  const originCode = train.codes[train.fromIndex];
  const destinationCode = train.codes[train.toIndex];
  const stopButtons = train.routeStops.map((code, index) => {
    const isOrigin = code === originCode;
    const isDestination = code === destinationCode;
    const stopClass = isOrigin ? " map-stop-origin" : isDestination ? " map-stop-destination" : "";
    return `
      <button class="map-stop${stopClass}" type="button" data-map-stop="${index}" aria-label="${escapeHtml(getRouteStationLabel(code))}">
        <span class="map-stop-dot" aria-hidden="true"></span>
        <strong>${escapeHtml(code)}</strong>
        <small>${escapeHtml(getRouteStationLabel(code).replace(/\s+\([^)]*\)$/, ""))}</small>
      </button>
    `;
  }).join("");

  routeMap.innerHTML = `
    <div class="map-toolbar">
      <div>
        <span class="map-train-number">${escapeHtml(train.number)}</span>
        <strong>${escapeHtml(train.name)}</strong>
      </div>
      <span class="map-mode">Schedule schematic</span>
    </div>
    <div class="map-rail-wrap">
      <div class="map-rail" style="--stop-count: ${train.routeStops.length}">
        <div class="map-line" aria-hidden="true"></div>
        ${stopButtons}
      </div>
    </div>
    <div class="map-stop-detail" id="map-stop-detail">
      <span>Selected stop</span>
      <strong>${escapeHtml(getRouteStationLabel(originCode))}</strong>
      <p>Beginning of the selected route segment.</p>
    </div>
  `;

  routeMap.querySelectorAll("[data-map-stop]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.mapStop);
      const code = train.routeStops[index];
      const detail = routeMap.querySelector("#map-stop-detail");
      routeMap.querySelectorAll("[data-map-stop]").forEach((stop) => stop.classList.remove("active"));
      button.classList.add("active");
      const description = code === originCode
        ? "Selected departure station."
        : code === destinationCode
          ? "Selected arrival station."
          : `Intermediate stop ${index + 1} of ${train.routeStops.length}.`;
      detail.innerHTML = `
        <span>Selected stop</span>
        <strong>${escapeHtml(getRouteStationLabel(code))}</strong>
        <p>${escapeHtml(description)}</p>
      `;
    });
  });
}

mapTrainSelect.addEventListener("change", () => renderSelectedTrainMap(mapTrainSelect.value));

function renderSegments() {
  const origin = resolveStation(originInput.value);
  const destination = resolveStation(destinationInput.value);
  const stopoverValues = stopoversInput.value.split(",").map((value) => value.trim()).filter(Boolean);
  const stopovers = stopoverValues.map(resolveStation);

  if (!origin || !destination || stopovers.some((station) => !station)) {
    showToast("Choose a valid origin, destination, and stopover from the station suggestions.");
    return false;
  }
  if (stopovers.length > 11) {
    showToast("Enter no more than 11 route stopovers at a time.");
    return false;
  }
  if (trainRoutes.length === 0) {
    alternativesContent.className = "empty-state";
    alternativesContent.textContent = "Bundled train route data could not be loaded. Reload the page or restore the route data file.";
    resetRouteMap();
    resetRecommendations();
    resetConnections();
    resetRouteComparison();
    resetTripCard();
    return false;
  }

  const matches = findTrainRouteMatches(origin, destination, stopovers);
  const connectingItineraries = findConnectingItineraries(origin, destination, stopovers);
  renderRouteMap(matches);
  renderRecommendations(matches);
  renderConnectingItineraries(connectingItineraries);
  renderRouteComparison(matches, connectingItineraries);
  renderTripCard(origin, destination, stopovers, matches, connectingItineraries);
  alternativesContent.className = "route-results";
  if (matches.length === 0) {
    alternativesContent.innerHTML = `
      <div class="empty-state">
        <div class="empty-rail" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
        </div>
        <div>
          <strong>No matching train route found in the bundled directory</strong>
          <p>Check station selection and stopover order. The schedule snapshot may be incomplete or out of date.</p>
        </div>
      </div>
      <p class="route-data-note">No live search was made. This result only reflects the bundled route directory.</p>
    `;
    return true;
  }

  const visibleMatches = matches.slice(0, 20);
  const originCode = getRouteStationCode(origin);
  const destinationCode = getRouteStationCode(destination);
  const resultsHtml = visibleMatches.map((train) => {
    const alternativesHtml = train.alternatives.length
      ? `<div class="route-option-list">${train.alternatives.map((alternative) => {
        const changeDescription = [
          alternative.boardStopsLater
            ? `board ${alternative.boardStopsLater} stop${alternative.boardStopsLater === 1 ? "" : "s"} after ${getRouteStationLabel(originCode)}`
            : "",
          alternative.exitStopsEarlier
            ? `exit ${alternative.exitStopsEarlier} stop${alternative.exitStopsEarlier === 1 ? "" : "s"} before ${getRouteStationLabel(destinationCode)}`
            : "",
        ].filter(Boolean).join(" · ");
        return `
          <div class="route-option">
            <div>
              <strong>${escapeHtml(getRouteStationLabel(alternative.board))} → ${escapeHtml(getRouteStationLabel(alternative.exit))}</strong>
              <span>${escapeHtml(changeDescription)}</span>
            </div>
            <span class="segment-tag">Seats not checked</span>
          </div>
        `;
      }).join("")}</div>`
      : `<p class="no-alternatives">No intermediate boarding or exit options are listed between your selected stations on this route.</p>`;
    const routeSummary = train.routeStops.map(getRouteStationLabel).join(" → ");
    return `
      <article class="train-result">
        <header class="train-result-header">
          <div>
            <h3 class="train-result-title"><span>${escapeHtml(train.number)}</span>${escapeHtml(train.name)}</h3>
            <p class="train-result-route">${escapeHtml(routeSummary)}</p>
          </div>
          <span class="schedule-badge">Route match</span>
        </header>
        ${alternativesHtml}
      </article>
    `;
  }).join("");

  alternativesContent.innerHTML = `
    <p class="route-summary">Found ${matches.length} train route${matches.length === 1 ? "" : "s"} serving ${escapeHtml(formatStation(origin))} → ${escapeHtml(formatStation(destination))}${stopovers.length ? " via your selected stops" : ""}. Showing ${visibleMatches.length}.</p>
    ${resultsHtml}
    <p class="route-data-note">Route suggestions use a bundled community timetable snapshot and may be incomplete or outdated. Seat availability, fares, and running status were not checked. An alternate segment does not cover the omitted part of your journey.</p>
  `;
  return true;
}

function normalizeStationQuery(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim();
}

function formatStation(station) {
  return `${station.name} (${station.code})`;
}

function resolveStation(value) {
  const query = value.trim();
  if (!query) return null;

  const selected = query.match(/^(.+?)\s+\(([^()]+)\)$/);
  if (selected) {
    const station = stationByCode.get(selected[2].trim().toLocaleUpperCase());
    return station && normalizeStationQuery(station.name) === normalizeStationQuery(selected[1])
      ? station
      : null;
  }

  const byCode = stationByCode.get(query.toLocaleUpperCase());
  if (byCode) return byCode;

  const normalized = normalizeStationQuery(query);
  const nameMatches = stationData.filter((station) => normalizeStationQuery(station.name) === normalized);
  return nameMatches.length === 1 ? nameMatches[0] : null;
}

function getStationToken(input) {
  if (input !== stopoversInput) return { query: input.value.trim(), start: 0, end: input.value.length };
  const cursor = input.selectionStart ?? input.value.length;
  const start = input.value.lastIndexOf(",", Math.max(0, cursor - 1)) + 1;
  const commaEnd = input.value.indexOf(",", cursor);
  const end = commaEnd === -1 ? input.value.length : commaEnd;
  return { query: input.value.slice(start, end).trim(), start, end };
}

function searchStations(query) {
  const normalized = normalizeStationQuery(query);
  if (normalized.length < 2) return [];
  return stationData
    .map((station) => {
      const code = normalizeStationQuery(station.code);
      const name = normalizeStationQuery(station.name);
      if (!code.includes(normalized) && !name.includes(normalized)) return null;
      const rank = code.startsWith(normalized) ? 0 : name.startsWith(normalized) ? 1 : 2;
      return { station, rank };
    })
    .filter(Boolean)
    .sort((left, right) => left.rank - right.rank || left.station.name.localeCompare(right.station.name))
    .slice(0, 8)
    .map(({ station }) => station);
}

function attachStationAutocomplete(input, id) {
  const list = document.createElement("div");
  list.id = `${id}-suggestions`;
  list.className = "station-suggestions";
  list.setAttribute("role", "listbox");
  list.hidden = true;
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", list.id);
  input.insertAdjacentElement("afterend", list);
  let activeIndex = -1;

  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    activeIndex = -1;
  }

  function select(station) {
    const token = getStationToken(input);
    const before = input.value.slice(0, token.start);
    const after = input.value.slice(token.end);
    const value = `${before}${formatStation(station)}${after}`;
    input.value = value;
    input.setCustomValidity("");
    const caret = before.length + formatStation(station).length;
    input.focus();
    input.setSelectionRange(caret, caret);
    close();
    saveJourney();
  }

  function render() {
    const { query } = getStationToken(input);
    const matches = searchStations(query);
    activeIndex = -1;
    list.innerHTML = matches.map((station, index) => `
      <button class="station-suggestion" type="button" role="option" aria-selected="false" id="${id}-option-${index}" data-station-code="${escapeHtml(station.code)}">
        <span class="station-suggestion-name">${escapeHtml(station.name)}</span>
        <span class="station-suggestion-meta">${escapeHtml(station.code)}${station.state ? ` · ${escapeHtml(station.state)}` : ""}</span>
      </button>
    `).join("");
    list.hidden = matches.length === 0;
    input.setAttribute("aria-expanded", String(matches.length > 0));
    input.removeAttribute("aria-activedescendant");
  }

  input.addEventListener("input", render);
  input.addEventListener("focus", render);
  input.addEventListener("blur", () => setTimeout(close, 120));
  input.addEventListener("keydown", (event) => {
    const options = [...list.querySelectorAll("[role='option']")];
    if (event.key === "Escape") {
      close();
      return;
    }
    if (list.hidden || options.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      activeIndex = (activeIndex + direction + options.length) % options.length;
      options.forEach((option, index) => option.setAttribute("aria-selected", String(index === activeIndex)));
      input.setAttribute("aria-activedescendant", options[activeIndex].id);
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      const station = stationByCode.get(options[activeIndex].dataset.stationCode.toLocaleUpperCase());
      if (station) select(station);
    }
  });
  list.addEventListener("mousedown", (event) => event.preventDefault());
  list.addEventListener("click", (event) => {
    const option = event.target.closest("[data-station-code]");
    if (!option) return;
    const station = stationByCode.get(option.dataset.stationCode.toLocaleUpperCase());
    if (station) select(station);
  });
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

journeyForm.addEventListener("submit", (event) => {
  event.preventDefault();
  for (const input of [originInput, destinationInput, stopoversInput]) input.setCustomValidity("");
  if (stationData.length === 0) {
    showToast("Station data could not be loaded. Reload the page or restore the bundled station list.");
    return;
  }

  const origin = resolveStation(originInput.value);
  const destination = resolveStation(destinationInput.value);
  const stopoverValues = stopoversInput.value.split(",").map((value) => value.trim()).filter(Boolean);
  const stopovers = stopoverValues.map(resolveStation);
  if (!origin) {
    originInput.setCustomValidity("Choose an origin station from the suggestions.");
    originInput.reportValidity();
    return;
  }
  if (!destination) {
    destinationInput.setCustomValidity("Choose a destination station from the suggestions.");
    destinationInput.reportValidity();
    return;
  }
  const invalidStopover = stopovers.findIndex((station) => !station);
  if (invalidStopover !== -1) {
    stopoversInput.setCustomValidity(`Choose a valid station for stopover ${invalidStopover + 1} from the suggestions.`);
    stopoversInput.reportValidity();
    return;
  }
  if (origin.code === destination.code) {
    destinationInput.setCustomValidity("Choose a destination different from the origin.");
    destinationInput.reportValidity();
    return;
  }

  originInput.value = formatStation(origin);
  destinationInput.value = formatStation(destination);
  stopoversInput.value = stopovers.map(formatStation).join(", ");
  if (!saveJourney()) return;
  if (renderSegments()) {
    showToast("Train route matches prepared. Seat availability is not connected.");
  }
});

if (stationData.length > 0) {
  stationDataStatus.textContent = `Station suggestions ready (${stationData.length.toLocaleString()} entries). Choose a suggestion to confirm each station; directories may be out of date.`;
  attachStationAutocomplete(originInput, "origin");
  attachStationAutocomplete(destinationInput, "destination");
  attachStationAutocomplete(stopoversInput, "stopovers");
} else {
  stationDataStatus.textContent = "Station suggestions unavailable. The bundled station list could not be loaded.";
}

for (const input of [originInput, destinationInput, dateInput, classInput, stopoversInput]) {
  input.addEventListener("change", saveJourney);
}
destinationInput.addEventListener("input", () => destinationInput.setCustomValidity(""));
for (const input of [originInput, destinationInput, stopoversInput]) {
  input.addEventListener("input", saveJourney);
}
dateInput.addEventListener("change", updateTatkalCard);
classInput.addEventListener("change", updateTatkalCard);
reminderButton.addEventListener("click", toggleOpeningReminder);
clearJourneyButton.addEventListener("click", clearJourney);
saveTripForm.addEventListener("submit", saveCurrentTrip);
savedTripsList.addEventListener("click", handleSavedTripsClick);
copyTripCardButton.addEventListener("click", copyTripCard);
shareTripCardButton.addEventListener("click", shareTripCard);
printTripCardButton.addEventListener("click", () => {
  const finishPrinting = () => document.body.classList.remove("printing-trip-card");
  document.body.classList.add("printing-trip-card");
  window.addEventListener("afterprint", finishPrinting, { once: true });
  window.print();
});
restoreJourney();
renderSavedTrips();
restoreReminder();
document.querySelector("#india-clock").textContent = `${formatIndiaClock()} IST`;
setJourneyDateMinimum();
updateTatkalCard();
checkOpeningReminder();
setInterval(() => {
  document.querySelector("#india-clock").textContent = `${formatIndiaClock()} IST`;
  updateTatkalCard();
  checkOpeningReminder();
}, 1000);
