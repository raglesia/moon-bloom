import { motion } from "motion/react";
const palettes = [
  ["#fff1b6", "#fbcd60", "#e77e43", "#9c4325", "#fff6ca"],
  ["#98c6dc", "#4489b2", "#255779", "#ffd673", "#fffad3"],
  ["#ffe4c9", "#eab592", "#bd765c", "#813e4e", "#fff4da"],
  ["#273c65", "#53699e", "#334879", "#f4b96b", "#ffecac"],
  ["#ffdee6", "#e999a9", "#be526e", "#9b3756", "#fff3d8"],
  ["#ceece6", "#58a79f", "#257776", "#d75b58", "#ffedbc"],
];
const points = Array.from({ length: 16 }, (_, i) => i);
export function Art({
  theme,
  box = false,
  animate = false,
}: {
  theme: number;
  box?: boolean;
  animate?: boolean;
}) {
  const [sky, land, shade, ribbon, light] = palettes[theme];
  return (
    <svg
      viewBox="0 0 360 176"
      className="art"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="360" height="176" fill={sky} />
      {points.map((i) => (
        <path
          key={i}
          transform={
            "translate(" +
            (12 + ((i * 79) % 337)) +
            " " +
            (10 + ((i * 43) % 103)) +
            ") scale(" +
            (i % 3 ? 0.6 : 1) +
            ")"
          }
          d="M0 -7Q1 0 6 0Q0 1 0 7Q-1 0 -6 0Q0 -1 0 -7"
          fill={light}
        />
      ))}
      {theme === 1 || theme === 3 ? (
        <path fill={light} d="M236 18a34 34 0 1 0 40 47 38 38 0 0 1-40-47" />
      ) : (
        <circle cx="254" cy="65" r="39" fill={light} />
      )}
      <path fill={land} d="M0 96Q64 67 152 105T360 85V176H0Z" />
      <path fill={shade} d="M0 108Q90 152 192 112T360 131V176H0Z" />
      <path
        fill={land}
        opacity=".8"
        d="M0 156Q100 115 189 145T360 144V176H0Z"
      />
      {theme === 1 && (
        <g fill={light}>
          <path d="M94 98h44l-5 6H99zm22-43v39H94zm4 10v29h17z" />
          {points.map((i) => (
            <rect
              key={i}
              x={210 + ((i * 23) % 70)}
              y={98 + ((i * 11) % 57)}
              width={7 + i}
              height="2"
              rx="1"
            />
          ))}
        </g>
      )}
      {theme === 0 &&
        [64, 132, 202, 276, 328].map((x, i) => (
          <g
            key={x}
            transform={
              "translate(" +
              x +
              " " +
              (i % 2 ? 128 : 101) +
              ") scale(" +
              (i % 2 ? 0.67 : 1) +
              ")"
            }
          >
            <path stroke="#4a7964" strokeWidth="5" d="M0 0v110" />
            <path
              fill="#567d58"
              d="M0 61Q-37 62-33 32Q-2 35 0 61M0 78Q0 40 38 44Q36 70 0 78"
            />
            {points.map((j) => (
              <ellipse
                key={j}
                cy="-24"
                rx="8"
                ry="19"
                transform={"rotate(" + j * 22.5 + ")"}
                fill={j % 2 ? "#ffbe17" : "#ffdf50"}
              />
            ))}
            <circle r="19" fill="#85422a" />
            <circle r="13" fill="#693427" />
          </g>
        ))}
      {theme === 2 && (
        <g transform={box ? "translate(-18 39) scale(.67)" : ""}>
          <ellipse fill="#624668" cx="194" cy="117" rx="78" ry="43" />
          <path
            fill="#393752"
            d="M93 68L125 89H154L186 68L182 130Q144 176 96 130Z"
          />
          <path
            fill="none"
            stroke={light}
            strokeLinecap="round"
            strokeWidth="3"
            d="M109 115q8 9 16 0m27 0q8 9 16 0m-34 10l5 3 5-3"
          />
          <path
            stroke="#393752"
            strokeWidth="18"
            strokeLinecap="round"
            d="M257 124Q275 156 166 151"
            fill="none"
          />
        </g>
      )}
      {theme === 4 &&
        points
          .slice(0, 9)
          .map((i) => (
            <path
              key={i}
              transform={
                "translate(" +
                (42 + i * 35) +
                " " +
                (46 + ((i * 47) % 96)) +
                ") rotate(" +
                (i % 2 ? 15 : -18) +
                ")"
              }
              fill={i % 2 ? light : ribbon}
              d="M0 14C-38-8-11-27 0-12C11-27 38-8 0 14"
            />
          ))}
      {theme === 3 && (
        <g stroke={light} fill={light}>
          <path fill="none" d="M74 89L122 41 151 74 197 58 183 107 110 127Z" />
          {[
            [74, 89],
            [122, 41],
            [151, 74],
            [197, 58],
            [183, 107],
            [110, 127],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="4" />
          ))}
        </g>
      )}
      {(box || theme === 5) && (
        <>
          <ellipse
            fill="#172139"
            opacity=".21"
            cx="180"
            cy="153"
            rx="79"
            ry="9"
          />
          <rect x="121" y="85" width="118" height="67" rx="6" fill={light} />
          <rect
            x="121"
            y="86"
            width="118"
            height="11"
            fill={land}
            opacity=".65"
          />
          <motion.rect
            x="169"
            y="87"
            width="22"
            height="65"
            fill={ribbon}
            animate={
              animate ? { scaleY: 0, opacity: 0 } : { scaleY: 1, opacity: 1 }
            }
          />
          <motion.g
            animate={
              animate
                ? { y: -87, rotate: -18, opacity: 0 }
                : { y: 0, rotate: 0, opacity: 1 }
            }
            transition={{ duration: 0.85, delay: 0.2 }}
          >
            <path
              d="M180 65C108 57 159 1 180 65C201 1 252 57 180 65"
              stroke={ribbon}
              strokeWidth="9"
              fill="none"
            />
            <rect x="112" y="62" width="136" height="28" rx="5" fill={light} />
            <path stroke={ribbon} strokeWidth="22" d="M180 62V90" />
            <circle cx="180" cy="62" r="9" fill={shade} />
          </motion.g>
          {animate &&
            points.map((i) => (
              <motion.path
                key={i}
                initial={{ x: 180, y: 82, opacity: 0 }}
                animate={{
                  x: 35 + i * 19,
                  y: 12 + ((i * 31) % 105),
                  opacity: [0, 1, 0],
                  rotate: i * 54,
                }}
                transition={{ duration: 1, delay: 0.25 + i * 0.015 }}
                fill={i % 2 ? "#fff9c9" : "#fcb928"}
                d="M0 -10Q3 -1 9 0Q2 2 0 10Q-2 1 -9 0Q-3 -1 0 -10"
              />
            ))}
        </>
      )}
    </svg>
  );
}
