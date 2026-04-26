import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Content = sequelize.define("Content", {
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },

  fileUrl: {
    type: DataTypes.STRING,
    allowNull: false,
  },

  subject: {
    type: DataTypes.STRING,
  },

  description: {
    type: DataTypes.TEXT,
  },

  startTime: {
    type: DataTypes.DATE,
  },

  endTime: {
    type: DataTypes.DATE,
  },

  rotationDuration: {
    type: DataTypes.INTEGER,
  },
  status: {
  type: DataTypes.ENUM("pending", "approved", "rejected"),
  defaultValue: "pending",
  },
    rejectionReason: {
    type: DataTypes.STRING,
    allowNull: true,
  },

  uploadedBy: {
    type: DataTypes.INTEGER,
  },
});



export default Content;