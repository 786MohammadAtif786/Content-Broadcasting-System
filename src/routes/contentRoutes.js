import express from "express";
import {
  uploadContent,
  getActiveContent,
  getLiveContentByTeacher,
  getAllContentForPrincipal
  
} from "../controllers/contentController.js";

import { protect, allowTeacher, allowPrincipal } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
const router = express.Router();

router.post(
  "/upload",
  protect,
  allowTeacher,
  upload.single("file"),
  uploadContent
);


router.get('/dashboard', protect, allowPrincipal, getAllContentForPrincipal)
router.get("/active", getActiveContent);
router.get("/live/:teacherId", protect, getLiveContentByTeacher);

export default router;