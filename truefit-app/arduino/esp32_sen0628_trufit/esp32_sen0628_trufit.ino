#include <DFRobot_MatrixLidar.h>

/*
 * =========================================================================================
 * TruFit App – DFRobot SEN0628 8x8 ToF Matrix Distance Sensor with ESP32
 * File: esp32_sen0628_trufit.ino
 * =========================================================================================
 *
 * HARDWARE CONNECTIONS:
 * -----------------------------------------------------------------------------------------
 * Sensor: DFRobot SEN0628 (Gravity: RP2040 8x8 Matrix ToF LiDAR Ranging Sensor)
 * Microcontroller: ESP32 Dev Module (ESP-WROOM-32 / NodeMCU-32S / ESP32-S3)
 *
 * 1. Physical Hardware Switch on SEN0628:
 *    - Locate the physical slide switch on the SEN0628 board.
 *    - MUST BE SWITCHED TO 'I2C' mode (NOT UART).
 *    - Note: If you flip the switch, cycle power to the sensor for changes to take effect.
 *
 * 2. Wiring to ESP32:
 *    - SEN0628 VCC  (Red)   --> ESP32 3.3V (or VIN/5V, 3.3V logic compatible)
 *    - SEN0628 GND  (Black) --> ESP32 GND
 *    - SEN0628 SCL  (Blue)  --> ESP32 GPIO 22 (Default I2C SCL)
 *    - SEN0628 SDA  (Green) --> ESP32 GPIO 21 (Default I2C SDA)
 *
 * REQUIRED ARDUINO LIBRARIES:
 * -----------------------------------------------------------------------------------------
 * 1. DFRobot_MatrixLidar:
 *    - Download from GitHub: https://github.com/DFRobot/DFRobot_MatrixLidar
 *    - In Arduino IDE: Sketch -> Include Library -> Add .ZIP Library...
 * 2. Wire (Built-in with Arduino)
 * 3. WiFi & HTTPClient (Built-in with ESP32 board package)
 *
 * COMMUNICATION MODES SUPPORTED:
 * -----------------------------------------------------------------------------------------
 * Mode A: High-Speed USB Serial (Default & Recommended)
 *         Plug ESP32 into computer USB port. Streams JSON 8x8 matrix at 115200 baud.
 * Mode B: Wi-Fi HTTP Stream (Optional)
 *         Set your Wi-Fi SSID and backend IP below. Automatically POSTs to Flask backend.
 * =========================================================================================
 */

#include <Wire.h>
#include "DFRobot_MatrixLidar.h"
#include <WiFi.h>
#include <HTTPClient.h>

// -----------------------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------------------
#define SENSOR_I2C_ADDR 0x33    // Default SEN0628 I2C Address (0x33, can be 0x30..0x33)
#define SDA_PIN         21      // ESP32 default I2C SDA
#define SCL_PIN         22      // ESP32 default I2C SCL
#define STATUS_LED      2       // Onboard ESP32 LED (GPIO 2)
#define SAMPLE_INTERVAL_MS 150  // Sensor polling interval (~6.6 Hz refresh rate)

// Wi-Fi Configuration (Leave SSID blank "" to run exclusively in USB Serial mode)
const char* WIFI_SSID     = "";                   // Enter your Wi-Fi name if using Wi-Fi mode
const char* WIFI_PASSWORD = "";                   // Enter your Wi-Fi password
const char* BACKEND_URL   = "http://192.168.1.100:5000/api/sensor/stream"; // Replace with your PC IP

// -----------------------------------------------------------------------------------------
// GLOBALS
// -----------------------------------------------------------------------------------------
DFRobot_MatrixLidar_I2C tof(SENSOR_I2C_ADDR);
uint16_t sensor_buf[64]; // Holds 64 depth measurements (8x8 grid) in millimeters
unsigned long last_sample_time = 0;
bool wifi_enabled = false;

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED, OUTPUT);
  digitalWrite(STATUS_LED, LOW);

  delay(1000);
  Serial.println();
  Serial.println("=================================================");
  Serial.println("TruFit: Initializing DFRobot SEN0628 8x8 ToF...");
  Serial.println("=================================================");

  // Initialize I2C bus at 400kHz fast mode
  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setClock(100000);      // 100 kHz is much more stable over jumper wires
  Wire.setTimeOut(50);        // Prevents ESP32 from freezing if a glitch occurs

  // Initialize SEN0628 Sensor
  uint8_t init_retries = 0;
  while (tof.begin() != 0) {
    init_retries++;
    digitalWrite(STATUS_LED, !digitalRead(STATUS_LED));
    Serial.print("{\"status\":\"error\",\"code\":\"INIT_FAILED\",\"attempt\":");
    Serial.print(init_retries);
    Serial.println(",\"message\":\"Sensor not found on I2C address 0x33. Verify SDA=21, SCL=22 and check physical I2C switch.\"}");
    delay(1000);
  }

  // Set ranging mode to 8x8 matrix
  while (tof.setRangingMode(eMatrix_8X8) != 0) {
    Serial.println("{\"status\":\"error\",\"code\":\"MODE_FAILED\",\"message\":\"Failed to set eMatrix_8X8 ranging mode.\"}");
    delay(1000);
  }

  Serial.println("{\"status\":\"ready\",\"message\":\"SEN0628 8x8 Matrix LiDAR initialized successfully.\"}");
  digitalWrite(STATUS_LED, HIGH);

  // Connect to Wi-Fi if credentials are provided
  if (strlen(WIFI_SSID) > 0) {
    Serial.print("{\"status\":\"info\",\"message\":\"Connecting to Wi-Fi: ");
    Serial.print(WIFI_SSID);
    Serial.println("\"}");
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    int wifi_timeout = 0;
    while (WiFi.status() != WL_CONNECTED && wifi_timeout < 20) {
      delay(500);
      Serial.print(".");
      wifi_timeout++;
    }

    if (WiFi.status() == WL_CONNECTED) {
      wifi_enabled = true;
      Serial.println();
      Serial.print("{\"status\":\"info\",\"wifi_connected\":true,\"ip\":\"");
      Serial.print(WiFi.localIP());
      Serial.println("\"}");
    } else {
      Serial.println();
      Serial.println("{\"status\":\"warning\",\"wifi_connected\":false,\"message\":\"Wi-Fi timeout. Continuing in USB Serial mode.\"}");
    }
  }
}

void loop() {
  unsigned long now = millis();
  if (now - last_sample_time < SAMPLE_INTERVAL_MS) {
    return;
  }
  last_sample_time = now;

  // Retrieve raw 8x8 distance data points (uint16_t values in millimeters)
  uint8_t ret = tof.getAllData(sensor_buf);

  // Build clean JSON string
  // Format: {"status":"ok","unit":"mm","timestamp_ms":12345,"grid":[[...],[...],...]}
  String jsonStr = "{\"status\":\"ok\",\"unit\":\"mm\",\"timestamp_ms\":";
  jsonStr += String(now);
  jsonStr += ",\"grid\":[";

  for (uint8_t r = 0; r < 8; r++) {
    jsonStr += "[";
    for (uint8_t c = 0; c < 8; c++) {
      uint16_t dist_mm = sensor_buf[r * 8 + c];
      jsonStr += String(dist_mm);
      if (c < 7) jsonStr += ",";
    }
    jsonStr += "]";
    if (r < 7) jsonStr += ",";
  }
  jsonStr += "]}";

  // 1. Output directly over USB Serial (for backend serial connection)
  Serial.println(jsonStr);

  // 2. Optional: POST to Backend over Wi-Fi
  if (wifi_enabled && WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(BACKEND_URL);
    http.addHeader("Content-Type", "application/json");
    int httpResponseCode = http.POST(jsonStr);
    http.end();
  }

  // Quick heartbeat toggle on LED
  digitalWrite(STATUS_LED, (now / 500) % 2 == 0 ? HIGH : LOW);
}
