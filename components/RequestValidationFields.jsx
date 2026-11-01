"use client";
import {
  Alert,
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { addressRequestValidation } from "@/lib/request-validation";
import styles from "./Studio.module.css";

export default function RequestValidationFields({ form }) {
  const enabled = Form.useWatch(["requestValidation", "enabled"], form);
  const method = Form.useWatch("method", form);
  return (
    <section style={{ marginTop: 24 }}>
      <h3>Validasi request body</h3>
      <Form.Item
        name={["requestValidation", "enabled"]}
        label="Aktifkan validasi body JSON"
        valuePropName="checked"
        extra={
          method === "GET"
            ? "GET tidak menggunakan body. Pilih method lain untuk mengatur validasi."
            : "Request valid diteruskan ke scenario yang dipilih atau default. Data request tidak disimpan."
        }
      >
        <Switch disabled={method === "GET"} />
      </Form.Item>
      {enabled && method !== "GET" && (
        <>
          <Alert
            type="info"
            showIcon
            title="Field wajib atau tipe salah → 422"
            description="JSON rusak → 400; Content-Type selain JSON → 415. Maksimum body 64 KiB. Aturan hanya untuk field tingkat atas; array/object diperiksa tipenya saja."
            style={{ marginBottom: 20 }}
          />
          <Button
            style={{ marginBottom: 16 }}
            onClick={() =>
              form.setFieldValue(
                "requestValidation",
                structuredClone(addressRequestValidation),
              )
            }
          >
            Gunakan contoh alamat
          </Button>
          <Form.Item
            name={["requestValidation", "allowUnknown"]}
            label="Izinkan field tambahan"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.List
            name={["requestValidation", "fields"]}
            rules={[
              {
                validator: async (_, fields) => {
                  if (!fields?.length)
                    throw new Error("Tambahkan minimal satu aturan field.");
                },
              },
            ]}
          >
            {(fields, { add, remove }, { errors }) => (
              <>
                {fields.map(({ key, name, ...rest }) => (
                  <div
                    key={key}
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: 9,
                      padding: 16,
                      marginBottom: 16,
                    }}
                  >
                    <Space
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: 12,
                      }}
                    >
                      <strong>Field {name + 1}</strong>
                      <Button
                        danger
                        type="text"
                        aria-label={`Hapus aturan field ${name + 1}`}
                        icon={<DeleteOutlined />}
                        onClick={() => remove(name)}
                      />
                    </Space>
                    <div className={styles.formRow}>
                      <Form.Item
                        {...rest}
                        name={[name, "name"]}
                        label="Nama field"
                        rules={[
                          {
                            required: true,
                            pattern: /^[A-Za-z][A-Za-z0-9_]{0,63}$/,
                            message:
                              "Mulai dengan huruf; gunakan huruf, angka, underscore.",
                          },
                        ]}
                      >
                        <Input placeholder="kota" />
                      </Form.Item>
                      <Form.Item
                        {...rest}
                        name={[name, "type"]}
                        label="Tipe data"
                        rules={[
                          { required: true, message: "Pilih tipe data." },
                        ]}
                      >
                        <Select
                          options={[
                            "string",
                            "number",
                            "integer",
                            "boolean",
                            "array",
                            "object",
                          ].map((v) => ({ value: v, label: v }))}
                          onChange={(type) => {
                            const current = form.getFieldValue([
                              "requestValidation",
                              "fields",
                              name,
                            ]);
                            form.setFieldValue(
                              ["requestValidation", "fields", name],
                              {
                                name: current.name,
                                required: current.required,
                                type,
                                format: "none",
                              },
                            );
                          }}
                        />
                      </Form.Item>
                    </div>
                    <Form.Item
                      {...rest}
                      name={[name, "required"]}
                      label="Wajib diisi"
                      valuePropName="checked"
                    >
                      <Switch />
                    </Form.Item>
                    <Form.Item
                      noStyle
                      shouldUpdate={(prev, next) =>
                        prev.requestValidation?.fields?.[name]?.type !==
                        next.requestValidation?.fields?.[name]?.type
                      }
                    >
                      {() => {
                        const type = form.getFieldValue([
                          "requestValidation",
                          "fields",
                          name,
                          "type",
                        ]);
                        return type === "string" ? (
                          <>
                            <div className={styles.formRow}>
                              <Form.Item
                                {...rest}
                                name={[name, "minLength"]}
                                label="Panjang minimum"
                                normalize={(v) => v ?? undefined}
                              >
                                <InputNumber
                                  min={0}
                                  max={65536}
                                  precision={0}
                                  style={{ width: "100%" }}
                                />
                              </Form.Item>
                              <Form.Item
                                {...rest}
                                name={[name, "maxLength"]}
                                label="Panjang maksimum"
                                normalize={(v) => v ?? undefined}
                              >
                                <InputNumber
                                  min={0}
                                  max={65536}
                                  precision={0}
                                  style={{ width: "100%" }}
                                />
                              </Form.Item>
                            </div>
                            <Form.Item
                              {...rest}
                              name={[name, "format"]}
                              label="Format"
                            >
                              <Select
                                options={[
                                  { value: "none", label: "Teks biasa" },
                                  { value: "email", label: "Email" },
                                ]}
                              />
                            </Form.Item>
                          </>
                        ) : ["number", "integer"].includes(type) ? (
                          <div className={styles.formRow}>
                            <Form.Item
                              {...rest}
                              name={[name, "min"]}
                              label="Nilai minimum"
                              normalize={(v) => v ?? undefined}
                            >
                              <InputNumber style={{ width: "100%" }} />
                            </Form.Item>
                            <Form.Item
                              {...rest}
                              name={[name, "max"]}
                              label="Nilai maksimum"
                              normalize={(v) => v ?? undefined}
                            >
                              <InputNumber style={{ width: "100%" }} />
                            </Form.Item>
                          </div>
                        ) : null;
                      }}
                    </Form.Item>
                  </div>
                ))}
                <Form.ErrorList errors={errors} />
                <Button
                  block
                  disabled={fields.length >= 50}
                  icon={<PlusOutlined />}
                  onClick={() =>
                    add({
                      name: "",
                      type: "string",
                      required: true,
                      format: "none",
                    })
                  }
                >
                  Tambah aturan field ({fields.length}/50)
                </Button>
              </>
            )}
          </Form.List>
        </>
      )}
    </section>
  );
}
