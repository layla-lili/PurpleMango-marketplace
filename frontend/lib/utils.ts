export type ClassValue = string | number | false | null | undefined;

export function cn(...inputs: ClassValue[]) {
  return inputs.filter(Boolean).join(" ");
}

export function truncateAddress(address: string, chars = 4): string {
  if (!address) return "";
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function lamportsToSol(lamports: number | bigint): number {
  return Number(lamports) / 1e9;
}

export function solToLamports(sol: number): bigint {
  return BigInt(Math.round(sol * 1e9));
}

function formatIntegerWithCommas(s: string): string {
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatSol(lamports: number | bigint): string {
  try {
    const lam =
      typeof lamports === "bigint" ? lamports : BigInt(Math.trunc(lamports));

    const billion = BigInt(1000000000);
    const whole = lam / billion; // SOL integer part
    const rem = lam % billion; // remaining lamports

    if (whole > BigInt(0)) {
      // show with two decimal places
      const fracHundred = (rem + BigInt(5000000)) / BigInt(10000000); // 0..100 with rounding
      let wholeAdj = whole;
      let frac = Number(fracHundred);
      if (frac >= 100) {
        wholeAdj = wholeAdj + BigInt(1);
        frac = 0;
      }
      const wholeStr = formatIntegerWithCommas(wholeAdj.toString());
      return `${wholeStr}.${frac.toString().padStart(2, "0")}`;
    }

    // For sol < 1, produce variable precision
    const smallSol = Number(rem) / 1e9;
    if (smallSol === 0) return "0";
    if (smallSol >= 0.0001)
      return smallSol.toLocaleString(undefined, { maximumFractionDigits: 6 });
    return smallSol.toFixed(9).replace(/0+$/, "");
  } catch (e) {
    const sol = Number(lamports) / 1e9;
    if (sol === 0) return "0";
    if (sol >= 1)
      return sol.toLocaleString(undefined, { maximumFractionDigits: 2 });
    if (sol >= 0.0001)
      return sol.toLocaleString(undefined, { maximumFractionDigits: 6 });
    return sol.toFixed(9).replace(/0+$/, "");
  }
}
