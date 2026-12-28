# 🚚 TransitShield AI
### Smart Pharmaceutical Cold-Chain Shipment Monitoring System

**TransitShield AI** is an IoT-based smart pharmaceutical cold-chain monitoring system designed to monitor and track shipment conditions during transportation. It uses an ESP32 microcontroller and multiple sensors to collect environmental and physical movement data, helping identify conditions that may affect the quality and safety of pharmaceutical products.

The system monitors temperature, humidity, and shock conditions, with GPS-based location tracking included in the project scope. Sensor readings are transmitted to a Node.js backend and stored in Firebase Firestore for monitoring and analysis.

---

## 📌 Table of Contents

- [Introduction](#-introduction)
- [Problem Statement](#-problem-statement)
- [Proposed Solution](#-proposed-solution)
- [Objectives](#-objectives)
- [Key Features](#-key-features)
- [System Architecture](#-system-architecture)
- [Hardware Components](#-hardware-components)
- [Software and Technologies](#-software-and-technologies)
- [Working Principle](#-working-principle)
- [Project Structure](#-project-structure)
- [Implementation Status](#-implementation-status)
- [Applications](#-applications)
- [Advantages](#-advantages)
- [Future Scope](#-future-scope)
- [Getting Started](#-getting-started)
- [Team Members](#-team-members)
- [My Contributions](#-my-contributions)
- [Acknowledgements](#-acknowledgements)

---

## 📖 Introduction

Pharmaceutical products such as vaccines, medicines, and other temperature-sensitive medical supplies require controlled environmental conditions during storage and transportation.

The cold chain is a temperature-controlled supply chain that maintains the required conditions from the manufacturing facility to the final destination.

Traditional monitoring methods may not provide continuous visibility into shipment conditions. TransitShield AI aims to improve shipment monitoring using IoT technology by collecting sensor readings and sending them to a centralized system.

The project focuses on monitoring environmental conditions, detecting physical shocks, and supporting shipment tracking.

## ⚠️ Problem Statement

During pharmaceutical transportation, several challenges can affect product quality:

- **Temperature Variations:** Changes in temperature may damage sensitive pharmaceutical products.
- **Humidity Changes:** Uncontrolled humidity can affect certain medicines and packaging.
- **Physical Shocks:** Rough handling and vibrations may damage fragile shipments.
- **Limited Monitoring:** Traditional methods may not provide continuous shipment-condition information.
- **Connectivity Issues:** Network interruptions can affect real-time data transmission.

## 💡 Proposed Solution

TransitShield AI proposes an IoT-based monitoring device using an ESP32 and multiple sensors.

The device collects temperature, humidity, and acceleration data from the shipment environment. The collected readings are transmitted to a backend server using HTTP communication and stored in Firebase Firestore.

The system is designed to support condition monitoring, shock detection, shipment history, and GPS-based location tracking.

## 🎯 Objectives

1. To develop an IoT-based pharmaceutical shipment monitoring system.
2. To monitor internal and external temperature conditions.
3. To measure humidity during transportation.
4. To detect physical shocks and vibrations.
5. To transmit sensor data to a backend server.
6. To store sensor readings in Firebase Firestore.
7. To support GPS-based shipment location tracking.
8. To provide a foundation for alerts and shipment-condition analysis.

## 🚀 Key Features

- **Temperature Monitoring:** Uses temperature sensors to monitor shipment conditions.
- **Humidity Monitoring:** Measures surrounding humidity.
- **Shock Detection:** Uses an accelerometer to identify physical shocks and vibrations.
- **GPS Location Tracking:** Intended to provide shipment location information.
- **Cloud Data Storage:** Uses Firebase Firestore to store sensor readings.
- **Backend Communication:** Uses a Node.js and Express backend to receive sensor data.
- **Shipment Monitoring:** Supports shipment identification and historical data tracking.
- **Alert Support:** Designed to identify readings that exceed configured limits.
- **Offline Data Logging:** Planned capability for storing readings locally and synchronizing them when connectivity returns.

## 🏗️ System Architecture

The project follows an IoT-based architecture consisting of four main layers:

1. **Sensing Layer:** Sensors collect temperature, humidity, and acceleration data.
2. **Processing Layer:** ESP32 processes sensor readings and prepares the data.
3. **Communication Layer:** Sensor data is transmitted to the backend through HTTP.
4. **Cloud and Monitoring Layer:** The backend stores readings in Firebase Firestore for further monitoring.

### Data Flow

```text
       Temperature Sensors
       (DHT22 / DS18B20)
                |
                |
       MPU6050 Accelerometer
                |
                v
          ESP32 DevKit
        (Data Processing)
                |
                v
         HTTP Communication
                |
                v
       Node.js / Express API
                |
                v
        Firebase Firestore
                |
                v
       Monitoring Dashboard
```

## 🔧 Hardware Components

| Component | Purpose |
|---|---|
| ESP32 DevKit V1 | Main microcontroller |
| DHT22 | Temperature and humidity monitoring |
| DS18B20 | Internal temperature measurement |
| MPU6050 | Shock and vibration detection |
| DS3231 RTC | Real-time date and time |
| GPS Module | Shipment location tracking |
| Buzzer | Local alert indication |
| MicroSD Module | Local data logging (planned) |

*Some components are part of the planned system and may require additional integration and testing.*

## 💻 Software and Technologies

| Technology | Purpose |
|---|---|
| Embedded C/C++ | ESP32 firmware development |
| Arduino IDE | Programming and uploading firmware |
| Node.js | Backend runtime |
| Express.js | Backend API development |
| Firebase Firestore | Cloud database |
| HTML | Dashboard structure |
| CSS | Dashboard styling |
| JavaScript | Dashboard functionality |
| Git and GitHub | Version control and project hosting |

## ⚙️ Working Principle

1. Sensors are connected to the ESP32 microcontroller.
2. The sensors collect temperature, humidity, and acceleration readings.
3. The ESP32 processes the collected sensor data.
4. The system checks readings against configured threshold values.
5. Sensor information is formatted into a JSON payload.
6. The ESP32 sends the data to the Node.js backend through an HTTP POST request.
7. The backend receives the data and stores it in Firebase Firestore.
8. The stored information can be used for shipment monitoring and historical analysis.

## 📁 Project Structure

```text
TransitShield-AI/
│
├── hardware/
│   ├── TransitShield.ino
│   └── README.md
│
├── backend/
│   ├── server.js
│   ├── package.json
│   └── README.md
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── documentation/
│   ├── project_report.pdf
│   ├── system_architecture.png
│   └── circuit_diagram.png
│
├── images/
│   └── project_demo.png
│
├── .gitignore
└── README.md
```

*This is the proposed repository structure. File names and folders should be adjusted to match the actual uploaded project files.*

## 📊 Implementation Status

| Module | Status |
|---|---|
| ESP32 sensor data collection | Tested |
| HTTP communication with backend | Tested |
| Node.js backend API | Tested |
| Firebase Firestore data upload | Tested |
| Dashboard data retrieval | Under validation |
| GPS integration | Planned / under integration |
| Offline logging and synchronization | Future development |

## 🏥 Applications

- Pharmaceutical transportation
- Vaccine distribution
- Medical supply-chain monitoring
- Cold-storage transportation
- Temperature-sensitive product logistics
- Healthcare inventory transportation

## ✅ Advantages

- Continuous collection of shipment-condition data.
- Monitoring of temperature and humidity.
- Detection of physical shocks and vibrations.
- Centralized sensor-data storage.
- Supports shipment-condition history.
- Expandable IoT architecture.
- Potential to improve visibility during transportation.

## 🔮 Future Scope

- Complete GPS-based real-time shipment tracking.
- Develop a fully integrated web dashboard.
- Implement SMS, email, or mobile notifications.
- Add offline data logging using a MicroSD card.
- Implement automatic synchronization after network recovery.
- Introduce AI-based anomaly detection.
- Add shipment reports and data visualization.
- Improve power efficiency for long-duration transportation.

## 🛠️ Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Sahilsaliembedded/TransitShield-AI.git
```

### 2. Open the Project

```bash
cd TransitShield-AI
```

### 3. Set Up the Hardware

- Connect the ESP32 DevKit V1.
- Connect the required sensors.
- Verify the power supply and wiring.
- Open the firmware in Arduino IDE.
- Select the correct ESP32 board and COM port.

### 4. Set Up the Backend

Navigate to the backend folder:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Configure Firebase credentials securely using environment variables or a protected service-account file.

Start the backend:

```bash
npm start
```

### 5. Connect the ESP32

Configure the Wi-Fi credentials and backend API URL in the ESP32 firmware. Upload the code and open the Serial Monitor to check sensor readings and communication status.

**Security Note:** Never upload Firebase service-account keys, private keys, passwords, API secrets, or `.env` files to GitHub.

## 👨‍💻 Team Members

This project was developed by the following team members as part of the Yantravedh-2026 National Hardware Hackathon.

| Sr. No. | Team Member Name |
|---|---|
| 1 | **Sahil Sali** |
| 2 | **Shubhum Nimse** |
| 3 | **Shivprasad Wayker** |

## 🌟 My Contributions – Sahil Sali

**Role: Team Leader**

- Served as the Team Leader and coordinated project activities.
- Managed team responsibilities and collaboration.
- Contributed to hardware and software integration.
- Worked on ESP32 and sensor integration.
- Contributed to backend and Firebase integration.
- Participated in project development, testing, and troubleshooting.
- Presented the project and explained its working to the judges.

## 📌 Project Information

- **Project Name:** TransitShield AI
- **Event:** Yantravedh-2026 National Hardware Hackathon
- **Category:** Supply Chain & Asset Telemetry
- **Domain:** Internet of Things (IoT)
- **College:** Amrutvahini College of Engineering, Sangamner
- **Department:** Electronics and Telecommunication Engineering

## 🙏 Acknowledgements

We sincerely thank the organizers, mentors, judges, faculty members, and everyone who supported us during the development of TransitShield AI.

Their guidance, support, and valuable feedback helped us improve our technical knowledge, teamwork, problem-solving, and presentation skills.

---

⭐ **If you find this project interesting, consider giving this repository a star!**

**TransitShield AI – Making Pharmaceutical Transportation Smarter and Safer.**
