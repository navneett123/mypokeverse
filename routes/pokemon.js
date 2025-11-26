
import { Router } from "express";
import fetch from "node-fetch";

const API_BASE = "https://pokeapi.co/api/v2";
const CONCURRENCY = 10;
const CACHE_TTL_MS = 5 * 60 * 1000;

const cache = new Map();
const setCache = (k, data, ttl = CACHE_TTL_MS) => cache.set(k, { data, exp: Date.now() + ttl });
const getCache = (k) => { const hit = cache.get(k); if (!hit) return null; if (Date.now() > hit.exp) { cache.delete(k); return null; } return hit.data; };

const router = Router();

router.get("/", async (req, res) => {
  const limit = clampInt(req.query.limit, 1, 200, 60);
  const offset = clampInt(req.query.offset, 0, 50000, 0);
  const cacheKey = `list:${limit}:${offset}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json({ source: "cache", ...cached });

  try {
    const listRes = await fetch(`${API_BASE}/pokemon?limit=${limit}&offset=${offset}`);
    if (!listRes.ok) throw new Error(`Index fetch failed: ${listRes.status}`);
    const listJson = await listRes.json();
    const urls = (listJson.results || []).map(r => r.url);

    const detail = await fetchInBatches(urls, CONCURRENCY);
    const mapped = detail.filter(Boolean).map(mapPokemon).filter(p => p.img);

    const total = listJson.count || 0;
    const payload = { total, count: mapped.length, limit, offset, results: mapped };
    setCache(cacheKey, payload);
    res.json({ source: "live", ...payload });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: "Upstream error from PokéAPI" });
  }
});

router.get("/:id", async (req, res) => {
  const id = req.params.id.trim();
  const cacheKey = `id:${id}`;
  const cached = getCache(cacheKey);
  if (cached) return res.json({ source: "cache", ...cached });
  try {
    const r = await fetch(`${API_BASE}/pokemon/${id}`);
    if (!r.ok) return res.status(r.status).json({ error: "Not found" });
    const json = await r.json();
    const mapped = mapPokemon(json);
    setCache(cacheKey, mapped);
    res.json({ source: "live", ...mapped });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: "Upstream error from PokéAPI" });
  }
});

function clampInt(v, min, max, fallback){ const n = parseInt(v, 10); if (Number.isNaN(n)) return fallback; return Math.max(min, Math.min(max, n)); }
async function fetchInBatches(urls, size){
  const out = [];
  for (let i=0;i<urls.length;i+=size){
    const batch = urls.slice(i, i+size);
    const res = await Promise.allSettled(batch.map(u => fetch(u)));
    const json = await Promise.all(res.map(async r => r.status==="fulfilled" ? (await r.value.json()) : null));
    out.push(...json);
  }
  return out;
}
function mapPokemon(d){
  const stat = (n) => d.stats.find(s => s.stat.name === n)?.base_stat ?? 50;
  const img = d.sprites?.other?.["official-artwork"]?.front_default || d.sprites?.front_default || "";
  return { id:d.id, name:cap(d.name), types:d.types.map(t=>t.type.name), hp:stat("hp"), attack:stat("attack"), defense:stat("defense"), speed:stat("speed"), img };
}
const cap = s => s ? s[0].toUpperCase()+s.slice(1) : s;

export default router;
