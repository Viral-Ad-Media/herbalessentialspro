/* Simple 20x20 menu icons drawn for this admin (not WordPress's Dashicons). */
const paths = {
  dashboard: "M10 3a8 8 0 0 0-8 8c0 1.9.7 3.7 1.8 5h12.4A8 8 0 0 0 10 3zm0 2a6 6 0 0 1 5.3 8.8l-4.1-4.1A1.5 1.5 0 1 0 9.3 11l4.6 3H6.1A6 6 0 0 1 10 5z",
  posts: "M13.6 2.3l4.1 4.1-2 .6-3 3 .5 4.6-1.6 1.6-3.3-3.3L3.5 17.7l-1.2-1.2 4.8-4.8-3.3-3.3 1.6-1.6 4.6.5 3-3z",
  media: "M2 4h12v10H2zm2 2v6l3-3 2 2 2-2 1 1V6zm11 1h3v11H5v-3h2v1h9z",
  pages: "M4 2h8l4 4v12H4zm7 1.5V7h3.5zM6 9v1.5h8V9zm0 3v1.5h8V12zm0 3v1.5h5V15z",
  comments: "M3 3h14v10H8l-4 4v-4H3z",
  users: "M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8c0-3.9 3.1-6 7-6s7 2.1 7 6z",
  settings: "M3 5h8V3h2v2h4v2h-4v2h-2V7H3zm0 8h3v-2h2v2h9v2H8v2H6v-2H3z",
  seo: "M3 17V3h2v12h12v2zm4-3V9h2v5zm4 0V6h2v8zm4 0v-3h2v3z",
  plus: "M9 3h2v6h6v2h-6v6H9v-6H3V9h6z",
  home: "M10 2l8 7h-2v8h-4v-5H8v5H4V9H2z",
  tag: "M2 3h7l9 9-6 6-9-9zm4 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
};
export type IconName = keyof typeof paths;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={className}>
      <path d={paths[name]} />
    </svg>
  );
}
