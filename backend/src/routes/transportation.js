import { Router } from "express";
import { badRequest, forbidden, notFound } from "../lib/errors.js";
import { parseTransport, parseTransportAction, uuid } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const transportSelect = "id, interest_id, requirement_id, farmer_id, bulk_buyer_id, crop, quantity_text, transport_type, pickup_location, delivery_location, pickup_date, pickup_time, transport_cost, vehicle_number, driver_name, driver_phone, status, delivery_status, created_at";

const nextDelivery = {
  confirm: { fromStatus: "arranged", fromDelivery: "pending", patch: { status: "confirmed" } },
  dispatch: { fromStatus: "confirmed", fromDelivery: "pending", patch: { delivery_status: "dispatched" } },
  transit: { fromStatus: "confirmed", fromDelivery: "dispatched", patch: { delivery_status: "in_transit" } },
  deliver: { fromStatus: "confirmed", fromDelivery: "in_transit", patch: { delivery_status: "delivered" } }
};

export function createTransportationRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);

  router.get("/mine", auth, requireRole("farmer", "bulk_buyer"), async (req, res, next) => {
    try {
      const column = req.user.role === "farmer" ? "farmer_id" : "bulk_buyer_id";
      const { data, error } = await supabase.from("transportation").select(transportSelect).eq(column, req.user.id).order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      res.json({ transportation: data });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", auth, requireRole("bulk_buyer"), async (req, res, next) => {
    try {
      const input = parseTransport(req.body);
      const { data: interest, error: interestError } = await supabase
        .from("requirement_interests")
        .select("id, farmer_id, status, bulk_requirements!inner(id, bulk_buyer_id, crop_needed, quantity_text)")
        .eq("id", input.interestId)
        .maybeSingle();
      if (interestError) throw interestError;
      const requirement = interest?.bulk_requirements;
      if (!interest || !requirement || requirement.bulk_buyer_id !== req.user.id) throw notFound("Interest not found");
      if (interest.status !== "accepted") throw forbidden("Arrange transport only after you select the farmer");
      const { data: existing, error: existingError } = await supabase
        .from("transportation")
        .select("id, status")
        .eq("interest_id", interest.id)
        .maybeSingle();
      if (existingError) throw existingError;
      if (existing && existing.status !== "arranged") throw forbidden("Confirmed transportation can no longer be edited");
      if (details.driver_phone === undefined) delete details.driver_phone;
      const row = {
        interest_id: interest.id,
        requirement_id: requirement.id,
        farmer_id: interest.farmer_id,
        bulk_buyer_id: req.user.id,
        crop: requirement.crop_needed,
        quantity_text: requirement.quantity_text,
        ...details
      };
      const { data, error } = await supabase
        .from("transportation")
        .upsert(row, { onConflict: "interest_id" })
        .select(transportSelect)
        .single();
      if (error) throw error;
      res.status(201).json({ transportation: data });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id/status", auth, requireRole("farmer"), async (req, res, next) => {
    try {
      const id = uuid(req.params.id, "transportation id");
      const action = parseTransportAction(req.body);
      const rule = nextDelivery[action];
      const { data: current, error: readError } = await supabase.from("transportation").select("id, farmer_id, status, delivery_status").eq("id", id).maybeSingle();
      if (readError) throw readError;
      if (!current || current.farmer_id !== req.user.id) throw notFound("Transportation not found");
      if (current.status !== rule.fromStatus || current.delivery_status !== rule.fromDelivery) {
        throw badRequest("This transportation step is not available yet");
      }
      const { error } = await supabase.from("transportation").update(rule.patch).eq("id", id).eq("farmer_id", req.user.id);
      if (error) throw error;
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
