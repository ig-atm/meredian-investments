import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function loadDatabaseUrlFromEnvFiles() {
  if (process.env.DATABASE_URL?.trim()) {
    return process.env.DATABASE_URL.trim();
  }

  for (const filename of [".env.local", ".env"]) {
    const filePath = path.join(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*DATABASE_URL\s*=\s*"?([^"#\n]+)"?\s*$/);
      if (match?.[1]) {
        return match[1].trim();
      }
    }
  }
  return "";
}

const dbUrl = loadDatabaseUrlFromEnvFiles();

if (dbUrl.startsWith("file:")) {
  const prodSchemaPath = path.join(process.cwd(), "prisma", "schema.prisma");
  const localSchemaPath = path.join(
    process.cwd(),
    "prisma",
    ".local-sqlite.prisma"
  );
  const schemaContent = fs.readFileSync(prodSchemaPath, "utf8");
  const sqliteSchema = schemaContent.replace(
    /provider\s*=\s*"postgresql"/,
    'provider = "sqlite"'
  );
  fs.writeFileSync(localSchemaPath, sqliteSchema, "utf8");

  execSync(`npx prisma generate --schema="${localSchemaPath}"`, {
    stdio: "inherit",
  });
  execSync(
    `npx prisma db push --schema="${localSchemaPath}" --skip-generate`,
    { stdio: "inherit" }
  );
} else {
  execSync("npx prisma generate", { stdio: "inherit" });
}
