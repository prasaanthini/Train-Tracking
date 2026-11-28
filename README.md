# Trackway

A no-build browser prototype with a home dashboard and dedicated pages for journey planning, PNR enquiries, and train tracking.

## Run

Open `index.html` in a modern browser, then choose a feature card or use the navigation links to open its page. No install or build step is required. The station directory is bundled locally, so station suggestions also work offline.

## Included

- Colorful icon links on the dashboard open the Journey Planner at route map, recommendations, connections, comparisons, saved trips, Tatkal clock, Trip Card setup, and route alternatives. Main feature cards open the dedicated planner, PNR, and train-tracking pages.
- Tatkal time display and countdown using India Standard Time: AC at 10:00 AM and Sleeper/non-AC at 11:00 AM, one day before the journey date.
- Optional in-browser alert at the calculated opening time. Keep the page open; browser scheduling may be delayed, especially in background tabs.
- Dedicated PNR status page: validates a 10-digit PNR, lets the user copy it, and provides an official Indian Railways enquiry link. Trackway does not store or transmit the PNR and does not claim live PNR status without an authorized provider.
- Dedicated train tracking page: validates a 4 or 5 digit train number and opens the official Indian Railways NTES service. Trackway does not fetch or display unverified live running status.
- Interactive route map: displays the selected journey segment for matching bundled train routes as a clickable, horizontal stop schematic. It is schedule-based and not a live geographic or running map.
- Smart train recommendations: ranks bundled route matches by direct boarding coverage, shortest selected segment, or route-stop preference. Recommendations do not estimate live departure times, fares, seats, or running status.
- Multi-train journey suggestions: finds two scheduled routes that share an interchange station, supports ordered optional via stops, and shows the connection station. Transfer times and journey feasibility are not verified without live timetable data.
- Route comparison: compares the best direct match with the top one-change route, showing intermediate-stop counts and interchange station from bundled schedule data. It does not compare journey duration or feasibility.
- Trip Card: creates a local, printable and shareable summary of the selected route, date, class, and bundled train options. Sharing/copying is user-initiated; no trip details are sent to Trackway servers.
- Saved trips: name and save multiple route/date/class combinations in browser storage, reload one into the planner, or remove it from the collection. Resetting the active trip does not delete saved trips.
- Journey stations, date, class, and stopovers are saved in browser local storage and restored on reload. Use **Clear saved trip** to remove them.
- Station name/code suggestions and validation use a bundled directory of 8,966 entries. Type at least two characters and select a suggestion; enter stopovers one at a time, separated by commas.
- Matches bundled train routes that serve the selected origin and destination in order, and lists alternate boarding/exit station pairs that the matched train is scheduled to serve. Optional via stops filter results and must appear on the train's route in the entered order.
- A user-controlled handoff link to the IRCTC train search page.
- No invented seat availability, ticket booking, or passenger data transmission.

## Live data integration

Live PNR status, train status, schedules, fares, and seat inventory are intentionally not implemented until an authorized provider and its API contract are supplied. Train matches and alternative boarding/exit stops are derived from the bundled schedule snapshot; they may be incomplete or out of date and are not checked for seats. The app supports up to 11 optional stopovers, which must appear in order on the matched train route. Shorter segments do not cover omitted parts of a trip. To enable live data, provide the provider's official documentation, permitted endpoints, authentication approach, and response fields for PNR, running status, timetable, fare, and availability. Keep provider secrets on a server, not in browser JavaScript. The final booking and payment should remain under the user's control on the authorized service.

For a personal-use access inquiry, see the ready-to-send [provider request template](./PROVIDER-ACCESS-REQUEST.txt). Contact details should be verified on IRCTC's current official website before sending.

Tatkal timings and eligibility can be subject to railway rules; confirm current rules and the relevant train's details on the official service. This app does not poll or reload IRCTC, select seats, submit passenger details, or make payments. The user must continue manually on the official service.

## Station directory source

The bundled directory in `data/stations.js` is a reduced copy of the `stations.json` dataset from [prasenjit-27/Indian-Railway-Data](https://github.com/prasenjit-27/Indian-Railway-Data), pinned to commit `1dc0ddbc6a06b09ef69d4825ff3127c1f29640fa`. Entries without a usable code/name and placeholder `XX-`/`YY-` entries were excluded. The dataset is community-maintained, may be incomplete or out of date, and is only for local input suggestions—not official confirmation of station service or seat availability. Its MIT license is included in [data/STATION-DATA-LICENSE.txt](./data/STATION-DATA-LICENSE.txt).

## Train route source

The compact route index in `data/trains.js` contains 2,858 routes derived from `trains_dict.json` and `stations_dict.json` in [BhanuTeella/Indian-Railways-Data](https://github.com/BhanuTeella/Indian-Railways-Data), pinned to commit `31b2e1e26395c7ff267b00c843f689c195471d6b`. The upstream repository marks its data CC0 1.0; see [data/TRAIN-ROUTES-SOURCE.txt](./data/TRAIN-ROUTES-SOURCE.txt) for attribution and license details. The source is community-maintained and provided without accuracy or freshness guarantees. Route matches are suggestions only, not live running information or seat availability.
