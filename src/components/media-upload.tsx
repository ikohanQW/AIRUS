"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./ui/button";

export function MediaUpload() {
  const router = useRouter();
  const [message,setMessage] = useState("");
  const [pending,setPending] = useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/media",{method:"POST",body:data});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Невозможно загрузить файл.");
      form.reset();
      router.push("/admin/media?saved=1");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Невозможно загрузить файл.");
    } finally { setPending(false); }
  }
  return <form className="admin-form" onSubmit={submit}>
    <div className="admin-fields">
      <label>Файл<input name="file" type="file" accept=".jpg,.jpeg,.png,.webp,.avif,.pdf" required /><small>JPG, PNG, WebP, AVIF, PDF до 8 МБ.</small></label>
      <label>Название<input name="title" maxLength={180} /></label>
      <label>Альтернативный текст<input name="alt" maxLength={250} /></label>
      <label className="consent"><input name="public" type="checkbox" />Разрешить публичный доступ к файлу</label>
    </div>
    <Button type="submit" disabled={pending}>{pending ? "Загрузка…" : "Загрузить"}</Button>
    {message && <p className="form-error" role="alert">{message}</p>}
  </form>;
}
