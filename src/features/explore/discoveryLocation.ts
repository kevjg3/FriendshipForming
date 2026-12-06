/**
 * Rounded public area centers derived from Robert Cheetham’s Philadelphia Neighborhoods dataset.
 * https://opendataphilly.org/datasets/philadelphia-neighborhoods/ · CC BY 4.0
 * https://creativecommons.org/licenses/by/4.0/
 * Passyunk uses the midpoint of Passyunk Square and East Passyunk.
 */
const CENTERS = new Map<string, readonly [latitude: number, longitude: number]>([
  ['Chinatown', [39.956, -75.156]],
  ['Fairmount', [39.971, -75.178]],
  ['Fishtown', [39.973, -75.125]],
  ['Graduate Hospital', [39.942, -75.178]],
  ['Northern Liberties', [39.963, -75.139]],
  ['Old City', [39.952, -75.148]],
  ['Passyunk', [39.930, -75.163]],
  ['Queen Village', [39.938, -75.149]],
  ['Rittenhouse', [39.949, -75.173]],
  ['University City', [39.952, -75.193]],
])

/** Approximate straight-line miles between the app's published neighborhood choices. */
export function neighborhoodDistance(from: string, to: string): number | undefined {
  const start = CENTERS.get(from.trim())
  const end = CENTERS.get(to.trim())
  if (!start || !end) return undefined

  const radians = Math.PI / 180
  const latDelta = (end[0] - start[0]) * radians
  const lonDelta = (end[1] - start[1]) * radians
  const arc = Math.sin(latDelta / 2) ** 2 + Math.cos(start[0] * radians) * Math.cos(end[0] * radians) * Math.sin(lonDelta / 2) ** 2
  return 2 * 3959 * Math.asin(Math.sqrt(arc))
}
