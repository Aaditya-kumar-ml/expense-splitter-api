import mongoose from "mongoose";
import { Expense } from "../models/expense.models.js";
import { Group } from "../models/group.models.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const addExpense = asyncHandler(async (req , res) => {
    const {groupId} = req.params;
    const {description , amount , paidBy , splitType , splits , expenseDate} = req.body;

    if(!mongoose.isValidObjectId(groupId)){
        throw new ApiError(400 , "invalid group id");
    }

    if(!description){
        throw new ApiError(400 , "expense description is required");
    }
    const totalAmount = Number(amount);
    if(!totalAmount || totalAmount <= 0){
        throw new ApiError(400 , "Amount must be greater than 0");
    }
    if(splitType !== "EQUAL" && splitType !== "EXACT" && splitType !== "PERCENTAGE"){
        throw new ApiError(400 , "splitType must be EQUAL , EXACT or PERCENTAGE");
    }

    const group = await Group.findById(groupId);
    if(!group){
        throw new ApiError(404 , "group not found");
    }

    const memberIdSet = new Set(group.members.map((id) => {
        return id.toString();
    }));

    // requester must be in group
    if(!memberIdSet.has(req.user._id.toString())){
        throw new ApiError(403 , "you are not a member of this group");
    }
    const payerId = paidBy || req.user._id.toString();
    if(!mongoose.isValidObjectId(payerId) || !memberIdSet.has(payerId.toString())){
        throw new ApiError(400 , 'Payer must a valid member of this group');
    };
    const splitMemberSet = new Set(
        (splits || []).map((item) => {
            return (item?.user?.toString()|| item?.toString() )
        })
    );

    if([...splitMemberSet].some((id) => {return !memberIdSet.has(id)})){
        throw new ApiError(400 , "all split participants must be group member");
    }

    let computedSplits = [];
    if(splitType === "EQUAL"){
        const participants = splitMemberSet.size > 0 ? [...splitMemberSet] : [...memberIdSet];
        const baseShare = Math.floor((totalAmount/participants.length)*100)/100;
        const remainder = Math.round((totalAmount - baseShare*participants.length)*100)/100;

        computedSplits = participants.map((userId , index) => {
            return {
                user : userId,
                owedAmount: index === 0 ? Math.round((baseShare + remainder)*100)/100 : baseShare
            };
        });
    }
    else if(splitType === "EXACT"){
        if(!Array.isArray(splits) || splits.length === 0){
            throw new ApiError(400 , "splits array is required for EXACT split");
        }

        if(splitMemberSet.size !== splits.length){
            throw new ApiError(400 , "duplicate user are not allowed in splits");
        }

        let sumOwed = 0;
        computedSplits = splits.map((item) => {
            const share = Number(item.owedAmount);
            if(Number.isNaN(share) || share < 0){
                throw new ApiError(400 , "valid owedAmount is required for each user");
            }
            sumOwed += share;

            return {
                user : item.user.toString(),
                owedAmount: Math.round(share*100)/100
            };
        });

        if(Math.abs(Math.round(sumOwed*100)/100 - totalAmount) > 0.01){
            throw new ApiError(
                400,
                `sum of splits ${sumOwed} must be equal to totalAmount ${totalAmount}`
            );
        }
    }
    else if(splitType === "PERCENTAGE"){
        if (!Array.isArray(splits) || splits.length === 0) {
            throw new ApiError(400, "splits array is required for PERCENTAGE split");
        }

        if (splitMemberSet.size !== splits.length) {
            throw new ApiError(400, "duplicate users are not allowed in splits");
        }

        let sumPercentage = 0;

        computedSplits = splits.map((item) => {
            const pct = Number(item.percentage);
            if (Number.isNaN(pct) || pct < 0 || pct > 100) {
                throw new ApiError(400, "percentage must be between 0 and 100");
            }

            sumPercentage += pct;
            return {
                user: item.user.toString(),
                percentage: pct,
                owedAmount: Math.round(((totalAmount * pct) / 100) * 100) / 100,
            };
        });

        if (Math.abs(Math.round(sumPercentage * 100) / 100 - 100) > 0.01) {
            throw new ApiError(400, "split percentages must add up to 100%");
        }
        const calculatedTotal = computedSplits.reduce(
            (sum, item) => sum + item.owedAmount,
            0
        );
        const drift = Math.round((totalAmount - calculatedTotal) * 100) / 100;
        if (drift !== 0) {
            computedSplits[0].owedAmount =
            Math.round((computedSplits[0].owedAmount + drift) * 100) / 100;
        }
    }

    const expense = await Expense.create({
        groupId,
        description: description.trim(),
        amount: totalAmount,
        paidBy: payerId,
        splitType,
        splits: computedSplits,
        createdBy: req.user._id,
        ...(expenseDate && { expenseDate }),
    });

  const populatedExpense = await Expense.findById(expense._id)
    .populate("paidBy", "username fullName email")
    .populate("splits.user", "username fullName email");

  return res
    .status(201)
    .json(new ApiResponse(201, populatedExpense, "Expense added successfully"));
});



const getGroupExpenses = asyncHandler(async (req, res) => {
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

    const expenses = await Expense.find({ groupId })
        .populate("paidBy", "username fullName email")
        .populate("splits.user", "username fullName email")
        .sort({ expenseDate: -1, createdAt: -1 });

    return res
        .status(200)
        .json(new ApiResponse(200, expenses, "Group expenses fetched successfully"));
});

export { addExpense, getGroupExpenses };
