import { Sequelize } from "sequelize";

const sequelize = new Sequelize("school", "root", "Root@1234", {
  host: "localhost",
  dialect: "mysql",
  logging: false,
});

export default sequelize;