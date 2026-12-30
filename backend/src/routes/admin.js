import { Router } from "express";
import { badRequest, notFound } from "../lib/errors.js";
import { oneOf, ORDER_STATUSES, parseAdminListingPatch, parseAdminProfilePatch, uuid } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

async function countRows(supabase, table, filter) {
  let query = supabase.from(table).select("*", { count: "exact", head: true });
  if (filter) query = filter(query);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

export function createAdminRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);
  router.use(auth, requireRole("admin"));

  router.get("/dashboard", async (_req, res, next) => {
    try {
      const [farmers, clients, listings, orders, openRequirements] = await Promise.all([
        countRows(supabase, "profiles", (query) => query.eq("role", "farmer")),
        countRows(supabase, "profiles", (query) => query.eq("role", "client")),
        countRows(supabase, "listings", (query) => query.eq("is_active", true)),
        countRows(supabase, "orders"),
        countRows(supabase, "bulk_requirements", (query) => query.eq("status", "open"))
      ]);
      res.json({ counts: { farmers, clients, listings, orders, openRequirements } });
    } catch (error) {
      next(error);
    }
  });

  router.get("/users", async (req, res, next) => {
    try {
      const role = oneOf(req.query.role || "farmer", "role", new Set(["farmer", "client", "bulk_buyer"]));
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, phone, village_or_city, role, created_at, listings(product_name)")
        .eq("role", role)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      res.json({ users: data });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/users/:id", async (req, res, next) => {
    try {
      const id = uuid(req.params.id, "user id");
      const patch = parseAdminProfilePatch(req.body);
      const { data, error } = await supabase
        .from("profiles")
        .update(patch)
        .eq("id", id)
        .neq("role", "admin")
        .select("id, full_name, village_or_city, role")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound("User not found");
      res.json({ user: data });
    } catch (error) {
      next(error);
    }
  });

  router.get("/orders", async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("id, order_number, delivery_address, payment_method, status, total_amount, created_at, client_id, profiles!orders_client_id_fkey(full_name, phone), order_items(product_name, quantity_kg, price_per_kg, line_total)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      res.json({ orders: data });
    } catch (error) {
      next(error);
    }
  });

  router.get("/listings", async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("listings")
        .select("id, product_name, price_per_kg, available_quantity_kg, produce_type, is_active, image_url, farmer_id, created_at, profiles!listings_farmer_id_fkey(full_name, village_or_city)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      res.json({ listings: data });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/listings/:id", async (req, res, next) => {
    try {
      const id = uuid(req.params.id, "listing id");
      const patch = parseAdminListingPatch(req.body);
      const { data, error } = await supabase
        .from("listings")
        .update(patch)
        .eq("id", id)
        .select("id, product_name, price_per_kg, available_quantity_kg, is_active")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound("Listing not found");
      res.json({ listing: data });
    } catch (error) {
      next(error);
    }
  });

  router.get("/reports", async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("user_reports")
        .select("id, reporter_id, reported_user_type, reported_name, reported_mobile, reason, description, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      res.json({ reports: data });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/orders/:id/status", async (req, res, next) => {
    try {
      const orderId = uuid(req.params.id, "order id");
      const status = oneOf(req.body?.status, "status", ORDER_STATUSES);
      const { error } = await supabase.rpc("update_order_status", {
        p_order_id: orderId,
        p_admin_id: req.user.id,
        p_status: status
      });
      if (error) {
        if (/not found/i.test(error.message)) throw notFound("Order not found");
        throw badRequest(error.message);
      }
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
