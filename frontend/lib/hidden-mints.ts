export const HIDDEN_MINTS = [
  "ZLidKPKTStDwroPTP4o8urKPsB1VRMUx1PKmPmk3M8H",
  "FbrazcGYme2nhmzGWPRTzHpbL6sGYNGsEPCTQFpDjzkc",
  "AFTToydboDd3kDe4bfbtoNMBqnEPgPgGTSYXUUk115Yd",
];

export const isHiddenMint = (mint: string) => HIDDEN_MINTS.includes(mint);
