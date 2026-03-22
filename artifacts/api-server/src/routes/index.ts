import { Router, type IRouter } from "express";
import healthRouter from "./health";
import petsRouter from "./pets";
import bidsRouter from "./bids";
import authRouter from "./auth";
import adminRouter from "./admin";
import profileRouter from "./profile";
import statsRouter from "./stats";
import walletRouter from "./wallet";
import careRouter from "./care";
import arenaRouter from "./arena";
import myPetsRouter from "./my-pets";
import dashboardRouter from "./dashboard";
import notificationsRouter from "./notifications";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(petsRouter);
router.use(bidsRouter);
router.use(adminRouter);
router.use(profileRouter);
router.use(statsRouter);
router.use(walletRouter);
router.use(careRouter);
router.use(arenaRouter);
router.use(myPetsRouter);
router.use(dashboardRouter);
router.use(notificationsRouter);

export default router;
