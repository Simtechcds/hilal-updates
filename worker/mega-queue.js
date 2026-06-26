/**
 * mega-queue.js
 * 
 * Provides a sequential queue with a mandatory delay between task executions.
 * This ensures we don't hit MEGA's rate limits when processing bulk uploads or repairs.
 */

const QUEUE_DELAY_MS = 10000; // 10 seconds

class MegaQueue {
  constructor(delayMs = QUEUE_DELAY_MS) {
    this.delayMs = delayMs;
    this.queue = [];
    this.isProcessing = false;
  }

  /**
   * Adds a task to the queue and returns a promise that resolves
   * when the task completes.
   * 
   * @param {Function} taskFn An async function to execute
   */
  add(taskFn) {
    return new Promise((resolve, reject) => {
      this.queue.push({
        taskFn,
        resolve,
        reject
      });
      
      this._processNext();
    });
  }

  async _processNext() {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    this.isProcessing = true;
    const { taskFn, resolve, reject } = this.queue.shift();

    try {
      const result = await taskFn();
      resolve(result);
    } catch (err) {
      reject(err);
    } finally {
      // Wait for the mandatory delay before processing the next item
      if (this.queue.length > 0) {
        console.log(`[MegaQueue] Waiting ${this.delayMs / 1000} seconds before next task...`);
        await new Promise(r => setTimeout(r, this.delayMs));
      }
      this.isProcessing = false;
      this._processNext();
    }
  }
}

// Export a singleton queue instance
export const megaQueue = new MegaQueue();
