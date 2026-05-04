export type ClassValue = string | number | false | null | undefined;

export function cn(...inputs: ClassValue[]) {
  return inputs.filter(Boolean).join(" ");
}

export function truncateAddress(address: string, chars = 4): string {
  if (!address) return "";
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function lamportsToSol(lamports: number): number {
  return lamports / 1e9;
}

export function solToLamports(sol: number): number {
  return Math.round(sol * 1e9);
}

export function formatSol(lamports: number): string {
  const sol = lamportsToSol(lamports);
  if (sol === 0) return "0";
  if (sol >= 1)
    return sol.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (sol >= 0.0001)
    return sol.toLocaleString(undefined, { maximumFractionDigits: 6 });
  return sol.toFixed(9).replace(/0+$/, "");
}
