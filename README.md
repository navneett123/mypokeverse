
# PokeVerse v2.1 (working UI + fixed pagination)

- Keeps the **exact layout/behavior** from v2 (which worked for you)
- Fixes pagination by computing **Prev/Next on the client** using `total/limit/offset`
- API still proxies PokéAPI and returns `{ total, results }`
- Compatible with Node **16+** (uses `node-fetch`)

## Run
```bash
cd poke-verse-v2.1
npm install
npm start
# http://localhost:3000
```
