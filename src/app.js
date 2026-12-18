import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import userRouter from "./routes/user.routes.js";
import groupRouter from "./routes/group.routes.js";

const app = express();
app.use(cors({
    origin : process.env.CORS_ORIGIN || "http://localhost:5000",
    credentials: true
}));

app.use(express.json({limit : "16kb"}));
app.use(express.urlencoded({limit : "16kb"}));
app.use(cookieParser());
app.use("/api/v1/users" , userRouter);
app.use("/api/v1/groups" , groupRouter);
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Expense Splitter API is running",
  });
});

export default app;