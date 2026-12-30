import { Router } from "express";
import { badRequest, notFound } from "../lib/errors.js";
import { parseFarmerOrderAction, parseOrder, uuid } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export function createOrdersRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);

  router.post("/", auth, requireRole("client"), async (req, res, next) => {
    try {
      const order = parseOrder(req.body);
      const { data, error } = await supabase.rpc("create_order", {
        p_client_id: req.user.id,
        p_items: order.items,
        p_delivery_address: order.deliveryAddress,
        p_payment_method: order.paymentMethod
      });
      if (error) throw badRequest(error.message);
      res.status(201).json({ order: data });
    } catch (error) {
      next(error);
    }
  });

  router.get("/mine", auth, requireRole("client", "farmer"), async (req, res, next) => {
    try {
      if (req.user.role === "client") {
        const { data, error } = await supabase
          .from("orders")
          .select("id, order_number, delivery_address, payment_method, status, total_amount, created_at, order_items(id, listing_id, farmer_id, product_name, quantity_kg, price_per_kg, line_total)")
          .eq("client_id", req.user.id)
          .order("created_at", { ascending: false });
        if (error) throw error;
        res.json({ orders: data });
        return;
      }

      const { data, error } = await supabase
        .from("order_items")
        .select("id, listing_id, product_name, quantity_kg, price_per_kg, line_total, orders!inner(id, order_number, delivery_address, payment_method, status, created_at)")
        .eq("farmer_id", req.user.id)
        .order("created_at", { referencedTable: "orders", ascending: false });
      if (error) throw error;
      res.json({ orderItems: data });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id/farmer-status", auth, requireRole("farmer"), async (req, res, next) => {
    try {
      const orderId = uuid(req.params.id, "order id");
      const action = parseFarmerOrderAction(req.body);
      const { error } = await supabase.rpc("farmer_update_order_status", {
        p_order_id: orderId,
        p_farmer_id: req.user.id,
        p_action: action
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

  router.patch("/:id/cancel", auth, requireRole("client"), async (req, res, next) => {
    try {
      const orderId = uuid(req.params.id, "order id");
      const { error } = await supabase.rpc("cancel_order", { p_order_id: orderId, p_client_id: req.user.id });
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
