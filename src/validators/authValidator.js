import Joi from "joi";

export const registerSchema = Joi.object({
  name: Joi.string().min(3).required(),

  email: Joi.string().email().required(),

  password: Joi.string()
    .pattern(new RegExp("^(?=.*[a-zA-Z])(?=.*[0-9])(?=.*[@$!%*?&]).{6,}$"))
    .required()
    .messages({
      "string.pattern.base":
        "Password must contain letter, number and special character",
    }),
    role: Joi.string()
    .valid("student", "teacher", "principal")
    .optional(),
});

export const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});