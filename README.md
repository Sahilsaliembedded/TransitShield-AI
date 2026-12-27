# TransitShield AI API

The repository currently contains the Node.js API and its served dashboard. It
does not contain ESP32/Arduino firmware. The API listens on port `3000` unless
`PORT` is set and binds to `0.0.0.0` so a device on the same LAN can reach it.
Firestore uses the existing named database
`ai-studio-transitshieldais-10c5f209-5217-4e73-8375-555a52e78be7` and collection
`sensor_readings`.

## Local setup

Requirements: Node.js 22.x and npm. From the project directory in PowerShell:

```powershell
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` and set `FIREBASE_PROJECT_ID` to the project ID belonging to the
existing Firebase configuration. The backend supports Firebase Application
Default Credentials (ADC); for local development, sign in with the Google Cloud
CLI using `gcloud auth application-default login`, or set
`GOOGLE_APPLICATION_CREDENTIALS` to the full path of a service-account JSON
file stored outside this repository. The account needs Firestore access to the
configured database.

Alternatively, `FIREBASE_SERVICE_ACCOUNT_BASE64` may contain the Base64-encoded
service-account JSON. Supply it only through a local ignored `.env` file or a
deployment secret manager. Never commit it, put it in Arduino firmware, or
include it in browser code.

Set `DEVICE_API_KEY` in `.env` to a long random secret before connecting a
device. When set, the same key is required in the `x-device-key` header for
both ingestion and reading requests. When unset, those API routes do not
enforce key authentication; keep it set outside an isolated local test. The
dashboard asks for the key at runtime and only keeps it in page memory. Do not
use this shared-key dashboard model for a public multi-user deployment; add
user authentication and authorization before exposing shipment records
publicly.

If the dashboard reports that the API requires `DEVICE_API_KEY`, enter the
configured key in its Device API key field; do not put the key in dashboard
source code. If `/health` returns `503` with `Firestore is unavailable`, check
the backend's Application Default Credentials or configured service-account
credentials and Firestore access. A successful `/health` response is required
to confirm the backend can currently read the configured Firestore database.

Start the backend:

```powershell
npm start
```

Open the dashboard at <http://localhost:3000/>. Do not open the HTML as a
`file://` page: the dashboard is served by Express so its API requests use the
backend origin. Its API base URL defaults to the current origin; use
`http://localhost:3000` for local development. When opening the dashboard on
another device, browse to `http://<LAPTOP_LAN_IP>:3000/`; if the dashboard is
hosted separately, set its API base URL to `http://<LAPTOP_LAN_IP>:3000` and
add that dashboard's exact origin to `CORS_ORIGINS` in `.env`. CORS is disabled
for cross-origin browser requests unless an origin is explicitly listed.

The dashboard fetches recent Firestore API records first, refreshes every 30
seconds without overlapping requests, and does not create simulated readings.
It supports shipment/device filters, reports API connection and last successful
update status, and flags sensor readings older than 60 seconds. If Firestore
readback fails, it clearly labels the temporary memory fallback instead of
claiming Firestore data was retrieved. The dashboard requests only the latest
10 Firestore readings to reduce read usage.
When the readings API returns `429`, inspect Firestore usage/quotas in the
Google Cloud Console; the dashboard backs off before retrying.

## Temporary in-memory demo fallback

After a valid authenticated `POST /api/sensor-data`, the backend keeps the
latest received payload for each device in a cache bounded to 100 devices.
This cache contains only recognized sensor payload fields and is lost whenever
the backend process restarts. It is not a replacement for Firestore.

If Firestore readback fails, either dashboard requests
`GET /api/sensor-readings/latest?limit=10` with the same `x-device-key`.
Optional `shipmentId` and `deviceId` filters are supported. The response is
`{ success, source: "memory-cache", backendConnected, firestoreReadbackAvailable,
cacheCapacity, count, latestReading, readings }`; each reading contains
`deviceId`, `shipmentId`, `serverReceivedAt`, and the actual accepted incoming
payload under `payload`. An empty cache returns `count: 0`, `latestReading:
null`, and an empty array; the dashboard displays “Waiting for real sensor
data.” The fallback dashboard banner explicitly states that Firestore
readback is unavailable.

After restarting the backend, let the actual ESP32 send a new POST to
`/api/sensor-data` so its payload enters this process's memory cache. Do not
use a made-up test reading for the presentation demo. Then test the fallback
route using the configured key:

```powershell
$secureKey = Read-Host 'Device API key' -AsSecureString
$plainKey = [System.Net.NetworkCredential]::new('', $secureKey).Password
$headers = @{ 'x-device-key' = $plainKey }
Invoke-RestMethod -Uri 'http://localhost:3000/api/sensor-readings/latest?limit=10&shipmentId=SHIP001&deviceId=TS-ESP32-001' -Headers $headers
Remove-Variable plainKey, secureKey, headers
```

An empty result means no valid ESP32 POST has reached this backend process
since its last restart. A successful memory-cache response does not mean
Firestore readback is fixed; check the sanitized `Failed to retrieve sensor
readings` server log separately.

The existing Firestore route remains `GET /api/sensor-readings`. Its
server-side error log includes sanitized Firestore error code/message details;
the browser receives only a safe error response. To open the standalone
Downloads dashboard without `file://` CORS restrictions, serve that directory
over HTTP (for example `python -m http.server 8080`), set
`CORS_ORIGINS=http://localhost:8080` in `.env`, restart the backend, then open
<http://localhost:8080/>. The Express-served dashboard is at
<http://localhost:3000/>.

## API tests

Test health and database connectivity from PowerShell:

```powershell
Invoke-RestMethod -Uri http://localhost:3000/health
```

Create a payload in the PowerShell session. Null is used for any sensor value
that is not available; the service will not replace it with a fabricated zero:

```powershell
$payload = @'
{
  "shipmentId": "SHP-2026-9041",
  "deviceId": "ESP32-01",
  "temperature": 5.4,
  "insideTemperature": 5.4,
  "outsideTemperature": 23.1,
  "humidity": 54.2,
  "shockDetected": false,
  "accelerationX": 0.02,
  "accelerationY": -0.01,
  "accelerationZ": 9.79,
  "shockMagnitude": 0.03,
  "latitude": 12.9716,
  "longitude": 77.5946,
  "deviceTimestamp": "2026-10-28T17:20:00Z",
  "alertStatus": "NORMAL"
}
'@
```

When `DEVICE_API_KEY` is set, include it in the request header. Do not paste
the real key into a committed script:

```powershell
$headers = @{ "x-device-key" = "YOUR_DEVICE_API_KEY" }
Invoke-RestMethod -Uri http://localhost:3000/api/sensor-data `
  -Method Post -Headers $headers -ContentType "application/json" -Body $payload
```

If `DEVICE_API_KEY` is intentionally unset for an isolated local test, omit
`-Headers $headers`. A successful response is returned only after Firestore
confirms the write:

```json
{
  "success": true,
  "message": "Sensor reading saved",
  "id": "Firestore-generated-document-id",
  "shipmentId": "SHP-2026-9041",
  "deviceId": "ESP32-01",
  "firestoreSaved": true
}
```

Get the latest records (the dashboard uses this same endpoint):

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/sensor-readings?limit=50" `
  -Headers $headers
```

`limit` must be from 1 to 100. Optional `shipmentId` and `deviceId` query
parameters filter the returned recent page. The dashboard reads up to 100
recent records before applying those filters. Missing/invalid identifiers and
invalid non-null numeric values return `400`; a wrong configured key returns
`401`; Firestore read/write failures return a non-success status and do not
claim a successful save.

## ESP32 on the same network

1. Connect the laptop running the API and the ESP32 to the same Wi-Fi/LAN.
2. Find the laptop's LAN IPv4 address with `ipconfig` (the active Wi-Fi
   adapter's IPv4 address, not `127.0.0.1`).
3. Allow inbound TCP port `3000` through the laptop firewall for the private
   network, if prompted or required.
4. Configure the firmware's POST URL as
   `http://<LAPTOP_LAN_IP>:3000/api/sensor-data`; send the JSON field names
   above and set `x-device-key` to the configured device key. The server is
   bound to `0.0.0.0`; `localhost` on the ESP32 would refer to the ESP32 itself.
5. Test the URL from a second device on that LAN before debugging sensor
   wiring. Use HTTPS and a restricted network for deployments beyond a
   controlled local demo.

## Dashboard behavior

The dashboard at `/` shows the latest real Firestore record, sensor
availability, 2–8 °C temperature excursions, shock state and magnitude,
coordinates with a map link for valid GPS values, device timestamp, overall
status, and recent history. A missing inside temperature is `SENSOR ERROR`;
an excursion or detected shock is `ALERT`. Missing readings are labeled
`Sensor unavailable`, distinct from actual numeric readings including zero.

## Deployment

Deploy `server.js` and `public/` to a Node.js 22 service. Configure
`PORT` (if required by the platform), `FIREBASE_PROJECT_ID`, `DEVICE_API_KEY`,
and the platform's supported Firebase credentials mechanism in the service's
secret/environment settings. Prefer workload identity/Application Default
Credentials or a managed secret store. Grant the runtime identity only the
Firestore permissions it needs. Do not deploy a service-account JSON file in
the repository or frontend. Expose the backend over HTTPS, restrict allowed
origins and network access appropriately, and implement user-level dashboard
authentication before exposing readings to public users.
