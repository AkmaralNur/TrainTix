/**
 * true, если участки [aFrom, aTo) и [bFrom, bTo) пересекаются (раздел 11.3).
 * Стык не считается пересечением: Prague→Brno и Brno→Vienna на одно место — можно.
 */
export function segmentsOverlap(aFrom: number, aTo: number, bFrom: number, bTo: number): boolean {
  return aFrom < bTo && bFrom < aTo
}
