import { readFile } from "node:fs/promises";
import path from "node:path";

export async function loadGuide() {
  const markdown = await readFile(path.join(process.cwd(), "USER_GUIDE.md"), "utf8");
  return markdown.split(/^## /m).slice(1).flatMap(part => {
    const [title, ...lines] = part.split("\n");
    if (!/^\d+\./.test(title)) return [];
    let content = lines.join("\n").trim();
    // Deployment details remain in the administrator's repository documentation.
    if (title.startsWith("15.")) content = content.replace(/Data konfigurasi proyek[\s\S]*?(?=### Checklist)/, "");
    const id = title.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
    return [{ id, title: title.replace(/^\d+\.\s*/, ""), content }];
  });
}
