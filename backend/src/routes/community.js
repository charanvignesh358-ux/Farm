import { Router } from "express";
import { notFound } from "../lib/errors.js";
import { parseCommunityComment, parseCommunityPost, uuid } from "../lib/validation.js";
import { requireAuth } from "../middleware/auth.js";

export function createCommunityRouter(supabase) {
  const router = Router();
  const auth = requireAuth(supabase);

  router.get("/posts", auth, async (req, res, next) => {
    try {
      const { data, error } = await supabase
        .from("community_posts")
        .select("id, body, created_at, author_id, profiles!community_posts_author_id_fkey(full_name, role), community_likes(user_id), community_comments(id, body, created_at, profiles!community_comments_author_id_fkey(full_name))")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      const posts = (data || []).map((post) => ({
        id: post.id,
        body: post.body,
        createdAt: post.created_at,
        authorName: post.profiles?.full_name || "FarmXT member",
        authorRole: post.profiles?.role || "",
        likeCount: post.community_likes?.length || 0,
        likedByMe: (post.community_likes || []).some((like) => like.user_id === req.user.id),
        comments: (post.community_comments || []).map((comment) => ({
          id: comment.id,
          body: comment.body,
          createdAt: comment.created_at,
          authorName: comment.profiles?.full_name || "FarmXT member"
        }))
      }));
      res.json({ posts });
    } catch (error) {
      next(error);
    }
  });

  router.post("/posts", auth, async (req, res, next) => {
    try {
      const post = parseCommunityPost(req.body);
      const { data, error } = await supabase
        .from("community_posts")
        .insert({ author_id: req.user.id, body: post.body })
        .select("id, body, created_at")
        .single();
      if (error) throw error;
      res.status(201).json({ post: data });
    } catch (error) {
      next(error);
    }
  });

  router.post("/posts/:id/like", auth, async (req, res, next) => {
    try {
      const postId = uuid(req.params.id, "post id");
      const { data: post, error: postError } = await supabase.from("community_posts").select("id").eq("id", postId).maybeSingle();
      if (postError) throw postError;
      if (!post) throw notFound("Post not found");
      const { error } = await supabase.from("community_likes").upsert({ post_id: postId, user_id: req.user.id }, { onConflict: "post_id,user_id" });
      if (error) throw error;
      res.status(201).json({ message: "Liked" });
    } catch (error) {
      next(error);
    }
  });

  router.post("/posts/:id/comments", auth, async (req, res, next) => {
    try {
      const postId = uuid(req.params.id, "post id");
      const comment = parseCommunityComment(req.body);
      const { data: post, error: postError } = await supabase.from("community_posts").select("id").eq("id", postId).maybeSingle();
      if (postError) throw postError;
      if (!post) throw notFound("Post not found");
      const { data, error } = await supabase
        .from("community_comments")
        .insert({ post_id: postId, author_id: req.user.id, body: comment.body })
        .select("id, body, created_at")
        .single();
      if (error) throw error;
      res.status(201).json({ comment: data });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
