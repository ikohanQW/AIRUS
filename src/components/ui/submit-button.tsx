"use client";

import { useFormStatus } from "react-dom";
import { Button } from "./button";

export function SubmitButton({children,pendingLabel="Сохраняем…"}:{children:React.ReactNode;pendingLabel?:string}) {
  const {pending} = useFormStatus();
  return <Button type="submit" disabled={pending} aria-busy={pending}>{pending ? pendingLabel : children}</Button>;
}
