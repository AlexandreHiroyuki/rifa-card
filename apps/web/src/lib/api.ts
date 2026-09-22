import type { PublicConfig } from "@rifa-card/shared";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseJson(res: Response) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function api<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = await parseJson(res);
  if (!res.ok) {
    throw new ApiError(
      (data && data.error) || "Algo deu errado. Tente de novo.",
      res.status,
    );
  }
  return data as T;
}

export function fetchConfig() {
  return api<PublicConfig>("/api/config");
}
