# Andronex Studio — Phase 1

A responsive, static landing page for Andronex Studio.

## Stack
- HTML
- CSS
- Vanilla JavaScript

This is intentional for Phase 1: it is lightweight, has no build step, and can be deployed directly to Netlify. The future Orvyn Web application can be developed as a separate client that connects to a secure shared backend.

## Run locally
Open `index.html` in a browser.

## Deploy to Netlify
1. Extract this ZIP.
2. Open Netlify and choose **Add new site → Deploy manually**.
3. Drag the extracted project folder into the deploy area.
4. Connect a custom domain later if desired.

## Before public launch
- Replace the temporary Orvyn link with the real web-app URL when available.
- Add the final Android APK/release URL.
- Verify product status labels and descriptions.
- Add a real contact address and privacy policy before collecting user data.
- Do not put provider API keys in frontend JavaScript.

## Next phase
Build `/chat` as a separate web client and connect it to a secure backend that handles model routing, authentication, memory and tool requests.
