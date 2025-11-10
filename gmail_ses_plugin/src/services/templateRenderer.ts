import Handlebars from "handlebars";

import type { RenderedMessage, TemplatePayload } from "../domain/types.js";

export interface TemplateSource {
  subject: string;
  htmlBody?: string;
  textBody?: string;
}

export interface TemplateProvider {
  loadTemplate(templateName: string, language?: string): Promise<TemplateSource>;
}

export class TemplateRenderer {
  constructor(private readonly templateProvider: TemplateProvider) {}

  async render(
    templateName: string,
    payload: TemplatePayload,
    language?: string
  ): Promise<RenderedMessage> {
    const template = await this.templateProvider.loadTemplate(templateName, language);

    const compile = (value?: string) => {
      if (!value) {
        return undefined;
      }
      return Handlebars.compile(value, { noEscape: false })(payload);
    };

    return {
      subject: compile(template.subject) ?? "Notification",
      htmlBody: compile(template.htmlBody),
      textBody: compile(template.textBody)
    };
  }
}

