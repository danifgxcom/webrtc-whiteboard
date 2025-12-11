/**
 * File storage service
 * Stores uploaded files temporarily in memory (or could be extended to use disk/S3)
 */

export interface StoredFile {
  fileId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  fileData: string; // Base64 encoded
  fromPeerId: string;
  uploadedAt: number;
  roomId: string;
}

export class FileStorageService {
  // Map: roomId -> fileId -> StoredFile
  private files: Map<string, Map<string, StoredFile>> = new Map();

  // Limits
  private readonly MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  private readonly MAX_FILES_PER_ROOM = 10;
  private readonly EXPIRATION_TIME = 24 * 60 * 60 * 1000; // 24 hours

  constructor() {
    // Clean up expired files every hour
    setInterval(() => this.cleanupExpiredFiles(), 60 * 60 * 1000);
  }

  /**
   * Store a file for a room
   * Returns error message if file cannot be stored, null if successful
   */
  storeFile(file: StoredFile): string | null {
    // Check file size
    if (file.fileSize > this.MAX_FILE_SIZE) {
      return `File size exceeds limit of ${this.MAX_FILE_SIZE / (1024 * 1024)}MB`;
    }

    if (!this.files.has(file.roomId)) {
      this.files.set(file.roomId, new Map());
    }

    const roomFiles = this.files.get(file.roomId)!;

    // Check room file limit
    if (roomFiles.size >= this.MAX_FILES_PER_ROOM) {
      return `Room has reached the maximum of ${this.MAX_FILES_PER_ROOM} files`;
    }

    roomFiles.set(file.fileId, file);

    console.log(
      `[FileStorage] Stored file ${file.fileName} (${file.fileSize} bytes) for room ${file.roomId}`
    );

    return null;
  }

  /**
   * Get a specific file
   */
  getFile(roomId: string, fileId: string): StoredFile | undefined {
    const roomFiles = this.files.get(roomId);
    if (!roomFiles) return undefined;

    const file = roomFiles.get(fileId);

    // Check if file is expired
    if (file && Date.now() - file.uploadedAt > this.EXPIRATION_TIME) {
      roomFiles.delete(fileId);
      console.log(`[FileStorage] File ${fileId} expired and was deleted`);
      return undefined;
    }

    return file;
  }

  /**
   * Get all files for a room
   */
  getRoomFiles(roomId: string): StoredFile[] {
    const roomFiles = this.files.get(roomId);
    if (!roomFiles) return [];

    const now = Date.now();
    const validFiles: StoredFile[] = [];

    // Filter out expired files
    for (const [fileId, file] of roomFiles.entries()) {
      if (now - file.uploadedAt > this.EXPIRATION_TIME) {
        roomFiles.delete(fileId);
      } else {
        validFiles.push(file);
      }
    }

    return validFiles;
  }

  /**
   * Delete a specific file
   */
  deleteFile(roomId: string, fileId: string): boolean {
    const roomFiles = this.files.get(roomId);
    if (!roomFiles) return false;

    const deleted = roomFiles.delete(fileId);
    if (deleted) {
      console.log(`[FileStorage] Deleted file ${fileId} from room ${roomId}`);
    }

    return deleted;
  }

  /**
   * Delete all files for a room
   */
  deleteRoomFiles(roomId: string): void {
    this.files.delete(roomId);
    console.log(`[FileStorage] Deleted all files for room ${roomId}`);
  }

  /**
   * Clean up expired files
   */
  private cleanupExpiredFiles(): void {
    const now = Date.now();
    let deletedCount = 0;

    for (const [roomId, roomFiles] of this.files.entries()) {
      for (const [fileId, file] of roomFiles.entries()) {
        if (now - file.uploadedAt > this.EXPIRATION_TIME) {
          roomFiles.delete(fileId);
          deletedCount++;
        }
      }

      // Remove empty room entries
      if (roomFiles.size === 0) {
        this.files.delete(roomId);
      }
    }

    if (deletedCount > 0) {
      console.log(`[FileStorage] Cleaned up ${deletedCount} expired files`);
    }
  }

  /**
   * Get storage statistics
   */
  getStats(): {
    totalRooms: number;
    totalFiles: number;
    totalSize: number;
  } {
    let totalFiles = 0;
    let totalSize = 0;

    for (const roomFiles of this.files.values()) {
      totalFiles += roomFiles.size;
      for (const file of roomFiles.values()) {
        totalSize += file.fileSize;
      }
    }

    return {
      totalRooms: this.files.size,
      totalFiles,
      totalSize,
    };
  }

  /**
   * Get all rooms with their files
   */
  getAllRooms(): Array<{
    roomId: string;
    fileCount: number;
    totalSize: number;
    files: Array<{
      fileId: string;
      fileName: string;
      fileSize: number;
      fromPeerId: string;
      uploadedAt: number;
    }>;
  }> {
    const rooms: Array<any> = [];

    for (const [roomId, roomFiles] of this.files.entries()) {
      let totalSize = 0;
      const files: Array<any> = [];

      for (const file of roomFiles.values()) {
        totalSize += file.fileSize;
        files.push({
          fileId: file.fileId,
          fileName: file.fileName,
          fileSize: file.fileSize,
          fromPeerId: file.fromPeerId,
          uploadedAt: file.uploadedAt,
        });
      }

      rooms.push({
        roomId,
        fileCount: roomFiles.size,
        totalSize,
        files,
      });
    }

    return rooms;
  }

  /**
   * Get limits
   */
  getLimits(): {
    maxFileSize: number;
    maxFilesPerRoom: number;
    expirationTime: number;
  } {
    return {
      maxFileSize: this.MAX_FILE_SIZE,
      maxFilesPerRoom: this.MAX_FILES_PER_ROOM,
      expirationTime: this.EXPIRATION_TIME,
    };
  }
}
