// Max Binary Heap. Each item is [netAmount, personIndex].
export class BinaryHeap {
  constructor() {
    this.heap = [];
  }

  size() {
    return this.heap.length;
  }

  empty() {
    return this.size() === 0;
  }

  insert(value) {
    this.heap.push(value);
    this.bubbleUp();
  }

  bubbleUp() {
    let index = this.size() - 1;

    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (this.heap[parentIndex][0] >= this.heap[index][0]) break;

      [this.heap[parentIndex], this.heap[index]] =
        [this.heap[index], this.heap[parentIndex]];
      index = parentIndex;
    }
  }

  extractMax() {
    if (this.empty()) return null;

    const max = this.heap[0];
    const last = this.heap.pop();

    if (!this.empty()) {
      this.heap[0] = last;
      this.sinkDown(0);
    }
    return max;
  }

  sinkDown(index) {
    const length = this.size();

    while (true) {
      const left = 2 * index + 1;
      const right = 2 * index + 2;
      let largest = index;

      if (left < length && this.heap[left][0] > this.heap[largest][0]) {
        largest = left;
      }
      if (right < length && this.heap[right][0] > this.heap[largest][0]) {
        largest = right;
      }
      if (largest === index) break;

      [this.heap[index], this.heap[largest]] =
        [this.heap[largest], this.heap[index]];
      index = largest;
    }
  }
}
