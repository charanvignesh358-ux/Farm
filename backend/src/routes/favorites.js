import { Router } from "express";
import { notFound } from "../lib/errors.js";
import { uuid } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export function createFavoritesRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);
  router.use(auth, requireRole("client"));

  router.get("/", async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("favorite_listings")
        .select("created_at, listings(id, product_name, price_per_kg, available_quantity_kg, produce_type, image_url, farmer_id, is_active, profiles!listings_farmer_id_fkey(full_name, village_or_city))")
        .eq("user_id", req.user.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      res.json({ favorites: (data || []).map((row) => ({ savedAt: row.created_at, listing: row.listings })) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:listingId", async (req, res, next) => {
    try {
      const listingId = uuid(req.params.listingId, "listing id");
      const { data: listing, error: listingError } = await supabase
        .from("listings")
        .select("id")
        .eq("id", listingId)
        .eq("is_active", true)
        .maybeSingle();
      if (listingError) throw listingError;
      if (!listing) throw notFound("Listing not found");
      const { error } = await supabase
        .from("favorite_listings")
        .upsert({ user_id: req.user.id, listing_id: listingId }, { onConflict: "user_id,listing_id" });
      if (error) throw error;
      res.status(201).json({ message: "Listing saved" });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:listingId", async (req, res, next) => {
    try {
      const listingId = uuid(req.params.listingId, "listing id");
      const { error } = await supabase
        .from("favorite_listings")
        .delete()
        .eq("user_id", req.user.id)
        .eq("listing_id", listingId);
      if (error) throw error;
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
