import { Router } from "express";
import { upload } from "../middlewares/upload.middleware";
import { uploadDocument,getDocuments } from "../controllers/document.controller";

const router = Router();

router.post("/upload",upload.single("document"),uploadDocument);
router.get("/", getDocuments);

export default router;