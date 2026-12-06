import { allRoots, childrenOf, interestPath, type Interest } from '../lib/interests'

function branch(interests: readonly Interest[]): Interest[] {
  return interests.flatMap((interest) => [interest, ...branch(childrenOf(interest.id))])
}

export function InterestParentPicker({ value, onChange, disabled }: { value: string; onChange: (id: string) => void; disabled?: boolean }) {
  return (
    <label className="block text-sm font-medium">
      Parent interest <span className="text-ink-muted">(optional)</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}
        className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-canvas px-2 focus:border-lavender-ink focus:outline-none">
        <option value="">Independent interest</option>
        {branch(allRoots()).map(({ id }) => <option key={id} value={id}>{interestPath(id)}</option>)}
      </select>
    </label>
  )
}
