import mongoose from "mongoose";

const splitSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        owedAmount: {
            type: Number,
            required: true,
            min: [0, "Owed amount cannot be negative"]
        },
        percentage: {
            type: Number,
            min: 0,
            max: 100
        }
    },
    { _id: false }
);
const expenseSchema = new mongoose.Schema({
    description: {
        type: String,
        required: true,
        trim: true
    },
    amount: {
        type: Number,
        required: true
    },
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref : "Group",
        required: true,
        index : true
    },
    paidBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref : "User",
        required: true,
        index : true
    },
    splitType: {
        type: String,
        enum: ["EQUAL", "EXACT", "PERCENTAGE"],
        default: "EQUAL",
        required: true
    },
    splits: {
        type: [splitSchema],
        validate: {
            validator: function (arr) {
                return Array.isArray(arr) && arr.length > 0;
            },
            message: "At least one participant is required in splits"
        }
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    expenseDate: {
        type: Date,
        default: Date.now
    }
});

export const Expense = mongoose.model("Expense" , expenseSchema);