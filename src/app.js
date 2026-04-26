import dotenv from "dotenv";
import express from "express";
import { connectDB } from "./config/dbConnect.js";
import sequelize from "./config/db.js";
import cookieParser from "cookie-parser";
import { createClient } from "redis"
import authRoutes from "./routes/authRoutes.js";
import contentRoutes from "./routes/contentRoutes.js";

dotenv.config();

const app = express();


const redisUrl = process.env.REDIS_URL;

if (!redisUrl) {
  console.log('Missing redis url');
  process.exit(1);
}

export const redisClient = createClient({
  url: redisUrl
});

redisClient.connect().then(() => {
  console.log("connected to redis");
}).catch((err) => {
  console.log(err);

})

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.send("GROW BIG PUBLIC API IS RUNNING ");
});
app.use("/api/auth", authRoutes);
app.use("/api/content", contentRoutes);

const startServer = async () => {
  try {
    await connectDB();

    await sequelize.sync({ force: true });

    app.listen(3000, () => {
      console.log("🚀 Server running on http://localhost:3000");
    });

  } catch (err) {
    console.error("❌ Server start failed:", err);
  }
};

startServer();


