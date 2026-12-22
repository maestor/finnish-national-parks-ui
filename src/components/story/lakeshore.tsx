import { useId } from "react";

export const Lakeshore = ({ evening = false }: { evening?: boolean }) => {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-44 w-full sm:h-60"
      viewBox="0 0 1200 240"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id={`${id}sky`} x2="0" y2="1">
          <stop stopColor={evening ? "#c788ac" : "#ffd784"} stopOpacity="0" />
          <stop offset="1" stopColor={evening ? "#fc9774" : "#ffe5aa"} />
        </linearGradient>
        <linearGradient id={`${id}lake`} x2="0" y2="1">
          <stop stopColor={evening ? "#bb839c" : "#8bcfc5"} />
          <stop offset="1" stopColor={evening ? "#314765" : "#207477"} />
        </linearGradient>
        <path
          id={`${id}pine`}
          d="M-2 0v-17l-22 4 11-13-7 1 11-16-9 3 12-19-7 2 9-17-5 2 9-30 9 30-5-2 9 18-7-3 12 20-8-3 11 16-8-2 12 13-23-4V0Z"
        />
        <g id={`${id}grove`}>
          <use href={`#${id}pine`} transform="translate(0 3) scale(.52)" />
          <use href={`#${id}pine`} transform="translate(19 1) scale(.83)" />
          <use href={`#${id}pine`} transform="translate(38 2) scale(.65)" />
          <use href={`#${id}pine`} transform="translate(63 0)" />
          <use href={`#${id}pine`} transform="translate(85 4) scale(.47)" />
        </g>
      </defs>
      <path fill={`url(#${id}sky)`} d="M0 0h1200v155H0z" />
      <circle cx="640" cy={evening ? 124 : 95} r="51" fill="#ffefae" opacity=".28" />
      <circle cx="640" cy={evening ? 124 : 95} r="39" fill="#fff3bf" />
      <path
        fill={evening ? "#916783" : "#84b5a7"}
        d="M0 80Q180 42 310 96T630 123Q730 77 817 96T1000 63L1200 40V160H0Z"
      />
      <path
        fill={evening ? "#575375" : "#478e89"}
        d="M0 82Q120 44 270 107T550 125Q639 153 739 121T923 92L1200 59V155H0Z"
      />
      <path fill={`url(#${id}lake)`} d="M0 149h1200v91H0z" />
      <path
        stroke="#fff1bc"
        strokeLinecap="round"
        strokeWidth="3"
        opacity=".8"
        d="M600 153h84m-65 6h44m-58 7h30m8 0h37m-55 8h34m-49 10h26m11 0h21m-39 13h27m-36 14h12"
      />
      <path
        stroke="#e2ffff"
        strokeWidth="2"
        opacity=".38"
        d="M390 172h129m-52 9h70m-241 20h139m255-25h110m-381 42h98m225-16h167m-335 24h22"
      />
      <g fill={evening ? "#313d60" : "#236763"}>
        <path d="M0 108Q194 78 328 139L489 155H0ZM1200 72Q927 84 836 140L722 151H1200Z" />
        <use href={`#${id}grove`} transform="translate(314 142) scale(.36)" />
        <use href={`#${id}grove`} transform="translate(352 146) scale(.25)" />
        <use href={`#${id}grove`} transform="translate(801 146) scale(.39)" />
        <use href={`#${id}grove`} transform="translate(844 137) scale(.62)" />
      </g>
      <g className="origin-bottom max-[510px]:scale-x-[0.58]">
        <g fill={evening ? "#16293f" : "#103f43"}>
          <path d="M0 130Q180 134 253 186L401 217L490 240H0ZM1200 112L1042 161L936 186L814 199L743 220L692 240H1200Z" />
          <use href={`#${id}grove`} transform="translate(4 163) scale(1.61)" />
          <use href={`#${id}grove`} transform="translate(148 176) scale(1.23)" />
          <use href={`#${id}grove`} transform="translate(258 197) scale(.86)" />
          <use href={`#${id}grove`} transform="translate(329 212) scale(.59)" />
          <use href={`#${id}grove`} transform="translate(910 196) scale(1.1)" />
          <use href={`#${id}grove`} transform="translate(1010 162) scale(1.54)" />
          <use href={`#${id}grove`} transform="translate(1140 147) scale(1.28)" />
        </g>
        {evening ? (
          <g transform="translate(751 220) scale(.93)">
            <path fill="#f09945" d="M0 0L42-68L121-62L158-8L88 2Z" />
            <path fill="#ffd47b" d="M0 0L42-68L88 2Z" />
            <path fill="#743948" d="M19 0L42-48L64 1Z" />
            <path fill="#ffb951" d="M42-48L64 1L44 0Z" />
          </g>
        ) : (
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            d="M462 55q12-2 20 8 4-11 17-14m-66 28q8-1 13 5 3-7 10-9m61-34q6 0 11 5 2-6 10-8"
          />
        )}
      </g>
    </svg>
  );
};
