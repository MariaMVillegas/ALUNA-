const peru = "es-PE";
const timeZone = "America/Lima";

const dateFormatter = new Intl.DateTimeFormat(peru, {
  timeZone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const clocks = {
  24: new Intl.DateTimeFormat(peru, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }),
  12: new Intl.DateTimeFormat(peru, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h12",
  }),
};
const soles = new Intl.NumberFormat(peru, {
  style: "currency",
  currency: "PEN",
});

export const formatDate = (date: Date) => dateFormatter.format(date);
export const formatTime = (date: Date, hours: 12 | 24 = 24) => clocks[hours].format(date);
export const formatPEN = (amount: number) => soles.format(amount);

export function formatDateTime(value: string, hours: 12 | 24 = 24) {
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime()) ? value : `${formatDate(date)} · ${formatTime(date, hours)}`;
}
