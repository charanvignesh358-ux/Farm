import { Router } from "express";
import { randomUUID } from "node:crypto";
import { badRequest, notFound } from "../lib/errors.js";
import { IMAGE_MIME_TYPES, parseFreeListing, parseFreeRequest, parseFreeRequestAction, uuid } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { uploadSingle } from "../middleware/upload.js";

function imageExtension(mimeType) {
  return { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[mimeType];
}

const listingSelect = "id, farmer_id, vegetable_name, quantity, unit, pickup_location, pickup_date, pickup_time, image_url, status, created_at, profiles!free_listings_farmer_id_fkey(full_name)";

export function createFreeRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);

  router.get("/listings", auth, requireRole("farmer", "client", "bulk_buyer"), async (_req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("free_listings")
        .select(listingSelect)
        .eq("status", "available")
        .gt("quantity", 0)
        .gte("pickup_date", new Date().toISOString().slice(0, 10))
        .order("pickup_date", { ascending: true })
        .limit(100);
      if (error) throw error;
      res.json({ listings: data });
    } catch (error) {
      next(error);
    }
  });

  router.get("/mine", auth, requireRole("farmer"), async (req, res, next) => {
    try {
      const { data, error } = await supabase.from("free_listings").select(listingSelect).eq("farmer_id", req.user.id).neq("status", "removed").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      res.json({ listings: data });
    } catch (error) {
      next(error);
    }
  });

  router.post("/listings", auth, requireRole("farmer"), uploadSingle("image"), async (req, res, next) => {
    let uploadedPath;
    try {
      const listing = parseFreeListing(req.body);
      if (!req.file || !IMAGE_MIME_TYPES.has(req.file.mimetype)) throw badRequest("image must be a JPG, PNG, or WebP file up to 2 MB");
      uploadedPath = `${req.user.id}/free-${randomUUID()}.${imageExtension(req.file.mimetype)}`;
      const { error: uploadError } = await supabase.storage.from("listing-images").upload(uploadedPath, req.file.buffer, { contentType: req.file.mimetype, upsert: false });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from("listing-images").getPublicUrl(uploadedPath);
      const { data, error } = await supabase.from("free_listings").insert({ ...listing, farmer_id: req.user.id, image_path: uploadedPath, image_url: urlData.publicUrl }).select("id, vegetable_name, quantity, unit, status").single();
      if (error) throw error;
      res.status(201).json({ listing: data });
    } catch (error) {
      if (uploadedPath) await supabase.storage.from("listing-images").remove([uploadedPath]);
      next(error);
    }
  });

  router.patch("/listings/:id", auth, requireRole("farmer"), async (req, res, next) => {
    try {
      const id = uuid(req.params.id, "listing id");
      const listing = parseFreeListing(req.body);
      const { data, error } = await supabase.from("free_listings").update({ ...listing, status: listing.quantity > 0 ? "available" : "unavailable" }).eq("id", id).eq("farmer_id", req.user.id).neq("status", "removed").select("id, vegetable_name, quantity, status").maybeSingle();
      if (error) throw error;
      if (!data) throw notFound("Listing not found");
      res.json({ listing: data });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/listings/:id", auth, requireRole("farmer"), async (req, res, next) => {
    try {
      const id = uuid(req.params.id, "listing id");
      const { data, error } = await supabase.from("free_listings").update({ status: "removed" }).eq("id", id).eq("farmer_id", req.user.id).neq("status", "removed").select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw notFound("Listing not found");
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.get("/requests", auth, requireRole("farmer", "client", "bulk_buyer"), async (req, res, next) => {
    try {
      let query = supabase.from("free_requests").select("id, listing_id, requester_id, requester_role, quantity, status, created_at, profiles!free_requests_requester_id_fkey(full_name), free_listings(vegetable_name, unit, pickup_location, pickup_date, pickup_time, farmer_id)").order("created_at", { ascending: false }).limit(100);
      if (req.user.role !== "farmer") query = query.eq("requester_id", req.user.id);
      const { data, error } = await query;
      if (error) throw error;
      const requests = req.user.role === "farmer" ? (data || []).filter((item) => item.free_listings?.farmer_id === req.user.id) : data;
      res.json({ requests });
    } catch (error) {
      next(error);
    }
  });

  router.post("/listings/:id/requests", auth, requireRole("client", "bulk_buyer"), async (req, res, next) => {
    try {
      const listingId = uuid(req.params.id, "listing id");
      const request = parseFreeRequest(req.body);
      const { data: listing, error: listingError } = await supabase.from("free_listings").select("id, quantity, status").eq("id", listingId).maybeSingle();
      if (listingError) throw listingError;
      if (!listing || listing.status !== "available") throw notFound("Listing not found");
      if (request.quantity > Number(listing.quantity)) throw badRequest("Requested quantity cannot exceed the available quantity");
      const { data: existing, error: existingError } = await supabase.from("free_requests").select("id").eq("listing_id", listingId).eq("requester_id", req.user.id).eq("status", "pending").maybeSingle();
      if (existingError) throw existingError;
      if (existing) throw badRequest("You already have a pending request for this listing");
      const { data, error } = await supabase.from("free_requests").insert({ listing_id: listingId, requester_id: req.user.id, requester_role: req.user.role, quantity: request.quantity }).select("id, status, quantity").single();
      if (error) throw error;
      res.status(201).json({ request: data });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/requests/:id", auth, requireRole("farmer", "client", "bulk_buyer"), async (req, res, next) => {
    try {
      const requestId = uuid(req.params.id, "request id");
      if (req.body?.action === "cancel") {
        if (req.user.role === "farmer") throw badRequest("Farmers review requests instead of cancelling them");
        const { error } = await supabase.rpc("cancel_free_request", { p_request_id: requestId, p_requester_id: req.user.id });
        if (error) {
          if (/not found/i.test(error.message)) throw notFound("Request not found");
          throw badRequest(error.message);
        }
        res.status(204).end();
        return;
      }
      if (req.user.role !== "farmer") throw badRequest("Only the farmer can review this request");
      const action = parseFreeRequestAction(req.body);
      if (action === "accept") {
        const { error } = await supabase.rpc("accept_free_request", { p_request_id: requestId, p_farmer_id: req.user.id });
        if (error) {
          if (/not found/i.test(error.message)) throw notFound("Request not found");
          throw badRequest(error.message);
        }
      } else {
        const nextStatus = action === "reject" ? "rejected" : "collected";
        const required = action === "reject" ? "pending" : "accepted";
        const { data: current, error: readError } = await supabase
          .from("free_requests")
          .select("id, status, free_listings!inner(farmer_id)")
          .eq("id", requestId)
          .maybeSingle();
        if (readError) throw readError;
        if (!current || current.free_listings?.farmer_id !== req.user.id) throw notFound("Request not found");
        if (current.status !== required) throw badRequest("This request cannot be updated");
        const { error } = await supabase.from("free_requests").update({ status: nextStatus }).eq("id", requestId).eq("status", required);
        if (error) throw error;
      }
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
