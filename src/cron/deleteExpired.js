// import cron from "node-cron";
// import { Op } from "sequelize";
// import Content from "../models/Content.js";


// cron.schedule("*/6 * * * *", async () => {
//   try {
//     console.log("🧹 Running cleanup job...");

//     const now = new Date();

//     const deletedCount = await Content.destroy({
//       where: {
//         endTime: {
//           [Op.lt]: now,
//         },
//       },
//     });

//     console.log(`✅ Deleted ${deletedCount} expired contents`);
//   } catch (err) {
//     console.error("❌ Cleanup error:", err.message);
//   }
// });