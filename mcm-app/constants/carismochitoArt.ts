// El dibujo de cada Carismochito de la colección, por `id` de variante
// (`utils/carismochitoCollection.ts`). Va aparte para que el catálogo siga
// siendo puro. Un test falla si una variante se queda sin dibujo.
//
// Los originales (PNG grandes) están en los archivos del proyecto; aquí van
// recortados a 600 px de alto en WebP para no engordar la app.

export const CARISMOCHITO_ART: Record<string, number> = {
  clasico: require('@/assets/carismochitos/clasico.webp'),
  rojo: require('@/assets/carismochitos/rojo.webp'),
  verde: require('@/assets/carismochitos/verde.webp'),
  amarillo: require('@/assets/carismochitos/amarillo.webp'),
  campista: require('@/assets/carismochitos/campista.webp'),
  playero: require('@/assets/carismochitos/playero.webp'),
  musico: require('@/assets/carismochitos/musico.webp'),
  navideno: require('@/assets/carismochitos/navideno.webp'),
  esquiador: require('@/assets/carismochitos/esquiador.webp'),
  rey_mago: require('@/assets/carismochitos/rey_mago.webp'),
  petardero: require('@/assets/carismochitos/petardero.webp'),
  peregrino: require('@/assets/carismochitos/peregrino.webp'),
  pascuero: require('@/assets/carismochitos/pascuero.webp'),
  baturro: require('@/assets/carismochitos/baturro.webp'),
  danzante: require('@/assets/carismochitos/danzante.webp'),
  chulapo: require('@/assets/carismochitos/chulapo.webp'),
  huertano: require('@/assets/carismochitos/huertano.webp'),
  magdalenero: require('@/assets/carismochitos/magdalenero.webp'),
  superheroe: require('@/assets/carismochitos/superheroe.webp'),
};
