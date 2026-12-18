import mongoose from "mongoose";
import { Expense } from "../models/expense.models.js";
import { Group } from "../models/group.models.js";
import { Settlement } from "../models/settlement.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";


const roundToTwo = (num) => Math.round((num + Number.EPSILON) * 100) / 100;

const getGroupBalances = asyncHandler(async (req , res) => {
    const { groupId } = req.params;

    if (!mongoose.isValidObjectId(groupId)) {
        throw new ApiError(400, "invalid group id");
    }

    const group = await Group.findById(groupId).populate(
        "members",
        "username fullName email"
    );
    if (!group) {
        throw new ApiError(404, "group not found");
    }

    const balanceMap = new Map();
    const userMap = new Map();

    for (const member of group.members) {
        const id = member._id.toString();
        balanceMap.set(id, 0);
        userMap.set(id, member);
    }
    // is requester is the member of the group
    if (!userMap.has(req.user._id.toString())) {
        throw new ApiError(403, "you are not a member of this group");
    }

    const expenses = await Expense.find({groupId});
    const settlements = await Settlement.find({groupId});

    for(const expense of expenses){
        const payerId = expense.paidBy.toString();
        balanceMap.set(payerId , (balanceMap.get(payerId) || 0) + expense.amount);

        for(const split of expense.splits){
            const splitUSerId = split.user.toString();
            balanceMap.set(
                splitUSerId,
                (balanceMap.get(splitUSerId) || 0) - split.owedAmount
            );
        }
    }

    for (const settlement of settlements) {
        const payerId = settlement.paidBy.toString();
        const receiverId = settlement.paidTo.toString();

        balanceMap.set(payerId, (balanceMap.get(payerId) || 0) + settlement.amount);
        balanceMap.set(
        receiverId,
        (balanceMap.get(receiverId) || 0) - settlement.amount
        );
    }

    const balances = [];
    const creditors = [];
    const debtors = [];

    for(const [userId , rawBalance] of balanceMap.entries()){
        const netBalance = roundToTwo(rawBalance);
        const user = userMap.get(userId) || { _id: userId };

        balances.push({user , netBalance});

        if(netBalance > 0){
            creditors.push({user , amount : netBalance});
        }
        else if(netBalance < 0){
            debtors.push({user , amount: Math.abs(netBalance)});
        }
    }

    creditors.sort((a, b) => b.amount - a.amount);
    debtors.sort((a, b) => b.amount - a.amount);

    const simplifiedTransactions = [];
    let i = 0;
    let j = 0;

    while(i < debtors.length && j < creditors.length){
        const settleAmount = roundToTwo(
            Math.min(debtors[i].amount, creditors[j].amount)
        );

        if (settleAmount > 0) {
            simplifiedTransactions.push({
                from: debtors[i].user,
                to: creditors[j].user,
                amount: settleAmount,
            });
        }

        debtors[i].amount = roundToTwo(debtors[i].amount - settleAmount);
        creditors[j].amount = roundToTwo(creditors[j].amount - settleAmount);

        if (debtors[i].amount <= 0) i++;
        if (creditors[j].amount <= 0) j++;
    }

    return res.status(200).json(
    new ApiResponse(
        200,
        { balances, simplifiedTransactions },
        "Group balances calculated successfully"
        )
    );
    
});

const recordSettlement = asyncHandler(async (req , res) => {
    const {groupId} = req.params;
    const {paidBy , paidTo , amount , note} = req.body;

    if (!mongoose.isValidObjectId(groupId)) {
        throw new ApiError(400, "invalid group id");
    }

    const group = await Group.findById(groupId);
    if (!group) {
        throw new ApiError(404, "group not found");
    }

    const memberIdSet = new Set(group.members.map((id) => id.toString()));

    if (!memberIdSet.has(req.user._id.toString())) {
        throw new ApiError(403, "you are not a member of this group");
    }
    const payerId = (paidBy || req.user._id).toString();
    const receiverId = paidTo?.toString();

    if (
        !mongoose.isValidObjectId(payerId) ||
        !receiverId ||
        !mongoose.isValidObjectId(receiverId)
    ) {
        throw new ApiError(400, "valid paidBy and paidTo user IDs are required");
    }

    if (!memberIdSet.has(payerId) || !memberIdSet.has(receiverId)) {
        throw new ApiError(400, "both users must be members of this group");
    }

    if (payerId === receiverId) {
        throw new ApiError(400, "cannot settle a payment with yourself");
    }

    const settleAmount = roundToTwo(Number(amount));
    if (!Number.isFinite(settleAmount) || settleAmount <= 0) {
        throw new ApiError(400, "amount must be greater than 0");
    }

    const settlement = await Settlement.create({
        groupId,
        paidBy: payerId,
        paidTo: receiverId,
        amount: settleAmount,
        note: note?.trim() || "",
        createdBy: req.user._id,
    });

  const populatedSettlement = await Settlement.findById(settlement._id)
    .populate("paidBy", "username fullName email")
    .populate("paidTo", "username fullName email");

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        populatedSettlement,
        "Settlement recorded successfully"
      )
    );
})



const getGroupSettlements = asyncHandler(async (req, res) => {
  const { groupId } = req.params;

  if (!mongoose.isValidObjectId(groupId)) {
    throw new ApiError(400, "invalid group id");
  }

  const group = await Group.findById(groupId);
  if (!group) {
    throw new ApiError(404, "group not found");
  }

  const isMember = group.members.some(
    (memberId) => memberId.toString() === req.user._id.toString()
  );
  if (!isMember) {
    throw new ApiError(403, "you are not a member of this group");
  }

  const settlements = await Settlement.find({ groupId })
    .populate("paidBy", "username fullName email")
    .populate("paidTo", "username fullName email")
    .sort({ settledAt: -1, createdAt: -1 });

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        settlements,
        "Group settlements fetched successfully"
      )
    );
});

export { getGroupBalances, recordSettlement, getGroupSettlements };