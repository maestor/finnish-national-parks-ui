import { Compass, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { Select } from "@/components/ui/select";
import { getMonthSeason } from "@/lib/seasons";
import type { YearReviewVisitMap } from "@/lib/year-review";
import styles from "./visit-map.module.css";
import { finland, getInset, islands, locate } from "./visit-map-geometry";

const months = Array.from({ length: 12 }, (_, i) => {
  const date = new Date(2024, i, 1);
  return {
    name: date.toLocaleString("fi-FI", { month: "long" }),
    short: date.toLocaleString("fi-FI", { month: "short" }).slice(0, 3),
    colour: `var(--${getMonthSeason(i + 1)})`,
  };
});

const arrangeVisits = ({ destinations, events }: YearReviewVisitMap) => {
  const locations = destinations.map(locate);
  const visits = destinations.map(() => [] as string[]);
  const timeline = events.map(({ destination, month, day }, index) => {
    const date = `${day}.${month}.`;
    visits[destination].push(date);
    return { destination, month, date, index, key: `${destination}-${visits[destination].length}` };
  });
  const calendar = months.map((): typeof timeline => []);
  for (const item of timeline) calendar[item.month - 1].push(item);
  const places = destinations.map(({ name }, index) => ({
    name,
    destination: index,
    point: locations[index],
    dates: visits[index],
  }));
  const north = places.reduce((best, p) =>
    (p.point?.y ?? Infinity) < (best.point?.y ?? Infinity) ? p : best,
  );
  const missing = places.reduce((total, p) => total + (p.point ? 0 : p.dates.length), 0);
  const inset = getInset(locations);
  return {
    calendar,
    timeline,
    places,
    missing,
    inset,
    highlight: north,
  };
};

type Scene = ReturnType<typeof arrangeVisits>;
const delay = (monthIndex: number, index: number, count: number) =>
  `${180 + 240 * (monthIndex + index / count)}ms`;

const Lights = ({ scene, zoom = false }: { scene: Scene; zoom?: boolean }) => {
  const seen = new Set<number>();
  return scene.calendar.map((destinations, m) => {
    const pulsed = new Set<number>();
    return destinations.map(({ destination, key }, i) => {
      const place = scene.places[destination];
      const point = zoom ? scene.inset?.points[destination] : place.point;
      if (!point || pulsed.has(destination)) return null;
      pulsed.add(destination);
      const first = !seen.has(destination);
      seen.add(destination);
      const animationDelay =
        scene.places.length === 1 && place.dates.length === 1
          ? "0ms"
          : delay(m, i, destinations.length);
      const colour = months[m].colour;
      const radius = 4 + Math.min(4, Math.log2(place.dates.length));
      return (
        <g key={key} transform={`translate(${point.x} ${point.y})`} color={colour}>
          {first && (
            <g className={styles.spark} style={{ animationDelay }}>
              <circle r={radius * 3.6} fill="currentColor" opacity=".08" />
              <circle r={radius * 2} fill="currentColor" opacity=".22" />
              <circle
                r={radius}
                fill="currentColor"
                stroke="var(--marker-edge)"
                strokeWidth="1.25"
              />
              <circle r="1.5" fill="white" />
            </g>
          )}
          <circle
            className={styles.ripple}
            style={{ animationDelay }}
            r="6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </g>
      );
    });
  });
};

type MapSelection = {
  scene: Scene;
  active: Scene["places"][number];
  selectDestination: (destination: number) => void;
};

const Markers = ({
  scene,
  active,
  selectDestination,
  zoom = false,
}: MapSelection & { zoom?: boolean }) => {
  const points = zoom ? scene.inset?.points : null;
  const selected = points ? points[active.destination] : active.point;
  return (
    <>
      {selected != null && (
        <g
          className={styles.finish}
          pointerEvents="none"
          transform={`translate(${selected.x} ${selected.y})`}
        >
          <circle r="13" stroke="var(--marker-edge)" strokeWidth="5" fill="none" />
          <circle r="13" stroke="currentColor" strokeWidth="3" fill="none" />
        </g>
      )}
      {scene.places.map(({ destination, point, name }) => {
        const location = points ? points[destination] : point;
        if (!location) return null;
        return (
          <circle
            key={destination}
            cx={location.x}
            cy={location.y}
            r="9"
            fill="transparent"
            className={styles.hit}
            onPointerUp={(event) => {
              if (event.button === 0) selectDestination(destination);
            }}
          >
            <title>{name}</title>
          </circle>
        );
      })}
    </>
  );
};

const FinlandMap = (props: MapSelection) => {
  const { scene } = props;
  const id = useId();
  const { inset } = scene;
  return (
    <svg data-testid="visit-map" className={styles.map} viewBox="0 0 410 565" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}land`} x2="0.35" y2="1">
          <stop stopColor="var(--land-north)" />
          <stop offset="1" stopColor="var(--land-south)" />
        </linearGradient>
        <clipPath id={`${id}lens`}>
          <circle cx="89" cy="225" r="79" />
        </clipPath>
        <g
          id={`${id}outline`}
          fill={`url(#${id}land)`}
          stroke="var(--coast)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        >
          <polygon vectorEffect="non-scaling-stroke" points={finland} />
          {islands.map((island) => (
            <polygon key={island} points={island} />
          ))}
        </g>
      </defs>
      <use href={`#${id}outline`} />
      <Lights scene={scene} />
      <Markers {...props} />
      {inset !== null && (
        <>
          <path
            d={`M89 304 V${inset.center.y} H${inset.center.x}`}
            fill="none"
            stroke="var(--coast)"
            strokeDasharray="3 5"
          />
          <circle
            cx={inset.center.x}
            cy={inset.center.y}
            r="16"
            stroke="var(--coast)"
            fill="none"
          />
          <g clipPath={`url(#${id}lens)`}>
            <circle cx="89" cy="225" r="79" fill="var(--sea)" />
            <use
              href={`#${id}outline`}
              transform={`translate(89 225) scale(4.5) translate(${-inset.center.x} ${-inset.center.y})`}
            />
            <Lights scene={scene} zoom />
            <Markers {...props} zoom />
          </g>
          <circle cx="89" cy="225" r="79" fill="none" stroke="var(--coast)" strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
};

export const VisitMap = ({ map, year }: { map: YearReviewVisitMap; year: number }) => {
  const t = useTranslations("yearReview");
  const scene = arrangeVisits(map);
  const { calendar, timeline, places, highlight, missing } = scene;
  const group = useId();
  const list = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const current = selected === null ? undefined : timeline[selected];
  const active = current ? places[current.destination] : highlight;
  const selectDestination = (destination: number) => {
    const index = timeline.findIndex((item) => item.destination === destination);
    setSelected(index);
    const container = list.current;
    const row = container?.children[index];
    if (container && row instanceof HTMLElement) {
      container.scrollTop = row.offsetTop - (container.clientHeight - row.offsetHeight) / 2;
    }
  };
  const hasMap = missing < map.events.length;
  const countText = (count: number) => `${count} ${t("story.visitCountLabel", { count })}`;
  return (
    <div className={styles.scene} data-reveal={!current} data-single={map.events.length === 1}>
      <div className={styles.main}>
        <div className={styles.copy}>
          <div className="flex items-center gap-2 text-sm font-bold tracking-widest text-primary dark:text-teal-200">
            <Compass aria-hidden size={19} />
            {year}
          </div>
          <h3 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">
            {t(hasMap ? "story.mapTitle" : "story.mapTimelineTitle")}
          </h3>
          {hasMap && (
            <output className={styles.finish}>
              <span className="mt-5 flex items-center gap-1.5 text-sm text-primary dark:text-teal-200">
                <MapPin aria-hidden size={16} />
                {current ? current.date : t("story.mapNorth")}
              </span>
              <span className="mt-1 block text-lg font-bold">
                {active.name}
                {active.dates.length > 1 && ` · ${countText(active.dates.length)}`}
                {active.point === null && ` · ${t("story.mapNoPoint")}`}
              </span>
            </output>
          )}
          {hasMap && timeline.length > 1 && (
            <>
              <Select
                wrapperClassName={styles.picker}
                className="h-11 text-ellipsis text-base text-foreground"
                aria-label={t("story.mapPicker")}
                value={selected ?? ""}
                onChange={(event) => setSelected(Number(event.target.value))}
              >
                <option value="" disabled>
                  {t("story.mapPicker")}
                </option>
                {timeline.map(({ destination, date, key, index }) => (
                  <option key={key} value={index}>
                    {date} · {places[destination].name}
                  </option>
                ))}
              </Select>
              <fieldset className={styles.visits}>
                <legend>{t("story.mapChoose")}</legend>
                <div ref={list} className={styles.list}>
                  {timeline.map(({ destination, month, date, key, index }) => (
                    <label key={key} className={styles.row}>
                      <input
                        style={{ color: months[month - 1].colour }}
                        type="radio"
                        name={group}
                        checked={selected === index}
                        onChange={() => setSelected(index)}
                      />
                      <span>{places[destination].name}</span>
                      <span className={styles.date} style={{ color: months[month - 1].colour }}>
                        {date}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          {missing > 0 && (
            <p className="mt-3 text-sm">{t("story.mapMissing", { count: missing })}</p>
          )}
        </div>
        {hasMap && (
          <FinlandMap scene={scene} active={active} selectDestination={selectDestination} />
        )}
      </div>
      <ul aria-label={t("story.mapTimelineTitle")} className={styles.strip}>
        {calendar.map((entries, m) => (
          <li
            key={months[m].name}
            className={styles.month}
            data-active={current?.month === m + 1}
            style={{ color: months[m].colour }}
          >
            <span className="sr-only">{months[m].name} </span>
            <strong className={styles.spark} style={{ animationDelay: delay(m, 0, 1) }}>
              {entries.length}
            </strong>
            <span className={styles.shortMonth} aria-hidden="true">
              {months[m].short}
            </span>
          </li>
        ))}
      </ul>
      {(!hasMap || timeline.length === 1) && (
        <ul className={hasMap ? "sr-only" : "mt-3 text-sm"}>
          {places.map(({ name, dates: visited, destination }) => (
            <li key={destination}>
              {name}, {countText(visited.length)}, {visited.join(", ")}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
