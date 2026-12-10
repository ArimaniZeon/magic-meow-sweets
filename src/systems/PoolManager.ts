/**
 * 【底層防卡頓引擎】物件池管理器
 * 透過預先建立與重複利用怪物、子彈、經驗星星、特效粒子與傷害數字，
 * 避免手機瀏覽器在激烈戰鬥中頻繁 GC（垃圾回收）造成掉幀卡頓。
 */

export interface Poolable {
  active: boolean;
}

export class ObjectPool<T extends Poolable> {
  private readonly items: T[] = [];
  private readonly activeList: T[] = [];
  private readonly factory: () => T;
  private readonly onReset: (item: T) => void;
  private readonly onRelease: (item: T) => void;
  private readonly maxSize: number;

  constructor(options: {
    initialSize: number;
    maxSize: number;
    factory: () => T;
    onReset: (item: T) => void;
    onRelease: (item: T) => void;
  }) {
    this.factory = options.factory;
    this.onReset = options.onReset;
    this.onRelease = options.onRelease;
    this.maxSize = options.maxSize;

    for (let i = 0; i < options.initialSize; i++) {
      const item = this.factory();
      item.active = false;
      this.onRelease(item);
      this.items.push(item);
    }
  }

  /** 取得一個閒置物件；若已滿則自動擴容（不超過 maxSize）或回傳 null */
  acquire(): T | null {
    for (let i = 0; i < this.items.length; i++) {
      const candidate = this.items[i];
      if (!candidate.active) {
        candidate.active = true;
        this.onReset(candidate);
        this.activeList.push(candidate);
        return candidate;
      }
    }

    if (this.items.length < this.maxSize) {
      const created = this.factory();
      created.active = true;
      this.onReset(created);
      this.items.push(created);
      this.activeList.push(created);
      return created;
    }

    return null;
  }

  /** 回收指定物件回池中 */
  release(item: T): void {
    if (!item.active) return;
    item.active = false;
    this.onRelease(item);

    const idx = this.activeList.indexOf(item);
    if (idx !== -1) {
      // O(1) swap-and-pop，避免陣列搬移
      const last = this.activeList.length - 1;
      if (idx !== last) {
        this.activeList[idx] = this.activeList[last];
      }
      this.activeList.pop();
    }
  }

  /** 回收所有運作中物件（重開遊戲時呼叫） */
  releaseAll(): void {
    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const item = this.activeList[i];
      item.active = false;
      this.onRelease(item);
    }
    this.activeList.length = 0;
  }

  /** 安全反向遍歷所有啟用中的物件（允許在回呼中呼叫 release） */
  forEachActive(fn: (item: T) => void): void {
    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const item = this.activeList[i];
      if (item && item.active) {
        fn(item);
      }
    }
  }

  /** 取得目前啟用中的唯讀陣列（適合需要雙層迴圈碰撞檢測時使用） */
  getActiveItems(): readonly T[] {
    return this.activeList;
  }

  get activeCount(): number {
    return this.activeList.length;
  }

  get capacity(): number {
    return this.items.length;
  }
}

export class PoolManager {
  private readonly pools = new Map<string, ObjectPool<Poolable>>();

  register<T extends Poolable>(name: string, pool: ObjectPool<T>): ObjectPool<T> {
    this.pools.set(name, pool as unknown as ObjectPool<Poolable>);
    return pool;
  }

  get<T extends Poolable>(name: string): ObjectPool<T> {
    const pool = this.pools.get(name);
    if (!pool) {
      throw new Error(`[PoolManager] 找不到物件池: ${name}`);
    }
    return pool as unknown as ObjectPool<T>;
  }

  releaseAll(): void {
    this.pools.forEach((pool) => pool.releaseAll());
  }
}
