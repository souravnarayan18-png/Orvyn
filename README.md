Orvyn Mini Web
A small, mobile-friendly guest trial for Orvyn. It uses Gemini through a server-side Node.js API, with a daily message quota stored in SQLite.
Features
No account or sign-in required
Five messages per guest per UTC day by default
Server-side quota check and SQLite persistence
Gemini API key stays on the server
Conversation context kept in the current browser tab
Responsive dark UI
Run locally
Install Node.js 20 or newer.
Extract this project.
Copy .env.example to .env.
Put your Gemini API key in .env: GEMINI_API_KEY=your_key_here
Optional: change DAILY_LIMIT=5.
Run:
npm install
npm start
Open http://localhost:3000.
Important deployment notes
Deploy the whole Node app to a host that supports Node.js and persistent disk storage. This is not a GitHub Pages-only app: GitHub Pages cannot run the private Gemini backend or enforce a secure server-side quota.
Keep .env private. Never put the Gemini API key in public/index.html, browser JavaScript, or a public GitHub repository.
Make sure the host preserves the data/ directory between restarts, otherwise SQLite quota data may be lost.
This starter uses a random HttpOnly guest cookie. Clearing browser cookies creates a new guest identity, so this is a basic trial limit, not strong abuse prevention.
Daily usage resets at 00:00 UTC.
Verify that the selected Gemini model is available in your Google AI project. Set GEMINI_MODEL accordingly.
The Gemini API may incur charges depending on your account and usage. Set provider-side spending/usage limits too.
API
GET /api/health
GET /api/usage
POST /api/chat with { "message": "...", "history": [] }
Brand
Orvyn — AI by Andronex Studio.
