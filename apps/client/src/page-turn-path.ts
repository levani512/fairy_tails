type Point = readonly [number, number];

// Quadratic joins round the actual cut edge; border-radius alone cannot
// round corners introduced by a polygon clip.
export function roundedPaperPath(
  points: readonly Point[],
  radius = 0.055,
): string {
  const joins = points.map((point, index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const before = Math.hypot(previous[0] - point[0], previous[1] - point[1]);
    const after = Math.hypot(next[0] - point[0], next[1] - point[1]);
    const inset = Math.min(radius, before / 2, after / 2);
    const toward = (other: Point, distance: number): Point =>
      distance
        ? [
            point[0] + ((other[0] - point[0]) * inset) / distance,
            point[1] + ((other[1] - point[1]) * inset) / distance,
          ]
        : point;
    return {
      point,
      entry: toward(previous, before),
      exit: toward(next, after),
    };
  });
  return (
    `M ${joins[0].entry.join(' ')} ` +
    joins
      .map(
        ({ point, entry, exit }) =>
          `L ${entry.join(' ')} Q ${point.join(' ')} ${exit.join(' ')}`,
      )
      .join(' ') +
    ' Z'
  );
}

export function paperTurnPaths(backwards: boolean) {
  const sheet: Point[][] = [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0.5, 1],
      [0, 1],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 0.72],
      [0.72, 1],
      [0, 1],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 0],
      [0, 1],
      [0, 1],
    ],
    [
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ],
  ];
  const curl: Point[][] = [
    [
      [1, 1],
      [1, 1],
      [1, 1],
    ],
    [
      [1, 0.72],
      [0.72, 0.72],
      [0.72, 1],
    ],
    [
      [1, 0],
      [0, 0],
      [0, 1],
    ],
    [
      [0, 0],
      [0, 0],
      [0, 0],
    ],
  ];
  const paths = (frames: Point[][]) =>
    frames.map((points) =>
      roundedPaperPath(
        backwards ? points.map(([x, y]): Point => [1 - x, y]) : points,
      ),
    );
  return { sheet: paths(sheet), curl: paths(curl) };
}
