import "dotenv/config";
import dns from "node:dns";
import connectDB from "./db/index.js";
import app from "./app.js";
dns.setServers(["8.8.8.8", "1.1.1.1"]);

connectDB()
.then(() => {
    app.listen(process.env.PORT , () => {
        console.log(`app is listing on ${process.env.PORT} port`);
    });
})
.catch((err) => {
    console.error(`error : ${err}`);
});