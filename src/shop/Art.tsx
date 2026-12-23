import type { Art as Kind } from "@/lib/catalog";

const lenses = (
  <>
    <rect className="c" x="39" y="13" width="26" height="26" rx="9" />
    <circle className="a" cx="47" cy="21" r="4" />
    <circle className="a" cx="57" cy="31" r="4" />
  </>
);

/** Desenhos dos acessórios. a = corpo, b = espessura, c = detalhe escuro, d = luz verde, e = traço, g = superfície cinza */
const art: Record<Kind, React.ReactNode> = {
  case: (
    <>
      <rect className="b" x="32" y="10" width="56" height="106" rx="15" />
      <rect className="g" x="32" y="5" width="56" height="106" rx="15" />
      {lenses}
    </>
  ),
  clear: (
    <>
      <rect className="c" x="37" y="11" width="46" height="96" rx="12" />
      {lenses}
      <rect className="glass" x="31" y="5" width="58" height="108" rx="17" />
    </>
  ),
  armor: (
    <>
      <rect className="c" x="28" y="3" width="26" height="28" rx="11" />
      <rect className="c" x="66" y="3" width="26" height="28" rx="11" />
      <rect className="c" x="28" y="88" width="26" height="28" rx="11" />
      <rect className="c" x="66" y="88" width="26" height="28" rx="11" />
      <rect className="a" x="32" y="7" width="56" height="105" rx="13" />
      <path className="e" d="M46 62h28M46 74h28M46 86h28" />
      {lenses}
    </>
  ),
  film: (
    <>
      <rect className="c" x="22" y="12" width="52" height="100" rx="13" />
      <rect className="g" x="26" y="16" width="44" height="92" rx="10" />
      <rect className="glass" x="42" y="6" width="54" height="102" rx="13" />
      <path className="e" d="M52 32 70 14M54 46 84 16" />
    </>
  ),
  privacy: (
    <>
      <rect className="c" x="22" y="12" width="52" height="100" rx="13" />
      <rect className="g" x="26" y="16" width="44" height="92" rx="10" />
      <rect className="glass dark" x="42" y="6" width="54" height="102" rx="13" />
      <path className="e" d="M54 14v86M62 12v90M70 12v90M78 12v90M86 14v86" />
    </>
  ),
  lens: (
    <>
      <rect className="b" x="16" y="20" width="88" height="88" rx="26" />
      <rect className="a" x="16" y="15" width="88" height="88" rx="26" />
      {[
        [42, 41],
        [78, 41],
        [42, 77],
      ].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <circle className="c" cx={x} cy={y} r="15" />
          <circle className="d" cx={x} cy={y} r="6" />
        </g>
      ))}
      <circle className="c" cx="78" cy="77" r="5" />
    </>
  ),
  plug: (
    <>
      <path className="e thick" d="M45 34V12M75 34V12" />
      <rect className="b" x="24" y="36" width="72" height="76" rx="22" />
      <rect className="a" x="24" y="31" width="72" height="76" rx="22" />
      <rect className="c" x="45" y="80" width="30" height="10" rx="5" />
      <path className="d" d="m63 42-15 20h11l-4 13 16-20H60Z" />
    </>
  ),
  cable: (
    <>
      <path className="e cord" d="M34 88V44a26 26 0 0 1 52 0v8c0 34-46 20-46 46" />
      <rect className="a" x="25" y="76" width="18" height="28" rx="6" />
      <rect className="c" x="29" y="103" width="10" height="11" rx="3" />
      <rect className="a" x="77" y="36" width="18" height="28" rx="6" />
      <rect className="c" x="81" y="26" width="10" height="11" rx="3" />
    </>
  ),
  car: (
    <>
      <rect className="c" x="52" y="98" width="16" height="16" rx="5" />
      <path className="b" d="M36 52h48l-7 50H43Z" />
      <rect className="a" x="26" y="12" width="68" height="46" rx="17" />
      <rect className="c" x="38" y="28" width="18" height="9" rx="4.5" />
      <rect className="d" x="64" y="28" width="18" height="9" rx="4.5" />
    </>
  ),
  bank: (
    <>
      <rect className="b" x="28" y="11" width="64" height="104" rx="18" />
      <rect className="c" x="28" y="6" width="64" height="104" rx="18" />
      <rect className="g" x="38" y="50" width="44" height="50" rx="10" />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} className={i < 3 ? "d" : "b"} cx={42 + i * 12} cy="25" r="3.5" />
      ))}
    </>
  ),
  buds: (
    <>
      <rect className="b" x="18" y="57" width="84" height="56" rx="26" />
      <rect className="a" x="18" y="52" width="84" height="56" rx="26" />
      <path className="e" d="M18 74h84" />
      <circle className="d" cx="60" cy="88" r="4" />
      <path className="c" d="M30 14a13 13 0 0 1 17 13v24H35V38a13 13 0 0 1-5-24ZM90 14a13 13 0 0 0-17 13v24h12V38a13 13 0 0 0 5-24Z" />
    </>
  ),
  mount: (
    <>
      <path className="e thick" d="M60 84v26M42 110h36" />
      <rect className="c" x="16" y="30" width="14" height="44" rx="6" />
      <rect className="c" x="90" y="30" width="14" height="44" rx="6" />
      <rect className="b" x="24" y="21" width="72" height="66" rx="22" />
      <rect className="a" x="24" y="16" width="72" height="66" rx="22" />
      <circle className="d" cx="60" cy="49" r="17" />
    </>
  ),
  card: (
    <>
      <path className="b" d="M30 27a14 14 0 0 1 14-14h26l22 24v62a14 14 0 0 1-14 14H44a14 14 0 0 1-14-14Z" />
      <path className="c" d="M30 22A14 14 0 0 1 44 8h26l22 24v62a14 14 0 0 1-14 14H44a14 14 0 0 1-14-14Z" />
      <path className="e" d="M44 20v14M54 20v14M64 20v14" />
      <rect className="d" x="40" y="56" width="42" height="38" rx="9" />
    </>
  ),
  speaker: (
    <>
      <rect className="b" x="10" y="33" width="100" height="66" rx="30" />
      <rect className="c" x="10" y="27" width="100" height="66" rx="30" />
      <circle className="g" cx="40" cy="60" r="19" />
      <circle className="g" cx="80" cy="60" r="19" />
      <circle className="c" cx="40" cy="60" r="7" />
      <circle className="c" cx="80" cy="60" r="7" />
    </>
  ),
};

export const Art = ({ kind }: { kind: Kind }) => (
  <svg viewBox="0 0 120 120" className="art" aria-hidden>
    {art[kind]}
  </svg>
);
