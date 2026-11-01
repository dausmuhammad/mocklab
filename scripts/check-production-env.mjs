import { validateProductionConfig } from "../lib/production-config.js";
try {
  validateProductionConfig();
} catch (error) {
  console.error(`Konfigurasi produksi belum siap:\n${error.message}`);
  process.exit(1);
}
