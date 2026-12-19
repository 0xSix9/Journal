export const precision = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 4,
});
export const numbers = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});
export const dollars = (n: number) =>
  "$ " +
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(Math.abs(n));
export const cash = (n: number) =>
  (n < 0 ? "−" : n > 0 ? "+" : "") + dollars(n);
export const tone = (n: number) => (n > 0 ? "gain" : n < 0 ? "loss" : "");
export const dateLabel = (s: string) => {
  const d = new Date(s.slice(0, 10) + "T12:00:00");
  return Number.isNaN(d.getTime())
    ? s
    : new Intl.DateTimeFormat("en-US-u-ca-gregory", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(d);
};
