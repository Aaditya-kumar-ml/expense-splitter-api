import mongoose from "mongoose";
import {Group} from "../models/group.models.js";
import {User} from "../models/user.models.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const createGroup = asyncHandler(async (req , res) => {
    const {name , description} = req.body;
    if(!name){
        throw new ApiError(400 , "Group name is required");
    }

    const group = await Group.create({
        name : name.trim(),
        description: description,
        createdBy: req.user._id,
        members: [req.user._id]
    });

    return res.
    status(201)
    .json(
        new ApiResponse(
            201,
            group,
            "Group created Successfully"
        )
    );
});

const addMember = asyncHandler(async (req , res) => {
    const {groupId} = req.params;
    const {email} = req.body;

    if(!mongoose.isValidObjectId(groupId)){
        throw new ApiError(400 , "Inavlid group Id");
    }

    if(!email){
        throw new ApiError(400 , "member email is required");
    }

    const group = await Group.findById(groupId);
    if(!group){
        throw new ApiError(404 , "group not found");
    }
    const isRequesterMember = group.members.some(
    (memberId) => memberId.toString() === req.user._id.toString()
    );
    if (!isRequesterMember) {
        throw new ApiError(403, "You must be a group member to add others");
    }

    const userToAdd = await User.findOne({email: email.trim().toLowerCase()});
    if(!userToAdd){
        throw new ApiError(404 , "user not found");
    }

    const alreadyMember = group.members.some(
        (memberId) => {
            return memberId.toString() === userToAdd._id.toString()
        }
    );
    if(alreadyMember){
        throw new ApiError(409 , "user is already a member of the group");
    }

    group.members.push(userToAdd._id);
    await group.save({validateBeforeSave : false});
    const updateGroup = await Group.findById(groupId).populate(
        "members",
        "username fullName email"
    );
    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            updateGroup,
            "Member added Successfully"
        )
    );
});

const getMyGroup = asyncHandler(async (req , res) => {
    const group = await Group.find({member : req.user._id})
    .populate("members" , "username fullName email")
    .sort({updatedAt : -1})

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            group,
            "user groups fetched successfully"
        )
    );
})

export {createGroup , addMember , getMyGroup};