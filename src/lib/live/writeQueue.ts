interface Job {
  run: () => Promise<void>
  resolve: (saved: boolean) => void
}

export interface SkipRules {
  /** Errors that make retrying pointless (the server says the save is out of date). */
  isSkippable: (error: unknown) => boolean
  onSkip: (error: unknown) => void
}

const NEVER_SKIP: SkipRules = { isSkippable: () => false, onSkip: () => undefined }

/**
 * A failed prerequisite pauses its dependants. Retrying reuses the same idempotent request.
 * A skippable failure drops only that save and carries on: anything that depended on it is
 * out of date too, so the server refuses it in turn.
 */
export class WriteQueue {
  private jobs: Job[] = []
  private running = false
  private paused = false
  private generation = 0

  private onError: (error: unknown) => void
  private skip: SkipRules
  constructor(onError: (error: unknown) => void, skip: SkipRules = NEVER_SKIP) {
    this.onError = onError
    this.skip = skip
  }

  enqueue(run: () => Promise<void>): Promise<boolean> {
    return new Promise((resolve) => {
      this.jobs.push({ run, resolve })
      void this.drain()
    })
  }

  retry(): void {
    this.paused = false
    void this.drain()
  }

  discard(): void {
    this.generation += 1
    this.jobs.splice(0).forEach((job) => job.resolve(false))
    this.paused = false
  }

  private async drain(): Promise<void> {
    if (this.running || this.paused) return
    this.running = true
    const generation = this.generation
    try {
      while (this.jobs.length && !this.paused && generation === this.generation) {
        const job = this.jobs[0]
        try {
          await job.run()
          if (generation !== this.generation) break
          this.jobs.shift()
          job.resolve(true)
        } catch (error) {
          if (generation !== this.generation) break
          if (this.skip.isSkippable(error)) {
            this.jobs.shift()
            job.resolve(false)
            this.skip.onSkip(error)
            continue
          }
          this.paused = true
          this.onError(error)
        }
      }
    } finally {
      this.running = false
      if (generation !== this.generation) void this.drain()
    }
  }
}
