import { promises as fs } from "node:fs";
import path from "node:path";

import type { TemplateSource } from "../templateRenderer.js";

export class FileTemplateProvider {
  constructor(private readonly templateDir: string) {}

  async loadTemplate(templateName: string, language = "en_US"): Promise<TemplateSource> {
    const basename = `${templateName}.${language}.json`;
    const filePath = path.join(this.templateDir, basename);
    const content = await fs.readFile(filePath, "utf-8");
    return JSON.parse(content) as TemplateSource;
  }
}

