# Meal Macro Lens

Standalone mobile-friendly app for estimating food calories and macros from:

- a meal photo
- a one-sentence description

## Files

- `index.html`: app structure
- `styles.css`: app styling
- `app.js`: image preview, request handling, and result rendering
- `server.js`: static file server and backend OpenAI proxy

## How it works

1. In PowerShell, set your key:

```powershell
$env:OPENAI_API_KEY="your_api_key_here"
```

2. Start the app:

```powershell
node server.js
```

3. Open `http://localhost:3000` on your computer or phone.
4. Upload or take a food photo.
5. Write one sentence describing the meal.
6. Click `Estimate nutrition`.

## Phone testing

- If your phone is on the same Wi‑Fi network, open `http://YOUR_COMPUTER_IP:3000`.
- The photo input uses `capture="environment"` so mobile browsers can open the rear camera.

## Notes

- This is an estimate, not a medical-grade measurement.
- The OpenAI API key now stays on the server, not in the browser UI.
- This still uses a simple local Node server. For a real public launch, add authentication, rate limiting, and input validation.
