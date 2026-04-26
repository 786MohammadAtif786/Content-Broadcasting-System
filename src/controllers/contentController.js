import { Op } from "sequelize";
import moment from "moment";
import Notification from '../models/Notification.js';
import { User, Content } from '../models/index.js'


export const uploadContent = async (req, res) => {
  try {
    const {
      title,
      subject,
      description,
      startTime,
      endTime,
      rotationDuration,
    } = req.body;

    if (!title || !subject) {
      return res.status(400).json({
        message: "Required fields missing",
      });
    }

    const fileUrl = req.file?.path;
    if (!fileUrl) {
      return res.status(400).json({
        message: "File required",
      });
    }


    const start = moment.utc(
      startTime.trim(),
      ["DD/MM/YYYY h:mmA", "DD/MM/YYYY hh:mmA", moment.ISO_8601],
      true
    );


    const end = moment.utc(
      endTime.trim(),
      ["DD/MM/YYYY h:mmA", "DD/MM/YYYY hh:mmA", moment.ISO_8601],
      true
    );


    const now = moment.utc().add(1, "minute");

    if (start.isSameOrBefore(now)) {
      return res.status(400).json({
        message: "Start time must be at least 1 minute in the future",
      });
    }

    if (end.isSameOrBefore(now)) {
      return res.status(400).json({
        message: "End time must be in the future",
      });
    }


    if (!start.isValid() || !end.isValid()) {
      return res.status(400).json({
        message: "Invalid date format. Use DD/MM/YYYY hh:mmAM/PM",
      });
    }

    if (start.isSameOrAfter(end)) {
      return res.status(400).json({
        message: "End time must be after start time",
      });
    }

    const startDate = start.toDate();
    const endDate = end.toDate();

    const rotation =
      rotationDuration !== undefined && rotationDuration !== ""
        ? parseInt(rotationDuration)
        : null;

    if (rotationDuration && isNaN(rotation)) {
      return res.status(400).json({
        message: "rotationDuration must be a number",
      });
    }

    const content = await Content.create({
      title,
      subject,
      description,
      startTime: startDate,
      endTime: endDate,
      rotationDuration: rotation,
      fileUrl,
      uploadedBy: req.user.id,
      status: "pending",
    });

    const principals = await User.findAll({
      where: { role: "principal" },
      attributes: ["id"],
    });

    if (principals.length) {
      const notifications = principals.map((p) => ({
        message: `New content uploaded: ${title}`,
        type: "content_upload",
        userId: p.id,
      }));

      await Notification.bulkCreate(notifications);
    }

    res.status(201).json({
      message: "Content uploaded successfully",
      content,
    });

  } catch (err) {
    console.error("Upload Error:", err.message);
    res.status(500).json({
      message: "Server error",
    });
  }
};


export const getLiveContentByTeacher = async (req, res) => {
  try {
    const teacherId = parseInt(req.params.teacherId);
    if (!teacherId) {
      return res.status(400).json({
        message: "Invalid teacherId",
      });
    }

    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

    const now = new Date();
    const nowIST = new Date(now.getTime() + IST_OFFSET_MS);

    console.log("NOW (UTC):", now.toISOString());
    console.log("NOW (IST for query):", nowIST.toISOString());

    const contents = await Content.findAll({
      where: {
        uploadedBy: teacherId,
        status: "approved",
        startTime: { [Op.lte]: nowIST },
        endTime: { [Op.gte]: nowIST },
      },
      include: [
        {
          model: User,
          attributes: ["id", "name"],
        },
      ],
      order: [["startTime", "ASC"]],
    });

    console.log("TOTAL CONTENT:", contents.length);

    if (!contents.length) {
      return res.json({
        message: "No content available",
      });
    }

    const subjectMap = {};
    contents.forEach((item) => {
      if (!subjectMap[item.subject]) {
        subjectMap[item.subject] = [];
      }
      subjectMap[item.subject].push(item);
    });

    const result = [];

    Object.keys(subjectMap).forEach((subject) => {
      const subjectContents = subjectMap[subject];

      subjectContents.sort(
        (a, b) => new Date(a.startTime) - new Date(b.startTime)
      );

      const rotationDuration = subjectContents[0].rotationDuration;
      let activeContent = subjectContents;

      if (rotationDuration) {
        const rotationMs = rotationDuration * 60 * 1000;


        const baseStart = Math.min(
          ...subjectContents.map(
            (c) => new Date(c.startTime).getTime() - IST_OFFSET_MS
          )
        );

        const diff = Date.now() - baseStart;

        if (diff < 0) {
          console.log("SUBJECT:", subject, "INDEX: 0 (not started yet)");
          activeContent = [subjectContents[0]];
        } else {
          const index =
            Math.floor(diff / rotationMs) % subjectContents.length;
          console.log(
            "SUBJECT:",
            subject,
            "INDEX:",
            index,
            "TOTAL:",
            subjectContents.length
          );
          activeContent = [subjectContents[index]];
        }
      }

      const c = activeContent[0];
      if (!c) return;

      result.push({
        subject,
        content: {
          id: c.id,
          title: c.title,
          subject: c.subject,
          description: c.description,
          fileUrl: c.fileUrl,
          teacherId: c.uploadedBy,
          teacherName: c.User?.name || "Unknown",
          startTime: new Date(c.startTime).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          }),
          endTime: new Date(c.endTime).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          }),
          rotationDuration: c.rotationDuration,
        },
      });
    });

    if (!result.length) {
      return res.json({
        message: "No content available",
      });
    }

    res.json(result);
  } catch (err) {
    console.error("Live API Error:", err.message);
    res.status(500).json({
      message: "Server error",
    });
  }
};



export const getActiveContent = async (req, res) => {
  const now = new Date();

  const contents = await Content.findAll({
    where: {
      status: "approved",
      startTime: { [Op.lte]: now },
      endTime: { [Op.gte]: now },
    },
    order: [["createdAt", "ASC"]],
  });

  if (!contents.length) {
    return res.json([]);
  }

  const rotationDuration = contents[0].rotationDuration;

  let activeContent = contents;

  if (rotationDuration) {
    const rotationMs = rotationDuration * 60 * 1000;

    const index = Math.floor(
      (Date.now() / rotationMs) % contents.length
    );

    activeContent = [contents[index]];
  }

  const formatted = activeContent.map((c) => ({
    ...c.toJSON(),
    startTime: new Date(c.startTime).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    }),
    endTime: new Date(c.endTime).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    }),
  }));

  res.json(formatted);
};






/*****************Principal************************/
export const approveContent = async (req, res) => {
  try {
    const content = await Content.findByPk(req.params.id);

    if (!content) {
      return res.status(404).json({
        message: "Content not found",
      });
    }

    if (!content.startTime || !content.endTime) {
      return res.status(400).json({
        message: "Cannot approve without start and end time",
      });
    }


    if (content.status === "approved") {
      return res.status(400).json({
        message: "Content is already approved",
      });
    }

    if (content.status === "rejected") {
      return res.status(400).json({
        message: "Rejected content cannot be approved",
      });
    }

    content.status = "approved";
    content.approvedBy = req.user.id;
    content.approvedAt = new Date();

    await content.save();

    res.json({
      message: "Content approved successfully",
      content,
    });

  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
};


export const rejectContent = async (req, res) => {
  const { reason } = req.body;

  if (!reason || reason.trim().length < 5) {
    return res.status(400).json({
      message: "Reason must be at least 5 characters",
    });
  }

  const content = await Content.findByPk(req.params.id);

  if (!content) {
    return res.status(404).json({ message: "Not found" });
  }

  content.status = "rejected";
  content.rejectionReason = reason;

  await content.save();

  res.json({ message: "Content rejected", content });
};


export const getAllContentForPrincipal = async (req, res) => {
  try {
    const { status } = req.query;

    const where = {};

    if (status) {
      where.status = status;
    }

    const contents = await Content.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    res.json(contents);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


export const getPendingContent = async (req, res) => {
  const contents = await Content.findAll({
    where: { status: "pending" },
    order: [["createdAt", "DESC"]],
  });

  res.json(contents);
};



export const getApprovedContent = async (req, res) => {
  const contents = await Content.findAll({
    where: { status: "approved" },
  });

  res.json(contents);
};


export const getRejectedContent = async (req, res) => {
  const contents = await Content.findAll({
    where: { status: "rejected" },
  });

  res.json(contents);
};


//tecacher
export const getMyContent = async (req, res) => {
  const contents = await Content.findAll({
    where: {
      uploadedBy: req.user.id,
    },
    order: [["createdAt", "DESC"]],
  });

  res.json(contents);
};

export const getMyPending = async (req, res) => {
  const contents = await Content.findAll({
    where: {
      uploadedBy: req.user.id,
      status: "pending",
    },
  });

  res.json(contents);
};


export const getMyApproved = async (req, res) => {
  const contents = await Content.findAll({
    where: {
      uploadedBy: req.user.id,
      status: "approved",
    },
  });

  res.json(contents);
};


export const getMyRejected = async (req, res) => {
  const contents = await Content.findAll({
    where: {
      uploadedBy: req.user.id,
      status: "rejected",
    },
  });

  res.json(contents);
};