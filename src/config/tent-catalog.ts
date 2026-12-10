const models = [
  { slug: "pagoda-5x5", title: "Пагода 5 × 5 м", length: 5, width: 5, area: 25, wall: "2,5", peak: "5,3", reception: 16, banquet: 12, image: "pagoda-square" },
  { slug: "pagoda-8x10", title: "Пагода 8 × 10 м, шестигранная", length: 8, width: 10, area: 65, wall: "2,5", peak: "6,4", reception: 42, banquet: 32, image: "pagoda-hex" },
  { slug: "tent-10x10", title: "Тентовый шатёр 10 × 10 м", length: 10, width: 10, area: 100, wall: "3", peak: "4,6", reception: 66, banquet: 50, image: "frame-marquee" },
  { slug: "tent-10x15", title: "Тентовый шатёр 10 × 15 м", length: 10, width: 15, area: 150, wall: "3", peak: "4,6", reception: 100, banquet: 75, image: "frame-marquee" },
  { slug: "tent-15x15", title: "Тентовый шатёр 15 × 15 м", length: 15, width: 15, area: 225, wall: "3", peak: "4,6", reception: 150, banquet: 112, image: "frame-marquee" },
  { slug: "tent-15x20", title: "Тентовый шатёр 15 × 20 м", length: 15, width: 20, area: 300, wall: "3", peak: "5,5", reception: 200, banquet: 150, image: "frame-marquee" },
];

export const initialTents = models.map(({ image, wall, peak, reception, banquet, ...tent }, order) => ({
  ...tent,
  order,
  capacity: reception,
  specifications: [
    { name: "Высота стены", value: wall + " м" },
    { name: "Высота в коньке", value: peak + " м" },
    { name: "Фуршет", value: reception + " чел." },
    { name: "Банкет", value: banquet + " чел." },
  ],
}));

export function tentIllustration(slug: string) {
  const model = models.find(item => item.slug === slug);
  return model ? { src: "/images/tent-catalog/" + model.image + ".webp", alt: "" } : undefined;
}
