
import dotenv from "dotenv";
dotenv.config();
import jwt from "jsonwebtoken";

export const protect = (req, res, next) => {
  try {
    let token = req.cookies?.accessToken;
    if (!token && req.headers.authorization) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        error: "Unauthorized - No token",
      });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;

    next();

  } catch (err) {
    return res.status(401).json({
      error: "Unauthorized - Invalid token",
    });
  }
};



export const allowTeacher = (req, res, next) => {
  if (req.user.role !== "teacher") {
    return res.status(403).json({
      message: "Only teacher can upload content"
    });
  }
  next();
};




export const allowPrincipal = (req, res, next) => {
  if (req.user.role !== "principal") {
    return res.status(403).json({
      message: "Only principal can perform this action",
    });
  }
  next();
};