// IndexedDB 工具类，用于存储和管理所有应用数据

const DB_NAME = 'EpubReaderDB';
const DB_VERSION = 3;
const STORES = {
  ANNOTATIONS: 'annotations',
  LIBRARY_ITEMS: 'libraryItems',
  READING_PROGRESS: 'readingProgress',
  READING_HISTORY: 'readingHistory',
  BOOKMARKS: 'bookmarks'
};

class AnnotationDB {
  constructor() {
    this.db = null;
  }

  // 初始化数据库
  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        reject(new Error('Failed to open database'));
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        const oldVersion = event.oldVersion;

        console.log(`Database upgrade: v${oldVersion} -> v${DB_VERSION}`);

        // 创建标注存储
        if (!db.objectStoreNames.contains(STORES.ANNOTATIONS)) {
          console.log('Creating annotations store');
          const annotationsStore = db.createObjectStore(STORES.ANNOTATIONS, { keyPath: 'id' });
          annotationsStore.createIndex('fileUrl', 'fileUrl', { unique: false });
          annotationsStore.createIndex('type', 'type', { unique: false });
          annotationsStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // 创建资料库项目存储
        if (!db.objectStoreNames.contains(STORES.LIBRARY_ITEMS)) {
          console.log('Creating library items store');
          const libraryStore = db.createObjectStore(STORES.LIBRARY_ITEMS, { keyPath: 'id' });
          libraryStore.createIndex('type', 'type', { unique: false });
          libraryStore.createIndex('parentId', 'parentId', { unique: false });
          libraryStore.createIndex('addedDate', 'addedDate', { unique: false });
          // 注意: 文件项目会包含 fileData (ArrayBuffer) 字段用于存储实际文件内容
        }

        // 创建阅读进度存储
        if (!db.objectStoreNames.contains(STORES.READING_PROGRESS)) {
          console.log('Creating reading progress store');
          const progressStore = db.createObjectStore(STORES.READING_PROGRESS, { keyPath: 'fileUrl' });
          progressStore.createIndex('lastReadAt', 'lastReadAt', { unique: false });
        }

        // 创建阅读历史记录存储
        if (!db.objectStoreNames.contains(STORES.READING_HISTORY)) {
          console.log('Creating reading history store');
          const historyStore = db.createObjectStore(STORES.READING_HISTORY, { keyPath: 'id', autoIncrement: true });
          historyStore.createIndex('fileUrl', 'fileUrl', { unique: false });
          historyStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // v2 -> v3: 添加书签存储
        if (oldVersion < 3 && !db.objectStoreNames.contains(STORES.BOOKMARKS)) {
          console.log('Creating bookmarks store (v3 upgrade)');
          const bookmarksStore = db.createObjectStore(STORES.BOOKMARKS, { keyPath: 'id', autoIncrement: true });
          bookmarksStore.createIndex('fileUrl', 'fileUrl', { unique: false });
          bookmarksStore.createIndex('fileName', 'fileName', { unique: false });
          bookmarksStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        console.log('Database upgrade complete');
      };
    });
  }

  // ==================== 标注相关方法 ====================

  async saveAnnotation(annotation) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.ANNOTATIONS], 'readwrite');
      const objectStore = transaction.objectStore(STORES.ANNOTATIONS);
      const request = objectStore.put(annotation);

      request.onsuccess = () => resolve(annotation);
      request.onerror = () => reject(new Error('Failed to save annotation'));
    });
  }

  async saveAnnotations(annotations) {
    const transaction = this.db.transaction([STORES.ANNOTATIONS], 'readwrite');
    const objectStore = transaction.objectStore(STORES.ANNOTATIONS);

    const promises = annotations.map(annotation => {
      return new Promise((resolve, reject) => {
        const request = objectStore.put(annotation);
        request.onsuccess = () => resolve();
        request.onerror = () => reject();
      });
    });

    return Promise.all(promises);
  }

  async getAnnotationsByFile(fileUrl) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.ANNOTATIONS], 'readonly');
      const objectStore = transaction.objectStore(STORES.ANNOTATIONS);
      const index = objectStore.index('fileUrl');
      const request = index.getAll(fileUrl);

      request.onsuccess = (event) => resolve(event.target.result || []);
      request.onerror = () => reject(new Error('Failed to get annotations'));
    });
  }

  async getAllAnnotations() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.ANNOTATIONS], 'readonly');
      const objectStore = transaction.objectStore(STORES.ANNOTATIONS);
      const request = objectStore.getAll();

      request.onsuccess = (event) => resolve(event.target.result || []);
      request.onerror = () => reject(new Error('Failed to get all annotations'));
    });
  }

  async deleteAnnotation(annotationId) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.ANNOTATIONS], 'readwrite');
      const objectStore = transaction.objectStore(STORES.ANNOTATIONS);
      const request = objectStore.delete(annotationId);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to delete annotation'));
    });
  }

  async deleteAnnotationsByFile(fileUrl) {
    const annotations = await this.getAnnotationsByFile(fileUrl);
    const transaction = this.db.transaction([STORES.ANNOTATIONS], 'readwrite');
    const objectStore = transaction.objectStore(STORES.ANNOTATIONS);

    const promises = annotations.map(annotation => {
      return new Promise((resolve, reject) => {
        const request = objectStore.delete(annotation.id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject();
      });
    });

    return Promise.all(promises);
  }

  // ==================== 资料库相关方法 ====================

  async saveLibraryItem(item) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.LIBRARY_ITEMS], 'readwrite');
      const objectStore = transaction.objectStore(STORES.LIBRARY_ITEMS);
      const request = objectStore.put(item);

      request.onsuccess = () => resolve(item);
      request.onerror = () => reject(new Error('Failed to save library item'));
    });
  }

  async saveLibraryItems(items) {
    const transaction = this.db.transaction([STORES.LIBRARY_ITEMS], 'readwrite');
    const objectStore = transaction.objectStore(STORES.LIBRARY_ITEMS);

    const promises = items.map(item => {
      return new Promise((resolve, reject) => {
        const request = objectStore.put(item);
        request.onsuccess = () => resolve();
        request.onerror = () => reject();
      });
    });

    return Promise.all(promises);
  }

  async getAllLibraryItems() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.LIBRARY_ITEMS], 'readonly');
      const objectStore = transaction.objectStore(STORES.LIBRARY_ITEMS);
      const request = objectStore.getAll();

      request.onsuccess = (event) => resolve(event.target.result || []);
      request.onerror = () => reject(new Error('Failed to get library items'));
    });
  }

  async getLibraryItemById(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.LIBRARY_ITEMS], 'readonly');
      const objectStore = transaction.objectStore(STORES.LIBRARY_ITEMS);
      const request = objectStore.get(id);

      request.onsuccess = (event) => resolve(event.target.result);
      request.onerror = () => reject(new Error('Failed to get library item'));
    });
  }

  async deleteLibraryItem(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.LIBRARY_ITEMS], 'readwrite');
      const objectStore = transaction.objectStore(STORES.LIBRARY_ITEMS);
      const request = objectStore.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to delete library item'));
    });
  }

  // ==================== 阅读进度相关方法 ====================

  async saveReadingProgress(progress) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.READING_PROGRESS], 'readwrite');
      const objectStore = transaction.objectStore(STORES.READING_PROGRESS);

      const progressData = {
        ...progress,
        lastReadAt: new Date().toISOString()
      };

      const request = objectStore.put(progressData);

      request.onsuccess = () => resolve(progressData);
      request.onerror = () => reject(new Error('Failed to save reading progress'));
    });
  }

  async getReadingProgress(fileUrl) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.READING_PROGRESS], 'readonly');
      const objectStore = transaction.objectStore(STORES.READING_PROGRESS);
      const request = objectStore.get(fileUrl);

      request.onsuccess = (event) => resolve(event.target.result || null);
      request.onerror = () => reject(new Error('Failed to get reading progress'));
    });
  }

  async getAllReadingProgress() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.READING_PROGRESS], 'readonly');
      const objectStore = transaction.objectStore(STORES.READING_PROGRESS);
      const request = objectStore.getAll();

      request.onsuccess = (event) => resolve(event.target.result || []);
      request.onerror = () => reject(new Error('Failed to get all reading progress'));
    });
  }

  async deleteReadingProgress(fileUrl) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.READING_PROGRESS], 'readwrite');
      const objectStore = transaction.objectStore(STORES.READING_PROGRESS);
      const request = objectStore.delete(fileUrl);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to delete reading progress'));
    });
  }

  // ==================== 阅读历史相关方法 ====================

  async addReadingHistory(historyEntry) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.READING_HISTORY], 'readwrite');
      const objectStore = transaction.objectStore(STORES.READING_HISTORY);

      const historyData = {
        ...historyEntry,
        timestamp: new Date().toISOString()
      };

      const request = objectStore.add(historyData);

      request.onsuccess = (event) => {
        historyData.id = event.target.result;
        resolve(historyData);
      };
      request.onerror = () => reject(new Error('Failed to add reading history'));
    });
  }

  async getReadingHistoryByFile(fileUrl, limit = 10) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.READING_HISTORY], 'readonly');
      const objectStore = transaction.objectStore(STORES.READING_HISTORY);
      const index = objectStore.index('fileUrl');
      const request = index.getAll(fileUrl);

      request.onsuccess = (event) => {
        const results = event.target.result || [];
        // 按时间戳降序排序并限制数量
        const sorted = results.sort((a, b) =>
          new Date(b.timestamp) - new Date(a.timestamp)
        ).slice(0, limit);
        resolve(sorted);
      };
      request.onerror = () => reject(new Error('Failed to get reading history'));
    });
  }

  async getAllReadingHistory(limit = 50) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.READING_HISTORY], 'readonly');
      const objectStore = transaction.objectStore(STORES.READING_HISTORY);
      const request = objectStore.getAll();

      request.onsuccess = (event) => {
        const results = event.target.result || [];
        // 按时间戳降序排序并限制数量
        const sorted = results.sort((a, b) =>
          new Date(b.timestamp) - new Date(a.timestamp)
        ).slice(0, limit);
        resolve(sorted);
      };
      request.onerror = () => reject(new Error('Failed to get all reading history'));
    });
  }

  async deleteReadingHistory(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.READING_HISTORY], 'readwrite');
      const objectStore = transaction.objectStore(STORES.READING_HISTORY);
      const request = objectStore.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to delete reading history'));
    });
  }

  async deleteReadingHistoryByFile(fileUrl) {
    const history = await this.getReadingHistoryByFile(fileUrl, Number.MAX_SAFE_INTEGER);
    const transaction = this.db.transaction([STORES.READING_HISTORY], 'readwrite');
    const objectStore = transaction.objectStore(STORES.READING_HISTORY);

    const promises = history.map(entry => {
      return new Promise((resolve, reject) => {
        const request = objectStore.delete(entry.id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject();
      });
    });

    return Promise.all(promises);
  }

  // ==================== 书签相关方法 ====================

  async addBookmark(bookmark) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.BOOKMARKS], 'readwrite');
      const objectStore = transaction.objectStore(STORES.BOOKMARKS);

      const bookmarkData = {
        ...bookmark,
        createdAt: new Date().toISOString()
      };

      const request = objectStore.add(bookmarkData);

      request.onsuccess = (event) => {
        bookmarkData.id = event.target.result;
        resolve(bookmarkData);
      };
      request.onerror = () => reject(new Error('Failed to add bookmark'));
    });
  }

  async getAllBookmarks() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.BOOKMARKS], 'readonly');
      const objectStore = transaction.objectStore(STORES.BOOKMARKS);
      const request = objectStore.getAll();

      request.onsuccess = (event) => {
        const results = event.target.result || [];
        // 按创建时间降序排序
        const sorted = results.sort((a, b) =>
          new Date(b.createdAt) - new Date(a.createdAt)
        );
        resolve(sorted);
      };
      request.onerror = () => reject(new Error('Failed to get all bookmarks'));
    });
  }

  async getBookmarksByFile(fileUrl) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.BOOKMARKS], 'readonly');
      const objectStore = transaction.objectStore(STORES.BOOKMARKS);
      const index = objectStore.index('fileUrl');
      const request = index.getAll(fileUrl);

      request.onsuccess = (event) => {
        const results = event.target.result || [];
        // 按创建时间降序排序
        const sorted = results.sort((a, b) =>
          new Date(b.createdAt) - new Date(a.createdAt)
        );
        resolve(sorted);
      };
      request.onerror = () => reject(new Error('Failed to get bookmarks'));
    });
  }

  async deleteBookmark(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.BOOKMARKS], 'readwrite');
      const objectStore = transaction.objectStore(STORES.BOOKMARKS);
      const request = objectStore.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to delete bookmark'));
    });
  }

  async deleteBookmarksByFile(fileUrl) {
    const bookmarks = await this.getBookmarksByFile(fileUrl);
    const transaction = this.db.transaction([STORES.BOOKMARKS], 'readwrite');
    const objectStore = transaction.objectStore(STORES.BOOKMARKS);

    const promises = bookmarks.map(bookmark => {
      return new Promise((resolve, reject) => {
        const request = objectStore.delete(bookmark.id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject();
      });
    });

    return Promise.all(promises);
  }

  // ==================== 清空所有数据 ====================

  async clearAllData() {
    const stores = [
      STORES.ANNOTATIONS,
      STORES.LIBRARY_ITEMS,
      STORES.READING_PROGRESS,
      STORES.READING_HISTORY,
      STORES.BOOKMARKS
    ];

    const transaction = this.db.transaction(stores, 'readwrite');

    const promises = stores.map(storeName => {
      return new Promise((resolve, reject) => {
        const objectStore = transaction.objectStore(storeName);
        const request = objectStore.clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject();
      });
    });

    return Promise.all(promises);
  }

  // ==================== 调试工具 ====================

  async getAllData() {
    const data = {
      annotations: await this.getAllAnnotations(),
      libraryItems: await this.getAllLibraryItems(),
      readingProgress: await this.getAllReadingProgress(),
      readingHistory: await this.getAllReadingHistory(),
      bookmarks: await this.getAllBookmarks()
    };
    console.log('=== Database Contents ===');
    console.log('Annotations:', data.annotations.length);
    console.log('Library Items:', data.libraryItems.length);
    console.log('Reading Progress:', data.readingProgress.length);
    console.log('Reading History:', data.readingHistory.length);
    console.log('Bookmarks:', data.bookmarks.length);
    console.log('========================');
    return data;
  }
}

// 创建单例实例
const annotationDB = new AnnotationDB();

export default annotationDB;
