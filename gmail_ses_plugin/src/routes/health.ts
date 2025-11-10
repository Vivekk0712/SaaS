import { Router } from "express";

export const createHealthRouter = (): Router => {
  const router = Router();

  router.get("/live", (_req, res) => res.json({ status: "ok" }));
  router.get("/ready", (_req, res) => res.json({ status: "ready" }));

  return router;
};

