require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const {
  initializeApp,
  getApps,
  cert,
} = require("firebase-admin/app");
const {
  getFirestore,
  FieldValue,
  Timestamp,
} = require("firebase-admin/firestore");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PROJECT_ID =
  process.env.GCLOUD_PROJECT ||
  process.env.FIREBASE_PROJECT_ID ||
  "transitshield-ai";
const DATABASE_ID =
  "ai-studio-transitshieldais-10c5f209-5217-4e73-8375-555a52e78be7";
const COLLECTION = "sensor_readings";
const MAX_CACHED_DEVICES = 100;
const cachedSensorReadings = new Map();
const SENSOR_PAYLOAD_FIELDS = [
  "temperature",
  "insideTemperature",
  "ds18b20Temperature",
  "outsideTemperature",
  "dht22Temperature",
  "humidity",
  "shockDetected",
  "accelerationX",
  "accelerationY",
  "accelerationZ",
  "shockMagnitude",
  "latitude",
  "longitude",
  "deviceTimestamp",
  "gpsTimestamp",
  "rtcTimestamp",
  "gpsValid",
  "rtcValid",
  "mpuAvailable",
  "buzzerActive",
  "batteryPct",
  "alertStatus",
];
const allowedCorsOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

function isNumericInput(value) {
  return (
    (typeof value === "number" ||
      (typeof value === "string" && value.trim() !== "")) &&
    Number.isFinite(Number(value))
  );
}

function getNullableNumber(body, field, aliases = []) {
  const key = [field, ...aliases].find(
    (candidate) => body[candidate] != null
  );
  if (!key) return { value: null };
  if (!isNumericInput(body[key])) {
    return { error: `${field} must be a valid number or null` };
  }
  return { value: Number(body[key]) };
}

function isValidDeviceKey(req) {
  const expectedKey = process.env.DEVICE_API_KEY;
  return !expectedKey || req.get("x-device-key") === expectedKey;
}

function serializeValue(value) {
  if (value instanceof Timestamp || value instanceof Date) {
    return value.toDate
      ? value.toDate().toISOString()
      : value.toISOString();
  }
  if (Array.isArray(value)) return value.map(serializeValue);
  if (value && typeof value === "object") {
    if (
      typeof value.toDate === "function" &&
      typeof value.toMillis === "function"
    ) {
      return value.toDate().toISOString();
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        serializeValue(item),
      ])
    );
  }
  return value;
}

function getFirestoreErrorDetails(error) {
  const code =
    typeof error?.code === "string" || typeof error?.code === "number"
      ? String(error.code)
      : "unknown";
  const message =
    typeof error?.message === "string"
      ? error.message
      : "Unknown Firestore error";

  return {
    code,
    message: message
      .replace(
        /-----BEGIN [^-]+-----[\s\S]*?-----END [^-]+-----/gi,
        "[REDACTED PRIVATE KEY]"
      )
      .replace(
        /(authorization\s*[:=]\s*bearer\s+)[^\s,;]+/gi,
        "$1[REDACTED]"
      )
      .replace(
        /(api[_-]?key|private[_-]?key|client_secret|access_token|refresh_token)\s*[:=]\s*["']?[^,\s"']+/gi,
        "$1=[REDACTED]"
      ),
  };
}

function cacheSensorReading(deviceId, shipmentId, body) {
  const payload = Object.fromEntries(
    SENSOR_PAYLOAD_FIELDS
      .filter((field) => Object.hasOwn(body, field))
      .map((field) => [field, body[field]])
  );
  const entry = {
    deviceId,
    shipmentId,
    serverReceivedAt: new Date().toISOString(),
    payload,
  };

  cachedSensorReadings.delete(deviceId);
  cachedSensorReadings.set(deviceId, entry);
  if (cachedSensorReadings.size > MAX_CACHED_DEVICES) {
    const oldestDeviceId = cachedSensorReadings.keys().next().value;
    cachedSensorReadings.delete(oldestDeviceId);
  }
}

// Firebase Admin credentials must only be supplied through server environment
// variables or the deployment platform's application-default credentials.
if (getApps().length === 0) {
  const encodedCredentials = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (encodedCredentials) {
    let serviceAccount;
    try {
      serviceAccount = JSON.parse(
        Buffer.from(encodedCredentials, "base64").toString("utf8")
      );
    } catch {
      throw new Error(
        "FIREBASE_SERVICE_ACCOUNT_BASE64 must contain valid Base64-encoded JSON"
      );
    }
    if (serviceAccount.project_id !== PROJECT_ID) {
      throw new Error("Firebase service account project does not match project configuration");
    }
    initializeApp({
      credential: cert(serviceAccount),
      projectId: PROJECT_ID,
    });
  } else {
    initializeApp({ projectId: PROJECT_ID });
  }
}

const db = getFirestore(getApps()[0], DATABASE_ID);

app.use(
  cors({
    origin(origin, callback) {
      callback(null, Boolean(origin && allowedCorsOrigins.includes(origin)));
    },
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", async (req, res) => {
  try {
    await db.collection(COLLECTION).limit(1).get();
    return res.json({
      success: true,
      status: "ok",
      service: "TransitShield API",
      projectId: PROJECT_ID,
      collection: COLLECTION,
      databaseConnected: true,
    });
  } catch (error) {
    console.error(
      "Health check failed:",
      JSON.stringify(getFirestoreErrorDetails(error))
    );
    return res.status(503).json({
      success: false,
      status: "error",
      databaseConnected: false,
      error: "Firestore is unavailable",
    });
  }
});

app.post("/api/sensor-data", async (req, res) => {
  try {
    if (!isValidDeviceKey(req)) {
      return res.status(401).json({
        success: false,
        error: "Invalid or missing device key",
      });
    }
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({
        success: false,
        error: "A JSON object is required",
      });
    }

    const body = req.body;
    const shipmentId =
      typeof body.shipmentId === "string" ? body.shipmentId.trim() : "";
    const deviceId =
      typeof body.deviceId === "string" ? body.deviceId.trim() : "";
    if (
      !shipmentId ||
      !deviceId ||
      shipmentId.length > 128 ||
      deviceId.length > 128
    ) {
      return res.status(400).json({
        success: false,
        error:
          "shipmentId and deviceId are required strings (max 128 characters)",
      });
    }

    const numericFields = {
      temperature: ["temperature"],
      insideTemperature: ["insideTemperature", "ds18b20Temperature"],
      outsideTemperature: ["outsideTemperature", "dht22Temperature"],
      humidity: ["humidity"],
      accelerationX: ["accelerationX"],
      accelerationY: ["accelerationY"],
      accelerationZ: ["accelerationZ"],
      shockMagnitude: ["shockMagnitude"],
      latitude: ["latitude"],
      longitude: ["longitude"],
      batteryPct: ["batteryPct"],
    };
    const values = {};
    for (const [field, aliases] of Object.entries(numericFields)) {
      const result = getNullableNumber(body, field, aliases);
      if (result.error) {
        return res.status(400).json({ success: false, error: result.error });
      }
      values[field] = result.value;
    }

    if (values.humidity !== null && (values.humidity < 0 || values.humidity > 100)) {
      return res.status(400).json({
        success: false,
        error: "humidity must be between 0 and 100",
      });
    }
    if (
      (values.latitude !== null &&
        (values.latitude < -90 || values.latitude > 90)) ||
      (values.longitude !== null &&
        (values.longitude < -180 || values.longitude > 180)) ||
      (values.shockMagnitude !== null && values.shockMagnitude < 0) ||
      (values.batteryPct !== null &&
        (values.batteryPct < 0 || values.batteryPct > 100)) ||
      (values.temperature !== null &&
        (values.temperature < -55 || values.temperature > 125)) ||
      (values.insideTemperature !== null &&
        (values.insideTemperature < -55 || values.insideTemperature > 125)) ||
      (values.outsideTemperature !== null &&
        (values.outsideTemperature < -40 || values.outsideTemperature > 80))
    ) {
      return res.status(400).json({
        success: false,
        error: "GPS coordinates or shockMagnitude are outside valid ranges",
      });
    }
    for (const field of [
      "shockDetected",
      "gpsValid",
      "rtcValid",
      "mpuAvailable",
      "buzzerActive",
    ]) {
      if (body[field] != null && typeof body[field] !== "boolean") {
        return res.status(400).json({
          success: false,
          error: `${field} must be a boolean or null`,
        });
      }
    }
    if (
      body.gpsValid === true &&
      (values.latitude === null || values.longitude === null)
    ) {
      return res.status(400).json({
        success: false,
        error: "Valid latitude and longitude are required when gpsValid is true",
      });
    }
    if (
      body.alertStatus != null &&
      (typeof body.alertStatus !== "string" || body.alertStatus.length > 40)
    ) {
      return res.status(400).json({
        success: false,
        error: "alertStatus must be a string of at most 40 characters or null",
      });
    }
    for (const field of ["deviceTimestamp", "gpsTimestamp", "rtcTimestamp"]) {
      if (
        body[field] != null &&
        (typeof body[field] !== "string" || body[field].length > 100)
      ) {
        return res.status(400).json({
          success: false,
          error: `${field} must be a string of at most 100 characters or null`,
        });
      }
    }

    const insideTemperature =
      values.insideTemperature ?? values.temperature;
    const temperature = values.temperature ?? insideTemperature;
    const hasAlert =
      body.shockDetected === true ||
      (insideTemperature !== null &&
        (insideTemperature < 2 || insideTemperature > 8));
    const reading = {
      shipmentId,
      deviceId,
      temperature,
      insideTemperature,
      outsideTemperature: values.outsideTemperature,
      humidity: values.humidity,
      shockDetected: body.shockDetected ?? null,
      accelerationX: values.accelerationX,
      accelerationY: values.accelerationY,
      accelerationZ: values.accelerationZ,
      shockMagnitude: values.shockMagnitude,
      latitude: values.latitude,
      longitude: values.longitude,
      deviceTimestamp: body.deviceTimestamp ?? null,
      gpsTimestamp: body.gpsTimestamp ?? null,
      rtcTimestamp: body.rtcTimestamp ?? null,
      gpsValid: body.gpsValid ?? null,
      rtcValid: body.rtcValid ?? null,
      mpuAvailable: body.mpuAvailable ?? null,
      buzzerActive: body.buzzerActive ?? null,
      batteryPct: values.batteryPct,
      alertStatus: hasAlert
        ? "ALERT"
        : insideTemperature === null
          ? "SENSOR ERROR"
          : body.alertStatus ?? "NORMAL",
      connectivity: "online",
      source: "esp32_hardware",
      receivedAt: FieldValue.serverTimestamp(),
    };

    cacheSensorReading(deviceId, shipmentId, body);

    // Respond only after Firestore confirms the write.
    const document = await db.collection(COLLECTION).add(reading);
    console.log("Saved sensor reading:", deviceId, document.id);
    return res.status(201).json({
      success: true,
      message: "Sensor reading saved",
      id: document.id,
      shipmentId,
      deviceId,
      firestoreSaved: true,
    });
  } catch (error) {
    console.error(
      "Failed to save sensor reading:",
      JSON.stringify(getFirestoreErrorDetails(error))
    );
    return res.status(500).json({
      success: false,
      error: "Failed to save sensor reading",
    });
  }
});

app.get("/api/sensor-readings/latest", (req, res) => {
  if (!isValidDeviceKey(req)) {
    return res.status(401).json({
      success: false,
      error: "Invalid or missing device key",
    });
  }

  const limit = Number(req.query.limit ?? 10);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_CACHED_DEVICES) {
    return res.status(400).json({
      success: false,
      error: `limit must be an integer from 1 to ${MAX_CACHED_DEVICES}`,
    });
  }

  let readings = [...cachedSensorReadings.values()].reverse();
  if (typeof req.query.shipmentId === "string") {
    readings = readings.filter(
      (reading) => reading.shipmentId === req.query.shipmentId
    );
  }
  if (typeof req.query.deviceId === "string") {
    readings = readings.filter(
      (reading) => reading.deviceId === req.query.deviceId
    );
  }
  readings = readings.slice(0, limit);

  return res.json({
    success: true,
    source: "memory-cache",
    backendConnected: true,
    firestoreReadbackAvailable: false,
    cacheCapacity: MAX_CACHED_DEVICES,
    count: readings.length,
    latestReading: readings[0] || null,
    readings,
  });
});

app.get("/api/sensor-readings", async (req, res) => {
  if (!isValidDeviceKey(req)) {
    return res.status(401).json({
      success: false,
      error: "Invalid or missing device key",
    });
  }

  const limit = Number(req.query.limit ?? 50);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({
      success: false,
      error: "limit must be an integer from 1 to 100",
    });
  }

  try {
    const snapshot = await db
      .collection(COLLECTION)
      .orderBy("receivedAt", "desc")
      .limit(limit)
      .get();
    let readings = snapshot.docs.map((document) => ({
      id: document.id,
      ...document.data(),
    }));

    if (typeof req.query.shipmentId === "string") {
      readings = readings.filter(
        (reading) => reading.shipmentId === req.query.shipmentId
      );
    }
    if (typeof req.query.deviceId === "string") {
      readings = readings.filter(
        (reading) => reading.deviceId === req.query.deviceId
      );
    }

    const output = readings.map(serializeValue);
    return res.json({
      success: true,
      databaseConnected: true,
      count: output.length,
      latestReading: output[0] || null,
      readings: output,
    });
  } catch (error) {
    console.error(
      "Failed to retrieve sensor readings:",
      JSON.stringify(getFirestoreErrorDetails(error))
    );
    const quotaExceeded =
      error?.code === 8 ||
      error?.code === "8" ||
      error?.code === "RESOURCE_EXHAUSTED";
    if (quotaExceeded) {
      res.set("Retry-After", "60");
    }
    return res.status(quotaExceeded ? 429 : 500).json({
      success: false,
      databaseConnected: false,
      error: quotaExceeded
        ? "Firestore read quota exceeded; retry later"
        : "Failed to retrieve sensor readings",
    });
  }
});

app.use((error, req, res, next) => {
  console.error(
    "Request parsing failed:",
    error.type || "invalid_request"
  );
  return res.status(error.status === 413 ? 413 : 400).json({
    success: false,
    error: error.status === 413 ? "Request body is too large" : "Invalid JSON request",
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "Route not found",
    path: req.path,
    availableRoutes: [
      "GET /health",
      "POST /api/sensor-data",
      "GET /api/sensor-readings/latest",
      "GET /api/sensor-readings",
    ],
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("TransitShield AI API is running");
  console.log("Project:", PROJECT_ID);
  console.log("Firestore database:", DATABASE_ID);
  console.log("Collection:", COLLECTION);
  console.log("Port:", PORT);
  console.log(`Health: http://localhost:${PORT}/health`);
  console.log(`Dashboard: http://localhost:${PORT}/`);
});
