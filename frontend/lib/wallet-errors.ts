export function isWalletUserRejection(err: unknown): boolean {
  const text = stringifyError(err).toLowerCase();

  return (
    text.includes("user rejected") ||
    text.includes("rejected the request") ||
    text.includes("walletsigntransactionerror") ||
    text.includes("walletsendtransactionerror") ||
    text.includes("user declined") ||
    text.includes("user cancel") ||
    text.includes("cancelled") ||
    text.includes("canceled") ||
    text.includes("denied")
  );
}

function stringifyError(err: unknown): string {
  if (err instanceof Error) {
    const logs = (err as { logs?: string[] }).logs;
    if (Array.isArray(logs) && logs.length > 0) {
      return `${err.name} ${err.message} ${logs.join(" ")}`;
    }
    return `${err.name} ${err.message}`;
  }

  if (typeof err === "string") {
    return err;
  }

  if (typeof err === "object" && err !== null) {
    const value = err as {
      name?: string;
      message?: string;
      error?: { message?: string; errorMessage?: string; logs?: string[] };
      logs?: string[];
    };

    const parts: string[] = [];
    if (value.name) parts.push(value.name);
    if (value.message) parts.push(value.message);
    if (value.error?.message) parts.push(value.error.message);
    if (value.error?.errorMessage) parts.push(value.error.errorMessage);
    if (Array.isArray(value.logs)) parts.push(value.logs.join(" "));
    if (Array.isArray(value.error?.logs)) parts.push(value.error.logs.join(" "));

    if (parts.length > 0) {
      return parts.join(" ");
    }

    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }

  return "";
}