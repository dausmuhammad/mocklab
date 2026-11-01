import test from "node:test";
import assert from "node:assert/strict";
import {
  requestValidationSchema,
  validateRequestBody,
  addressRequestValidation,
} from "../lib/request-validation.js";
import { endpointSchema } from "../lib/rules.js";
const address = {
  label: "Rumah",
  alamat: "Jl. Contoh Melati No. 12",
  kota: "Bandung",
  provinsi: "Jawa Barat",
};
test("alamat valid lolos; field wajib, tipe, dan panjang gagal dengan detail", () => {
  const config = requestValidationSchema.parse(addressRequestValidation);
  assert.equal(validateRequestBody(address, config).valid, true);
  const result = validateRequestBody(
    { label: "", alamat: "ab", kota: 10 },
    config,
  );
  assert.equal(result.valid, false);
  for (const key of ["label", "alamat", "kota", "provinsi"])
    assert.ok(result.errors[key].length);
  assert.equal(JSON.stringify(result.errors).includes('"kota":10'), false);
});
test("body bukan objek, field asing, null, dan field opsional divalidasi", () => {
  const config = requestValidationSchema.parse(addressRequestValidation);
  for (const body of [null, [], "abc", false])
    assert.equal(validateRequestBody(body, config).valid, false);
  assert.equal(
    validateRequestBody({ ...address, extra: "secret" }, config).valid,
    false,
  );
  assert.equal(
    validateRequestBody({ ...address, kota: null }, config).valid,
    false,
  );
  assert.equal(validateRequestBody({}, { enabled: false }).valid, true);
  const optional = requestValidationSchema.parse({
    enabled: true,
    fields: [{ name: "email", type: "string", format: "email" }],
  });
  assert.equal(validateRequestBody({}, optional).valid, true);
  assert.equal(validateRequestBody({ email: "salah" }, optional).valid, false);
  assert.equal(
    validateRequestBody({ email: "fiktif@example.test" }, optional).valid,
    true,
  );
});
test("angka tidak dikoersi; boolean false dan nol sah; array/object diperiksa", () => {
  const config = requestValidationSchema.parse({
    enabled: true,
    fields: [
      { name: "age", type: "integer", required: true, min: 0, max: 100 },
      { name: "active", type: "boolean", required: true },
      { name: "items", type: "array" },
      { name: "meta", type: "object" },
    ],
  });
  assert.equal(
    validateRequestBody({ age: 0, active: false, items: [], meta: {} }, config)
      .valid,
    true,
  );
  for (const age of ["10", 1.5, -1, 101])
    assert.equal(
      validateRequestBody({ age, active: true }, config).valid,
      false,
    );
  assert.equal(
    validateRequestBody({ age: 10, active: true, meta: [] }, config).valid,
    false,
  );
});
test("aturan ambigu/tidak aman dan validasi GET ditolak", () => {
  for (const fields of [
    [{ name: "__proto__", type: "string" }],
    [{ name: "constructor", type: "string" }],
    [
      { name: "a", type: "string" },
      { name: "a", type: "string" },
    ],
    [{ name: "a", type: "string", minLength: 5, maxLength: 2 }],
    [{ name: "a", type: "number", min: 5, max: 2 }],
    [{ name: "a", type: "boolean", minLength: 1 }],
  ])
    assert.equal(
      requestValidationSchema.safeParse({ enabled: true, fields }).success,
      false,
    );
  assert.equal(
    requestValidationSchema.safeParse({ enabled: true, fields: [] }).success,
    false,
  );
  assert.equal(
    endpointSchema.safeParse({
      name: "Alamat",
      method: "GET",
      path: "/alamat",
      requestValidation: addressRequestValidation,
    }).success,
    false,
  );
});
