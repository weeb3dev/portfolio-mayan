/** GMT correlation: the Julian day number of Long Count 0.0.0.0.0 (4 Ajaw 8 Kumk'u). */
const GMT_CORRELATION = 584283;
const UNIX_EPOCH_JDN = 2440588;

export const HAAB_DAYS = 365;
export const TZOLKIN_DAYS = 260;

export type MayaDate = {
  /** 1–13 */
  number: number;
  /** 0 = Imix … 19 = Ajaw */
  sign: number;
  /** 0–364, counted from the seating of Pop */
  haabDay: number;
  /** baktun, katun, tun, uinal, kin */
  longCount: [number, number, number, number, number];
};

const mod = (n: number, m: number) => ((n % m) + m) % m;

export function mayaDate(date: Date): MayaDate {
  const localMidnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round(localMidnight / 86_400_000) + UNIX_EPOCH_JDN - GMT_CORRELATION;

  return {
    number: mod(days + 3, 13) + 1,
    sign: mod(days + 19, 20),
    haabDay: mod(days + 348, HAAB_DAYS),
    longCount: [
      Math.floor(days / 144_000),
      Math.floor(days / 7_200) % 20,
      Math.floor(days / 360) % 20,
      Math.floor(days / 20) % 18,
      days % 20,
    ],
  };
}
