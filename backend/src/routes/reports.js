import { Router } from "express";
import { parseReport } from "../lib/validation.js";
import { requireAuth } from "../middleware/auth.js";

export function createReportsRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);

  router.post("/", auth, async (req, res, next) => {
    try {
      const report = parseReport(req.body);
      const { data, error } = await supabase
        .from("user_reports")
        .insert({ ...report, reporter_id: req.user.id })
        .select("id, created_at")
        .single();
      if (error) throw error;
      res.status(201).json({ report: data });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
