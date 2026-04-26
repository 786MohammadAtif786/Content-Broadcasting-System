import express from "express";
import { register, login, refreshToken, logout } from "../controllers/authControllers.js";
import { protect, allowPrincipal, allowTeacher } from "../middleware/auth.js";
import {
  approveContent,
  rejectContent,
  getAllContentForPrincipal,
  getMyContent,
  getMyPending,
  getMyApproved,
  getMyRejected
} from "../controllers/contentController.js";


const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refreshToken);
router.post("/logout", logout);




router.patch(
  "/:id/approve",
  protect,
  allowPrincipal,
  approveContent
);

router.patch(
  "/:id/reject",
  protect,
  allowPrincipal,
  rejectContent
);



router.get("/my", protect, allowTeacher, getMyContent);
router.get("/my/pending", protect, allowTeacher, getMyPending);
router.get("/my/approved", protect, allowTeacher, getMyApproved);
router.get("/my/rejected", protect, allowTeacher, getMyRejected);



export default router;