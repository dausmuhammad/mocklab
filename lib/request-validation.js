import { z } from "zod";

export const emptyRequestValidation = {
  enabled: false,
  allowUnknown: true,
  fields: [],
};
export const addressRequestValidation = {
  enabled: true,
  allowUnknown: false,
  fields: [
    {
      name: "label",
      type: "string",
      required: true,
      minLength: 2,
      maxLength: 50,
    },
    {
      name: "alamat",
      type: "string",
      required: true,
      minLength: 5,
      maxLength: 300,
    },
    {
      name: "kota",
      type: "string",
      required: true,
      minLength: 2,
      maxLength: 100,
    },
    {
      name: "provinsi",
      type: "string",
      required: true,
      minLength: 2,
      maxLength: 100,
    },
  ],
};
const fieldRule = z
  .object({
    name: z
      .string()
      .regex(
        /^[A-Za-z][A-Za-z0-9_]{0,63}$/,
        "Nama field harus diawali huruf, diikuti huruf/angka/underscore (maksimum 64 karakter).",
      )
      .refine(
        (name) => !["constructor", "prototype"].includes(name),
        "Nama field ini tidak diizinkan.",
      ),
    type: z.enum(["string", "number", "integer", "boolean", "array", "object"]),
    required: z.boolean().default(false),
    minLength: z.number().int().min(0).max(65536).optional(),
    maxLength: z.number().int().min(0).max(65536).optional(),
    min: z.number().finite().optional(),
    max: z.number().finite().optional(),
    format: z.enum(["none", "email"]).default("none"),
  })
  .strict()
  .superRefine((f, ctx) => {
    if (
      f.minLength !== undefined &&
      f.maxLength !== undefined &&
      f.minLength > f.maxLength
    )
      ctx.addIssue({
        code: "custom",
        path: ["maxLength"],
        message: "Panjang maksimum harus ≥ minimum.",
      });
    if (f.min !== undefined && f.max !== undefined && f.min > f.max)
      ctx.addIssue({
        code: "custom",
        path: ["max"],
        message: "Nilai maksimum harus ≥ minimum.",
      });
    if (
      f.type !== "string" &&
      (f.minLength !== undefined ||
        f.maxLength !== undefined ||
        f.format === "email")
    )
      ctx.addIssue({
        code: "custom",
        message: "Batas panjang dan format email hanya untuk string.",
      });
    if (
      !["number", "integer"].includes(f.type) &&
      (f.min !== undefined || f.max !== undefined)
    )
      ctx.addIssue({
        code: "custom",
        message: "Batas nilai hanya untuk number/integer.",
      });
  });
export const requestValidationSchema = z
  .object({
    enabled: z.boolean().default(false),
    allowUnknown: z.boolean().default(true),
    fields: z.array(fieldRule).max(50, "Maksimum 50 aturan field.").default([]),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (new Set(v.fields.map((f) => f.name)).size !== v.fields.length)
      ctx.addIssue({
        code: "custom",
        path: ["fields"],
        message: "Nama field tidak boleh duplikat.",
      });
    if (v.enabled && !v.fields.length)
      ctx.addIssue({
        code: "custom",
        path: ["fields"],
        message: "Tambahkan setidaknya satu aturan field.",
      });
  });

// Only declarative rules; never run user code or coerce submitted values.
export function validateRequestBody(body, config) {
  const errors = Object.create(null);
  if (!config.enabled) return { valid: true, errors };
  if (body === null || typeof body !== "object" || Array.isArray(body))
    return {
      valid: false,
      errors: { _body: ["Request body harus berupa objek JSON."] },
    };
  const allowed = new Set(config.fields.map((f) => f.name));
  for (const field of config.fields) {
    const present = Object.hasOwn(body, field.name),
      value = body[field.name],
      messages = [];
    if (!present) {
      if (field.required) messages.push("Field wajib diisi.");
    } else {
      const matches =
        field.type === "array"
          ? Array.isArray(value)
          : field.type === "object"
            ? value !== null &&
              typeof value === "object" &&
              !Array.isArray(value)
            : field.type === "integer"
              ? Number.isInteger(value)
              : field.type === "number"
                ? typeof value === "number" && Number.isFinite(value)
                : typeof value === field.type;
      if (!matches) messages.push(`Tipe data harus ${field.type}.`);
      else if (field.type === "string") {
        if (field.required && !value.trim())
          messages.push("Field wajib diisi dan tidak boleh kosong.");
        if (field.minLength !== undefined && value.length < field.minLength)
          messages.push(`Panjang minimum ${field.minLength} karakter.`);
        if (field.maxLength !== undefined && value.length > field.maxLength)
          messages.push(`Panjang maksimum ${field.maxLength} karakter.`);
        if (field.format === "email" && !z.email().safeParse(value).success)
          messages.push("Format email tidak valid.");
      } else if (["number", "integer"].includes(field.type)) {
        if (field.min !== undefined && value < field.min)
          messages.push(`Nilai minimum ${field.min}.`);
        if (field.max !== undefined && value > field.max)
          messages.push(`Nilai maksimum ${field.max}.`);
      }
    }
    if (messages.length) errors[field.name] = messages;
  }
  if (
    !config.allowUnknown &&
    Object.keys(body).some((key) => !allowed.has(key))
  )
    errors._body = ["Body berisi field tambahan yang tidak diizinkan."];
  return { valid: Object.keys(errors).length === 0, errors };
}
