
import { Router } from "express";
const router = Router();
router.get("/", (_req, res) => res.json({ ok: true, service: "poke-verse-v2.1", ts: Date.now() }));
export default router;
