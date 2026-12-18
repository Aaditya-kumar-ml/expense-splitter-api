import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.models.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken";

const generateAccessAndRefreshToken = async (userId) => {
    const user = await User.findById(userId);
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });
    return { accessToken, refreshToken };
};

const registerUser = asyncHandler(async (req, res) => {
    const { fullName, username, email, password } = req.body;
    if (!fullName || !username || !email || !password) {
        throw new ApiError(400, "FULLNAME , USERNAME , EMAIL , PASSWORD ARE REQUIRED");
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedUsername = username.toLowerCase().trim();
    const exisitinguser = await User.findOne({
        $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });
    if (exisitinguser) {
        throw new ApiError(409, "User with email or username already exist");
    }

    const user = await User.create({
        fullName: fullName.trim(),
        username: normalizedUsername,
        email: normalizedEmail,
        password: password,
    });

    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken"
    );

    return res
    .status(201)
    .json(new ApiResponse(201, createdUser, "USER REGISTERED SUCCESSFULLY"));

});

const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        throw new ApiError(400, "Email and password is required");
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
        throw new ApiError(404, "User doesnot exist");
    }

    const isPasswordValid = await user.isPasswordCorrect(password);
    if (!isPasswordValid) {
        throw new ApiError(401, "INVALID CREDENTIALS");
    }

    const { accessToken, refreshToken } = await generateAccessAndRefreshToken(
        user._id
    );

    const loggedInUser = await User.findById(user._id).select(
        "-password"
    );

    const options = {
        httpOnly: true,
        secure: false,
    };

    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(new ApiResponse(200, loggedInUser, "USER LOGGEDIN"));
});

const logoutUser = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $unset: {
                refreshToken: 1,
            },
        },
        { new: true }
    );

    const options = {
        httpOnly: true,
        secure: false,
    };

    return res
        .status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(new ApiResponse(200, {}, "User LoggedOut"));
});

const getCurrentUser = asyncHandler(async (req , res) => {
    const user = await User.findById(req.user._id).select(
        "-password -refreshToken"
    );

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            user,
            "user fetched Successfully"
        )
    )
});

const refreshAccessToken = asyncHandler(async (req , res) => {
    const incommingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if(!incommingRefreshToken){
        throw new  ApiError(401 , "Refresh is required");
    }

    const decodedToken = jwt.verify(
        incommingRefreshToken,
        process.env.REFRESH_TOKEN_SECRET
    );

    const user = await User.findById(decodedToken?._id);
    if(!user){
        throw new ApiError(401 , "invalid refresh token");
    }

    if(incommingRefreshToken !== user.refreshToken){
        throw new ApiError(401 , "refresh token is expired or already used");
    }

    const accessToken = user.generateAccessToken();
    const newRefreshToken = user.generateRefreshToken();

    user.refreshToken = newRefreshToken;
    await user.save({ validateBeforeSave: false });

    const options = {
      httpOnly: true,
      secure: false,
    };

    return res
      .status(200)
      .cookie("accessToken", accessToken, options)
      .cookie("refreshToken", newRefreshToken, options)
      .json(
        new ApiResponse(
          200,
          { accessToken, refreshToken: newRefreshToken },
          "Access token refreshed successfully"
        )
    );
})

export {refreshAccessToken , getCurrentUser , registerUser, loginUser, logoutUser };