import User from "./User.js";
import Content from "./Content.js";

User.hasMany(Content, { foreignKey: "uploadedBy" });
Content.belongsTo(User, { foreignKey: "uploadedBy" });

export { User, Content };