import { z } from "zod";
import { normalizeInstagram, normalizePhone } from "./pricing.js";

export const createOrderSchema = z
  .object({
    name: z
      .string({ required_error: "Nome é obrigatório" })
      .trim()
      .min(2, "Nome deve ter pelo menos 2 caracteres")
      .max(120, "Nome muito longo"),
    instagram: z
      .string()
      .trim()
      .max(60, "Instagram muito longo")
      .optional()
      .or(z.literal("")),
    phone: z
      .string()
      .trim()
      .max(20, "Telefone muito longo")
      .optional()
      .or(z.literal("")),
    quantity: z.coerce
      .number({
        required_error: "Quantidade é obrigatória",
        invalid_type_error: "Quantidade inválida",
      })
      .int("Quantidade deve ser um número inteiro")
      .min(1, "Compre pelo menos 1 rifa")
      .max(200, "Máximo de 200 rifas por pedido"),
  })
  .superRefine((data, ctx) => {
    const phone = normalizePhone(data.phone);
    const instagram = normalizeInstagram(data.instagram);
    if (!phone && !instagram) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Informe Instagram e/ou celular para contato",
        path: ["phone"],
      });
    }
  })
  .transform((data) => ({
    name: data.name.trim(),
    instagram: normalizeInstagram(data.instagram),
    phone: normalizePhone(data.phone),
    quantity: data.quantity,
  }));

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const dashboardLoginSchema = z.object({
  secret: z.string().min(1, "Senha obrigatória"),
});

export type DashboardLoginInput = z.infer<typeof dashboardLoginSchema>;

export const publicConfigSchema = z.object({
  organizationName: z.string(),
  eventTitle: z.string(),
  publicAppUrl: z.string(),
});

export type PublicConfig = z.infer<typeof publicConfigSchema>;
