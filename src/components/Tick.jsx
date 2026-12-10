// Gezeichneter Haken (statt Textzeichen): rund, kraeftig, sauber auf jeder Groesse.
export default function Tick() {
  return (
    <span className="pick-box" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        <path d="M5.5 12.8l4.3 4.2L18.6 7.6" />
      </svg>
    </span>
  );
}
