import { inputLead } from "@/lib/leads";
import { LeadSubmissionError, saveLead } from "@/server/leads";
import { allowedAttempt, requestAddress, sameOrigin } from "@/server/security";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Запрос отклонён." }, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "Неверный формат запроса." }, { status: 415 });
  const body = request.body?.getReader();
  if (!body) return Response.json({ error: "Пустой запрос." }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await body.read();
      if (done) break;
      length += value.byteLength;
      if (length > 32_000) {
        await body.cancel();
        return Response.json({ error: "Запрос слишком большой." }, { status: 413 });
      }
      chunks.push(value);
    }
    const parsed = inputLead.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    if (!parsed.success) {
      const issues = parsed.error.issues;
      const detail = issues.find(({ path }) => path[0] !== "honeypot")?.message;
      return Response.json({ error: detail || "Проверьте заполнение формы." }, { status: 400 });
    }
    const canSubmit = await allowedAttempt("lead", requestAddress(request.headers), 12, 10);
    if (!canSubmit) return Response.json({ error: "Слишком много попыток. Повторите отправку позже." }, { status: 429 });
    return Response.json(await saveLead(parsed.data), { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: "Неверный формат запроса." }, { status: 400 });
    if (error instanceof LeadSubmissionError) return Response.json({ error: error.message }, { status: error.status });
    console.error("Could not save an AIRUS lead");
    return Response.json({ error: "Не удалось сохранить заявку. Повторите отправку позже." }, { status: 503 });
  }
}
