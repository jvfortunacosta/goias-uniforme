import { z } from "zod";

// O pagamento como o Mercado Pago devolve. Só interessa o Pix que ainda espera.
const pixEsperando = z.object({
  payment_method_id: z.literal("pix"),
  status: z.literal("pending"),
  date_of_expiration: z.string().nullish(),
  point_of_interaction: z.object({
    transaction_data: z.object({
      qr_code: z.string().min(1),
      qr_code_base64: z.string().nullish(),
    }),
  }),
});

/** Código e QR Code do Pix guardado no pedido, ou null se venceu ou não existe. */
export function pixParaPagar(mercadopagoRaw: unknown, agora = Date.now()) {
  const lido = pixEsperando.safeParse(mercadopagoRaw);
  if (!lido.success) return null;
  const { date_of_expiration: validade, point_of_interaction } = lido.data;
  if (validade && Date.parse(validade) <= agora) return null;
  const { qr_code, qr_code_base64 } = point_of_interaction.transaction_data;
  return { codigo: qr_code, imagemBase64: qr_code_base64 || null };
}
