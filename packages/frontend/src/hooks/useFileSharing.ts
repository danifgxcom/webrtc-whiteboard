import { useState, useCallback, useRef, useEffect } from 'react';
import { WhiteboardMessageType, FileAvailableMessage, SignalingMessageType } from '@whiteboard/shared';
import { FileTransfer } from '../components/FileSharing';

export function useFileSharing(
  sendWebRTCData: (data: unknown, peerId?: string) => void,
  sendSignalingMessage: (message: any) => void,
  onSignalingMessage: (handler: (message: any) => void) => void,
  peerId: string,
  roomId: string
) {
  const [transfers, setTransfers] = useState<FileTransfer[]>([]);
  const uploadsInProgress = useRef<Set<string>>(new Set());

  // Handle signaling messages (file uploaded, file list, file data)
  useEffect(() => {
    onSignalingMessage((message: any) => {
      switch (message.type) {
        case SignalingMessageType.FILE_UPLOADED: {
          const { fileId, fileName, fileSize, fileType, fromPeerId, uploadedAt } = message.payload;

          // Check if this is our own upload
          if (uploadsInProgress.current.has(fileId)) {
            // Update our transfer to completed
            setTransfers((prev) =>
              prev.map((t) =>
                t.id === fileId ? { ...t, status: 'completed' as const, progress: 100 } : t
              )
            );
            uploadsInProgress.current.delete(fileId);
          } else {
            // It's from another peer - add as available (check for duplicates)
            setTransfers((prev) => {
              if (prev.some((t) => t.id === fileId)) return prev;

              const transfer: FileTransfer = {
                id: fileId,
                fileName,
                fileSize,
                fileType,
                progress: 100,
                status: 'completed',
                fromPeerId,
                direction: 'incoming',
              };
              return [...prev, transfer];
            });

            // Also notify via WebRTC (only once)
            const notification: FileAvailableMessage = {
              type: WhiteboardMessageType.FILE_AVAILABLE,
              fileId,
              fileName,
              fileSize,
              fileType,
              fromPeerId,
              uploadedAt,
            };
            sendWebRTCData(notification);
          }

          break;
        }

        case SignalingMessageType.FILE_LIST: {
          const { files } = message.payload;

          // Add all available files to transfers
          const newTransfers: FileTransfer[] = files.map((file: any) => ({
            id: file.fileId,
            fileName: file.fileName,
            fileSize: file.fileSize,
            fileType: file.fileType,
            progress: 100,
            status: 'completed' as const,
            fromPeerId: file.fromPeerId,
            direction: 'incoming' as const,
          }));

          setTransfers((prev) => {
            // Merge with existing, avoid duplicates
            const existingIds = new Set(prev.map((t) => t.id));
            const filtered = newTransfers.filter((t) => !existingIds.has(t.id));
            return [...prev, ...filtered];
          });

          break;
        }

        case SignalingMessageType.FILE_DATA: {
          const { fileId, fileName, fileType, fileData } = message.payload;

          // Download the file
          try {
            const byteCharacters = atob(fileData);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
              byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: fileType });

            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

          } catch (error) {
            console.error('[FileSharing] Error downloading file:', error);
            setTransfers((prev) =>
              prev.map((t) => (t.id === fileId ? { ...t, status: 'error' as const } : t))
            );
          }
          break;
        }
      }
    });
  }, [onSignalingMessage, sendWebRTCData]);

  // Send a file (uploads to server)
  const sendFile = useCallback(
    async (file: File) => {
      const fileId = `${peerId}-${Date.now()}`;

      // Create transfer record
      const transfer: FileTransfer = {
        id: fileId,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        progress: 0,
        status: 'transferring',
        fromPeerId: peerId,
        direction: 'outgoing',
      };

      setTransfers((prev) => [...prev, transfer]);
      uploadsInProgress.current.add(fileId);

      // Read file as base64
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const base64Data = (reader.result as string).split(',')[1];

          // Send to server via signaling
          sendSignalingMessage({
            type: SignalingMessageType.UPLOAD_FILE,
            payload: {
              roomId,
              fileId,
              fileName: file.name,
              fileSize: file.size,
              fileType: file.type,
              fileData: base64Data,
              fromPeerId: peerId,
            },
          });

        } catch (error) {
          console.error('[FileSharing] Error uploading file:', error);
          setTransfers((prev) =>
            prev.map((t) => (t.id === fileId ? { ...t, status: 'error' as const } : t))
          );
          uploadsInProgress.current.delete(fileId);
        }
      };

      reader.onerror = () => {
        console.error('[FileSharing] Error reading file');
        setTransfers((prev) =>
          prev.map((t) => (t.id === fileId ? { ...t, status: 'error' as const } : t))
        );
        uploadsInProgress.current.delete(fileId);
      };

      reader.readAsDataURL(file);
    },
    [peerId, roomId, sendSignalingMessage]
  );

  // Request to download a file from server
  const downloadFile = useCallback(
    (fileId: string) => {
      sendSignalingMessage({
        type: SignalingMessageType.REQUEST_FILE,
        payload: {
          roomId,
          fileId,
        },
      });
    },
    [roomId, sendSignalingMessage]
  );

  // Accept file (for backwards compatibility, now just downloads)
  const acceptFile = useCallback(
    (fileId: string) => {
      downloadFile(fileId);
    },
    [downloadFile]
  );

  // Reject/cancel file (just removes from UI)
  const rejectFile = useCallback((fileId: string) => {
    setTransfers((prev) => prev.filter((t) => t.id !== fileId));
  }, []);

  const cancelFile = rejectFile;

  // Handle WebRTC file notifications
  const handleFileMessage = useCallback((_fromPeerId: string, message: any) => {
    if (message.type === WhiteboardMessageType.FILE_AVAILABLE) {
      const { fileId, fileName, fileSize, fileType, fromPeerId } = message;

      // Add to transfers if not already present
      setTransfers((prev) => {
        if (prev.some((t) => t.id === fileId)) return prev;

        const transfer: FileTransfer = {
          id: fileId,
          fileName,
          fileSize,
          fileType,
          progress: 100,
          status: 'completed',
          fromPeerId,
          direction: 'incoming',
        };
        return [...prev, transfer];
      });
    }
  }, []);

  return {
    transfers,
    sendFile,
    acceptFile,
    rejectFile,
    cancelFile,
    handleFileMessage,
    downloadFile,
  };
}
