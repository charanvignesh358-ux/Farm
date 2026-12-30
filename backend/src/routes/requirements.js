import { Router } from "express";
import { badRequest, forbidden, notFound } from "../lib/errors.js";
import { parseInterest, parseInterestStatus, parseRequirement, uuid } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const interestSelect = "id, requirement_id, farmer_id, message, status, created_at, profiles!requirement_interests_farmer_id_fkey(full_name), bulk_requirements(id, crop_needed, quantity_text, delivery_location, delivery_date, bulk_buyer_id, profiles!bulk_requirements_bulk_buyer_id_fkey(full_name))";

export function createRequirementsRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);

  router.get("/mine", auth, requireRole("bulk_buyer"), async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("bulk_requirements")
        .select("id, crop_needed, quantity_text, delivery_location, delivery_date, details, status, created_at")
        .eq("bulk_buyer_id", req.user.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      res.json({ requirements: data });
    } catch (error) {
      next(error);
    }
  });

  router.get("/interests", auth, requireRole("farmer", "bulk_buyer"), async (req, res, next) => {
    try {
      let query = supabase.from("requirement_interests").select(interestSelect).order("created_at", { ascending: false }).limit(100);
      if (req.user.role === "farmer") query = query.eq("farmer_id", req.user.id);
      const { data, error } = await query;
      if (error) throw error;
      const interests = req.user.role === "bulk_buyer"
        ? (data || []).filter((item) => item.bulk_requirements?.bulk_buyer_id === req.user.id)
        : data;
      res.json({ interests });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/interests", auth, requireRole("farmer"), async (req, res, next) => {
    try {
      const requirementId = uuid(req.params.id, "requirement id");
      const interest = parseInterest(req.body);
      const { data: requirement, error: requirementError } = await supabase
        .from("bulk_requirements")
        .select("id, status")
        .eq("id", requirementId)
        .maybeSingle();
      if (requirementError) throw requirementError;
      if (!requirement || requirement.status !== "open") throw notFound("Requirement not found");
      const { data, error } = await supabase
        .from("requirement_interests")
        .insert({ requirement_id: requirementId, farmer_id: req.user.id, message: interest.message })
        .select("id, status, created_at")
        .single();
      if (error) {
        if (error.code === "23505") throw badRequest("You have already responded to this requirement");
        throw error;
      }
      res.status(201).json({ interest: data });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/interests/:id", auth, requireRole("bulk_buyer"), async (req, res, next) => {
    try {
      const interestId = uuid(req.params.id, "interest id");
      const status = parseInterestStatus(req.body);
      const { data: existing, error: readError } = await supabase
        .from("requirement_interests")
        .select("id, status, bulk_requirements!inner(bulk_buyer_id)")
        .eq("id", interestId)
        .maybeSingle();
      if (readError) throw readError;
      if (!existing || existing.bulk_requirements?.bulk_buyer_id !== req.user.id) throw notFound("Interest not found");
      if (existing.status !== "pending") throw forbidden("Only a pending response can be updated");
      const { error } = await supabase.from("requirement_interests").update({ status }).eq("id", interestId);
      if (error) throw error;
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.get("/", auth, requireRole("farmer", "bulk_buyer", "admin"), async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("bulk_requirements")
        .select("id, crop_needed, quantity_text, delivery_location, delivery_date, details, status, created_at, profiles!bulk_requirements_bulk_buyer_id_fkey(full_name)")
        .eq("status", "open")
        .gte("delivery_date", new Date().toISOString().slice(0, 10))
        .order("delivery_date", { ascending: true })
        .limit(100);
      if (error) throw error;
      res.json({ requirements: data });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", auth, requireRole("bulk_buyer"), async (req, res, next) => {
    try {
      const requirement = parseRequirement(req.body);
      const { data, error } = await supabase
        .from("bulk_requirements")
        .insert({ ...requirement, bulk_buyer_id: req.user.id })
        .select("id, crop_needed, quantity_text, delivery_location, delivery_date, details, status, created_at")
        .single();
      if (error) throw error;
      res.status(201).json({ requirement: data });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
