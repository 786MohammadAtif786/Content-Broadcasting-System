
import sequelize from "../config/db.js";
import { DataTypes } from "sequelize";

const Notification = sequelize.define("Notification", {
  message: DataTypes.STRING,
  type: DataTypes.STRING,
  userId: DataTypes.INTEGER,
  isRead: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
});

export default Notification;