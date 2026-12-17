# MediQueue — Smart Pharmacy Queue, Prescription & Home Delivery System

Complete web application project (`mediqueue-4a2b6`) ready to extract and run directly on your system.

## Included Files
- `index.html` — Responsive UI layout, live queue analytics, registration, camera/file prescription upload, 32-medicine catalog, home delivery dispatch, chemist counter console, and token screenshot modal (`TOKEN GENERATED` / `YOUR TOKEN NUMBER IS`).
- `assets/css/styles.css` — Custom styling, gradients, status badge animations, and responsive touch targets.
- `assets/icons/logo.svg` & `assets/images/rx-placeholder.svg` — Brand logo and prescription placeholder graphics.
- `js/config.js` — App constants, project configuration (`mediqueue-4a2b6`), status transitions, and storage keys.
- `js/validation.js` — HTML escaping (`escapeHtml`), input sanitization, mobile number normalization (`+91`), file validation, and token validation.
- `js/medicine-service.js` — 32 medicines across 8 categories with built-in SVG photos and indicative price estimators.
- `js/cloud.js` — Google login (ya paid SMS OTP), Firestore orders aur prescription (setup: SETUP.md).
- `js/prescription-service.js` — Camera stream capture (`startRearCamera`, `captureCanvasPhoto`, `stopCameraStream`) and gallery file attachment/preview.
- `js/ui.js` — DOM rendering for connection status, toast notifications, analytics cards, medicine catalog with photos, home delivery dispatch, and live queue table/cards.
- `js/app.js` — End-to-end orchestrator for Google sign-in, OTP verification, prescription attachment, medicine selection, token generation, queue filtering/search, and chemist counter controls.

## How to Run Locally
1. Extract the ZIP archive into a folder (for example `mediqueue`).
2. Open the folder in VS Code and run a local static server (such as VS Code Live Server or `python -m http.server 5500` inside the folder).
3. Open `http://localhost:5500` in your browser.
