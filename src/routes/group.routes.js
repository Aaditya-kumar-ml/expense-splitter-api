import { Router } from "express";
import {
    createGroup,
    addMember,
    getMyGroup
} from "../controllers/group.controller.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";
import {
    addExpense,
    getGroupExpenses,
} from "../controllers/expense.controller.js";

import {
  getGroupBalances,
  recordSettlement,
  getGroupSettlements,
} from "../controllers/settlement.controller.js";

const router = Router();

router.use(verifyJWT);

router.route("/").post(createGroup).get(getMyGroup);
router.route("/:groupId/members").patch(addMember);
router.route("/:groupId/expenses").post(addExpense).get(getGroupExpenses)

router.route("/:groupId/balances").get(getGroupBalances);
router.route("/:groupId/settle").post(recordSettlement);
router.route("/:groupId/settlements").get(getGroupSettlements);

export default router;