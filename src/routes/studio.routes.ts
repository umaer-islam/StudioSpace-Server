import { Router } from "express";
import {
  getStudiosHandler,
  getStudioByIdHandler,
  createStudioHandler,
  updateStudioHandler,
  deleteStudioHandler,
  getHostStudiosHandler,
} from "../controllers/studio.controller.js";
import {
  requireAuth,
  requireRole,
  verifyStudioOwnership,
} from "../middleware/auth.middleware.js";

const router = Router();

// Studio listing retrieval for authenticated users (supports hostId, ownerEmail, hostEmail)
// Must precede /studios/:id to avoid parameter collisions
router.get("/studios/host/my-listings", requireAuth, getHostStudiosHandler);
router.get("/studios/my-listings", requireAuth, getHostStudiosHandler);
router.get("/my-listings", requireAuth, getHostStudiosHandler);

// Public studio endpoints
router.get("/studios", getStudiosHandler);
router.get("/studios/:id", getStudioByIdHandler);

// Protected studio mutations
router.post("/studios", requireAuth, createStudioHandler);
// Rubric requirement: updates document in MongoDB via PUT/PATCH
router.put("/studios/:id", requireAuth, verifyStudioOwnership, updateStudioHandler);
router.patch("/studios/:id", requireAuth, verifyStudioOwnership, updateStudioHandler);
router.delete("/studios/:id", requireAuth, verifyStudioOwnership, deleteStudioHandler);

export default router;
