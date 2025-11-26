
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import pokemonRouter from "./routes/pokemon.js";
import healthRouter from "./routes/health.js";

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.disable("x-powered-by");

app.use("/api/health", healthRouter);
app.use("/api/pokemon", pokemonRouter);

app.use(express.static(path.join(__dirname, "public")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`PokeVerse v2.1 running at http://localhost:${PORT}`));
