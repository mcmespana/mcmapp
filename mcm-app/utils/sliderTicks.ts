/** Marcas de la regla del slider de encuestas: los extremos y las decenas que caben entre medias. */
export function sliderTicks(min: number, max: number): number[] {
  const span = max - min;
  const every = span > 60 ? 20 : span > 24 ? 10 : span > 10 ? 5 : 1;
  const ticks = [min];
  for (let t = Math.ceil((min + 1) / every) * every; t < max; t += every) {
    // Una decena pegada a un extremo se pisaría con su etiqueta.
    if (t - min >= every / 2 && max - t >= every / 2) ticks.push(t);
  }
  ticks.push(max);
  return ticks;
}
