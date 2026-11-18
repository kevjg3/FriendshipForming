interface Job {
  run: () => Promise<void>
  resolve: (saved: boolean) => void
}

/** A failed prerequisite pauses its dependants. Retrying reuses the same idempotent request. */
export class WriteQueue {
  private jobs: Job[] = []
  private running = false
  private paused = false
  private generation = 0

  private onError: (error: unknown) => void
  constructor(onError: (error: unknown) => void) { this.onError = onError }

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
