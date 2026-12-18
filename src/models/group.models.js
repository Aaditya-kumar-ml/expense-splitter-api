import mongoose from "mongoose";

const groupSchema = new mongoose.Schema({
    name:{
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        default: "",
        trim: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    members: {
        type: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],
        validate: {
            validator: function(arr){
                return Array.isArray(arr) && arr.length > 0;
            },
            message: "A group must have at least one member"
        }
    },
    currency: {
        type: String,
        default: "INR",
        uppercase: true,
        trim: true
    }
} , {timestamps : true});

export const Group = mongoose.model("Group" , groupSchema);