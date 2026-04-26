import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
import { registerSchema, loginSchema } from "../validators/authValidator.js";
import { redisClient } from "../app.js"
import dotenv from "dotenv";
dotenv.config();

export const register = async (req, res) => {
  try {
    const { error, value } = registerSchema.validate(req.body);

    if (error) {
      return res.status(400).json({
        error: error.details[0].message,
      });
    }

    const { name, email, password, role } = value;

    const existing = await User.findOne({ where: { email } });

    if (existing) {
      return res.status(400).json({
        message: "Email already exists",
      });
    }
    const hash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hash,
      role
    });

    res.json({ message: "User registered", user });

  } catch (err) {
    console.log(err);
    res.status(500).json({ error: err.message });
  }
};



export const login = async (req, res) => {
  try {
    const MAX_ATTEMPTS = 3;
    const BLOCK_DURATION = 5 * 60;

    let { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: "Email and password required",
      });
    }

    email = email.toLowerCase().trim();

    const blockKey = `login:block:${email}`;
    const attemptsKey = `login:attempts:${email}`;

    const isBlocked = await redisClient.get(blockKey);
    if (isBlocked) {
      const ttl = await redisClient.ttl(blockKey);
      const minutes = Math.ceil(ttl / 60);
      return res.status(429).json({
        message: `Too many attempts. Try after ${minutes} minute${minutes > 1 ? "s" : ""}`,
      });
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    if (!user || !(await bcrypt.compare(password, user.password))) {

      const attempts = await redisClient.incr(attemptsKey);

      if (attempts === 1) {
        await redisClient.expire(attemptsKey, BLOCK_DURATION);
      }

      const remaining = MAX_ATTEMPTS - attempts;

      if (attempts >= MAX_ATTEMPTS) {
        await redisClient.set(blockKey, "1", { EX: BLOCK_DURATION });
        await redisClient.del(attemptsKey);

        return res.status(429).json({
          message: "Too many failed attempts. Try after 5 minutes",
        });
      }

      return res.status(400).json({
        error: `Invalid credentials. ${remaining} attempt${remaining > 1 ? "s" : ""} remaining`,
      });
    }

    await redisClient.del(attemptsKey);
    await redisClient.del(blockKey);

    const accessToken = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    );

    const refreshToken = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: "1h" }
    );

    await redisClient.set(`refresh_${user.id}`, refreshToken, {
      EX: 60 * 60,
    });

    res.cookie("accessToken", accessToken, {
      httpOnly: true,
      secure: false,
      sameSite: "strict",
      maxAge: 10 * 60 * 1000,
    });

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: false,
      sameSite: "strict",
      maxAge: 60 * 60 * 1000,
    });

    res.json({
      message: "Login successful",
    });

  } catch (err) {
    console.log("ERROR:", err);
    res.status(500).json({
      error: err.message,
    });
  }
};


export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;

    console.log("token:", token);

    if (!token) {
      return res.status(401).json({ error: "No token" });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_REFRESH_SECRET
    );

    const storedToken = await redisClient.get(`refresh_${decoded.id}`);

    if (storedToken !== token) {
      return res.status(403).json({ error: "Invalid refresh token" });
    }

    const newAccessToken = jwt.sign(
      { id: decoded.id, role: decoded.role },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    );

    res.cookie("accessToken", newAccessToken, {
      httpOnly: true,
      sameSite: "strict",
    });

    res.json({
      message: "Token refreshed",
    });

  } catch (err) {
    console.log("Refresh Error:", err.message);

    res.status(403).json({
      error: "Invalid token",
    });
  }
};

export const logout = async (req, res) => {
  const token = req.cookies.refreshToken;

  if (token) {
    const decoded = jwt.decode(token);
    await redisClient.del(`refresh_${decoded.id}`);
  }

  res.clearCookie("accessToken");
  res.clearCookie("refreshToken");

  res.json({ message: "Logged out" });
};