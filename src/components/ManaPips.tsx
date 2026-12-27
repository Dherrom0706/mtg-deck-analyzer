/** Pips circulares de identidad de color, como los símbolos de maná. */

const ORDER = ['W', 'U', 'B', 'R', 'G'];

export default function ManaPips({ colors }: { colors: string[] }) {
  const present = ORDER.filter((c) => colors.includes(c));
  if (present.length === 0) {
    return (
      <span className="pips" aria-label="Identidad incolora">
        <span className="pip pip-colorless" aria-hidden="true">◇</span>
      </span>
    );
  }
  return (
    <span className="pips" aria-label={`Identidad de color ${present.join('')}`}>
      {present.map((c) => (
        <span key={c} className={`pip pip-${c.toLowerCase()}`} aria-hidden="true">
          {c}
        </span>
      ))}
    </span>
  );
}
