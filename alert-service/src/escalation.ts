/** Timers that escalate an alert if nobody opens it in time. */
export class EscalationTimers {
  private timers = new Map<number, NodeJS.Timeout>();

  constructor(private seconds: number) {}

  start(incidentId: number, onTimeout: () => void) {
    this.cancel(incidentId);
    this.timers.set(
      incidentId,
      setTimeout(() => {
        this.timers.delete(incidentId);
        onTimeout();
      }, this.seconds * 1000),
    );
  }

  cancel(incidentId: number) {
    const t = this.timers.get(incidentId);
    if (t) clearTimeout(t);
    this.timers.delete(incidentId);
  }
}
