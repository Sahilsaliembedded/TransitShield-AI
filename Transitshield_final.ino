
#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>

// ===== Wi-Fi Configuration =====
const char* WIFI_SSID = "Transitshield";
const char* WIFI_PASSWORD = "Transitshield1234";

// ===== TransitShield AI Backend =====
const char* API_URL =
  "http://10.76.120.12:3000/api/sensor-data";

// Must match the backend's configured device key.
// If authentication is disabled in your backend, set this to "".
const char* DEVICE_API_KEY = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

// ===== DHT22 Configuration =====
#define DHT_PIN 27
#define DHT_TYPE DHT22

DHT dht(DHT_PIN, DHT_TYPE);

// ===== Shipment Configuration =====
const char* SHIPMENT_ID = "SHIP001";
const char* DEVICE_ID = "TS-ESP32-001";

unsigned long lastSendTime = 0;
const unsigned long SEND_INTERVAL = 15000;

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) {
    return;
  }

  Serial.print("Connecting to Wi-Fi: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startTime = millis();

  while (WiFi.status() != WL_CONNECTED &&
         millis() - startTime < 20000) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("Wi-Fi connected!");
    Serial.print("ESP32 IP: ");
    Serial.println(WiFi.localIP());
    Serial.print("Signal: ");
    Serial.print(WiFi.RSSI());
    Serial.println(" dBm");
  } else {
    Serial.println("Wi-Fi connection failed.");
  }
}

void sendToBackend(float temperature, float humidity) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Wi-Fi unavailable. Upload skipped.");
    return;
  }

  // Construct JSON manually; no ArduinoJson required.
  String payload = "{";
  payload += "\"shipmentId\":\"" + String(SHIPMENT_ID) + "\",";
  payload += "\"deviceId\":\"" + String(DEVICE_ID) + "\",";
  payload += "\"temperature\":" + String(temperature, 2) + ",";
  payload += "\"humidity\":" + String(humidity, 2) + ",";
  payload += "\"shockDetected\":false,";
  payload += "\"alertStatus\":\"";

  if (temperature < 2.0 || temperature > 8.0) {
    payload += "ALERT";
  } else {
    payload += "NORMAL";
  }

  payload += "\"}";

  Serial.println("Sending data to backend...");
  Serial.println(payload);

  WiFiClient client;
  HTTPClient http;

  http.setConnectTimeout(8000);
  http.setTimeout(8000);

  if (!http.begin(client, API_URL)) {
    Serial.println("Could not initialize HTTP connection.");
    return;
  }

  http.addHeader("Content-Type", "application/json");

  if (strlen(DEVICE_API_KEY) > 0 &&
      String(DEVICE_API_KEY) != "YOUR_DEVICE_API_KEY") {
    http.addHeader("x-device-key", DEVICE_API_KEY);
  }

  int httpCode = http.POST(payload);

  if (httpCode > 0) {
    Serial.print("HTTP response code: ");
    Serial.println(httpCode);

    Serial.print("Backend response: ");
    Serial.println(http.getString());

    if (httpCode >= 200 && httpCode < 300) {
      Serial.println("Backend accepted the request.");
    } else {
      Serial.println("Backend returned an HTTP error.");
    }
  } else {
    Serial.print("HTTP connection failed: ");
    Serial.println(http.errorToString(httpCode));
    Serial.println("Check server IP, port, firewall, and network.");
  }

  http.end();
}

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("===== TransitShield AI =====");

  dht.begin();
  connectWiFi();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (millis() - lastSendTime >= SEND_INTERVAL) {
    lastSendTime = millis();

    float humidity = dht.readHumidity();
    float temperature = dht.readTemperature();

    if (isnan(temperature) || isnan(humidity)) {
      Serial.println("DHT22 reading failed. Check sensor wiring.");
      return;
    }

    Serial.println("\n----- Shipment Sensor Data -----");
    Serial.print("Temperature: ");
    Serial.print(temperature);
    Serial.println(" C");

    Serial.print("Humidity: ");
    Serial.print(humidity);
    Serial.println(" %");

    sendToBackend(temperature, humidity);
  }
}
