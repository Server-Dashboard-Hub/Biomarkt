// Blatt-Symbol (Marke der Seite). Farbe ueber currentColor.
export default function Leaf({ size = 24 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M20.5 3.5C11 3.2 4.5 8.4 4.5 15.6c0 1.4.3 2.6.8 3.6C7 15.6 10 12.6 14 10.4c-2.7 2.3-5.1 5.4-6.6 9.2 1 .5 2.2.8 3.4.8 6.4 0 10-5.6 9.7-16.9z" fill="currentColor" />
    </svg>
  );
}
