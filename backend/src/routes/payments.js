import { Router } from "express";
import { badRequest, notFound } from "../lib/errors.js";
import { parsePayment } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export function createPaymentsRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);
  router.use(auth, requireRole("client"));

  router.get("/mine", async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("payments")
        .select("id, order_id, amount, payment_method, payment_status, created_at")
        .eq("client_id", req.user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      res.json({ payments: data });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (req, res, next) => {
    try {
      const payment = parsePayment(req.body);
      let status = payment.paymentMethod === "cash_on_delivery" ? "pending_collection" : "recorded";
      if (payment.orderId) {
        const { data: order, error } = await supabase
          .from("orders")
          .select("id, client_id, total_amount, status")
          .eq("id", payment.orderId)
          .maybeSingle();
        if (error) throw error;
        if (!order || order.client_id !== req.user.id) throw notFound("Order not found");
        if (order.status === "cancelled") throw badRequest("A cancelled order cannot be paid");
        if (Math.abs(Number(order.total_amount) - payment.amount) > 0.01) {
          throw badRequest("Amount must match the order total");
        }
      }
      const { data, error } = await supabase
        .from("payments")
        .insert({
          client_id: req.user.id,
          order_id: payment.orderId || null,
          amount: payment.amount,
          payment_method: payment.paymentMethod,
          payment_status: status
        })
        .select("id, order_id, amount, payment_method, payment_status, created_at")
        .single();
      if (error) throw error;
      res.status(201).json({ payment: data });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
