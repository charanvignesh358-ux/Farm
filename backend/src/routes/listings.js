import { Router } from "express";
import { randomUUID } from "node:crypto";
import { badRequest, notFound } from "../lib/errors.js";
import { IMAGE_MIME_TYPES, parseAdminListingPatch, parseListing, uuid } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { uploadSingle } from "../middleware/upload.js";

function imageExtension(mimeType) {
  return { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[mimeType];
}

function parseLimit(value) {
  if (value === undefined) return 30;
  const numeric = Number(value);
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > 100) throw badRequest("limit must be an integer from 1 to 100");
  return numeric;
}

export function createListingsRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);

  router.get("/mine", auth, requireRole("farmer"), async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("listings")
        .select("id, product_name, price_per_kg, available_quantity_kg, produce_type, image_url, is_active, created_at")
        .eq("farmer_id", req.user.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      res.json({ listings: data });
    } catch (error) {
      next(error);
    }
  });

  router.get("/", async (req, res, next) => {
    try {
      const limit = parseLimit(req.query.limit);
      const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (query.length > 100) throw badRequest("q must contain no more than 100 characters");

      let request = supabase
        .from("listings")
        .select("id, product_name, price_per_kg, available_quantity_kg, produce_type, image_url, farmer_id, created_at, profiles!listings_farmer_id_fkey(full_name, village_or_city)")
        .eq("is_active", true)
        .gt("available_quantity_kg", 0)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (query) request = request.ilike("product_name", `%${query.replace(/[%_]/g, "\\$&")}%`);
      const { data, error } = await request;
      if (error) throw error;
      res.json({ listings: data });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const id = uuid(req.params.id, "listing id");
      const { data, error } = await supabase
        .from("listings")
        .select("id, product_name, price_per_kg, available_quantity_kg, produce_type, image_url, farmer_id, created_at, profiles!listings_farmer_id_fkey(full_name, village_or_city)")
        .eq("id", id)
        .eq("is_active", true)
        .gt("available_quantity_kg", 0)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound("Listing not found");
      res.json({ listing: data });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", auth, requireRole("farmer"), uploadSingle("image"), async (req, res, next) => {
    let uploadedPath;
    try {
      const listing = parseListing(req.body);
      if (!req.file || !IMAGE_MIME_TYPES.has(req.file.mimetype)) {
        throw badRequest("image must be a JPG, PNG, or WebP file up to 2 MB");
      }
      uploadedPath = `${req.user.id}/${randomUUID()}.${imageExtension(req.file.mimetype)}`;
      const { error: uploadError } = await supabase.storage.from("listing-images").upload(uploadedPath, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false
      });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from("listing-images").getPublicUrl(uploadedPath);
      const { data, error } = await supabase
        .from("listings")
        .insert({ ...listing, farmer_id: req.user.id, image_path: uploadedPath, image_url: urlData.publicUrl })
        .select("id, product_name, price_per_kg, available_quantity_kg, produce_type, image_url, created_at")
        .single();
      if (error) throw error;
      res.status(201).json({ listing: data });
    } catch (error) {
      if (uploadedPath) await supabase.storage.from("listing-images").remove([uploadedPath]);
      next(error);
    }
  });

  router.patch("/:id", auth, requireRole("farmer"), async (req, res, next) => {
    try {
      const id = uuid(req.params.id, "listing id");
      const patch = parseAdminListingPatch(req.body);
      const { data, error } = await supabase
        .from("listings")
        .update(patch)
        .eq("id", id)
        .eq("farmer_id", req.user.id)
        .select("id, product_name, price_per_kg, available_quantity_kg, produce_type, image_url, is_active")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound("Listing not found");
      res.json({ listing: data });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
