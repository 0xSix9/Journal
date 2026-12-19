import { tone } from "./format";
export function Glyph({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    more: "M12 5h.01 M12 12h.01 M12 19h.01",
    dashboard: "M3 3h8v8H3z M14 3h7v5h-7z M3 14h8v7H3z M14 11h7v10h-7z",
    calendar: "M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16",
    risk: "M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z M9 12l2 2 4-5",
    journal: "M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5",
    chart: "M4 20V4 M4 20h16 M8 16l4-5 4 2 5-8",
    plus: "M12 5v14 M5 12h14",
    close: "M6 6l12 12 M18 6L6 18",
    lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3",
    arrow: "M5 12h14 M14 7l5 5-5 5",
    edit: "M4 20l4-1 12-12-4-4L4 15z",
    trash: "M4 7h16 M9 7V4h6v3 M7 7l1 13h8l1-13",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Mark({ value = 0 }: { value?: number }) {
  return <i className={"mark " + tone(value)} aria-hidden />;
}
