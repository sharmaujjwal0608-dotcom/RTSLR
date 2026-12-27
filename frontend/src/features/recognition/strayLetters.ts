/**
 * Letters the unified model added while the hands were on their way through a word sign.
 *
 * A moving word can pass through the shape of a letter. The model only knows that it was a word once the hands come
 * down, so the letters written since the word began are taken back. The Studio and the call share this rule.
 */
import type { CommitEvent } from "@/types/recognition";

const REMEMBERED = 8;

export class StrayLetters {
  private times: number[] = [];

  /**
   * Call for every commit, before it is written. Returns how many of the letters written last must be removed first:
   * always 0 for a letter. `wordStart` is when the word sign began (`unifiedLive.current?.wordSegmentStart`).
   */
  before(event: CommitEvent, wordStart: number | null | undefined): number {
    if (event.classId.startsWith("fs-")) {
      this.times = [...this.times, event.timestamp].slice(-REMEMBERED);
      return 0;
    }
    if (!event.classId.startsWith("uw-")) return 0;
    const stray = wordStart == null ? 0 : this.times.filter((t) => t >= wordStart).length;
    this.times = [];
    return stray;
  }

  reset(): void {
    this.times = [];
  }
}
