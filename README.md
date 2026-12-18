# To push new changes to github just run these commands
git add .
git commit -m "Updated study tracker"
git push

# Study Forest (HSC Study Tracker, MERN)

## Run
1. Start MongoDB locally (mongodb://127.0.0.1:27017).
2. `cd server && cp .env.example .env && npm i && npm run dev`
3. `cd client && cp .env.example .env && npm i && npm run dev` → http://localhost:5173

## Google login
Create an OAuth "Web" client in Google Cloud Console, add http://localhost:5173 as an authorised JavaScript origin,
and put the client ID in both `server/.env` and `client/.env`. Without it, email login still works.

## Editing content
- Subjects and chapters: `client/src/syllabus.js`
- Coin rates and background prices: top of `server/index.js` (prices are also shown from `client/src/Scene.jsx`, keep them in sync)

## Backgrounds (your own images and videos)
Drop files into `server/backgrounds/` named `default-bg.*`, `level2-bg.*`, `level3-bg.*` and so on
(images: jpg/png/webp/avif/gif, videos: mp4/webm). They appear in the Backgrounds tab automatically, no restart needed.
Prices default to 100 coins x (level - 1); set names/prices in `server/backgrounds/config.json` (see README.txt there).

## Syllabus data
All chapter lists (SSC/HSC, Science/Commerce/Arts) live in one file: `shared/syllabus.json`, read by both the server and the client.
The lists are drafts written from memory, so check them against the current NCTB syllabus before launch.
After editing it, restart the server and the client dev server.
