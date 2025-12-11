import { useState } from 'react';

export interface FileTransfer {
  id: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  progress: number;
  status: 'pending' | 'transferring' | 'completed' | 'rejected' | 'error';
  fromPeerId: string;
  direction: 'incoming' | 'outgoing';
}

export interface FileSharingProps {
  transfers: FileTransfer[];
  onSendFile: (file: File) => void;
  onAcceptFile: (fileId: string) => void;
  onRejectFile: (fileId: string) => void;
  onCancelFile: (fileId: string) => void;
  onDownloadFile?: (fileId: string) => void;
}

export function FileSharing({
  transfers,
  onSendFile,
  onAcceptFile,
  onRejectFile,
  onCancelFile,
  onDownloadFile,
}: FileSharingProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSendFile(file);
      e.target.value = ''; // Reset input
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      onSendFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const getStatusIcon = (status: FileTransfer['status']) => {
    switch (status) {
      case 'pending':
        return '⏳';
      case 'transferring':
        return '📤';
      case 'completed':
        return '✅';
      case 'rejected':
        return '❌';
      case 'error':
        return '⚠️';
    }
  };

  return (
    <div className="file-sharing">
      <h3>File Sharing</h3>

      {/* Upload area */}
      <div
        className={`file-upload-area ${isDragging ? 'dragging' : ''}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <input
          type="file"
          id="file-input"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />
        <label htmlFor="file-input" className="file-upload-label">
          <span className="upload-icon">📁</span>
          <span className="upload-text">
            {isDragging ? 'Drop file here' : 'Click or drag file'}
          </span>
        </label>
      </div>

      {/* File transfers list */}
      {transfers.length > 0 && (
        <div className="file-transfers">
          <h4>Transfers</h4>
          {transfers.map((transfer) => (
            <div key={transfer.id} className={`file-transfer ${transfer.status}`}>
              <div className="file-info">
                <span className="file-icon">{getStatusIcon(transfer.status)}</span>
                <div className="file-details">
                  <div className="file-name" title={transfer.fileName}>
                    {transfer.fileName}
                  </div>
                  <div className="file-meta">
                    {formatFileSize(transfer.fileSize)} • {transfer.direction}
                  </div>
                </div>
              </div>

              {/* Progress bar */}
              {transfer.status === 'transferring' && (
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${transfer.progress}%` }}
                  />
                </div>
              )}

              {/* Actions */}
              <div className="file-actions">
                {transfer.status === 'pending' && transfer.direction === 'incoming' && (
                  <>
                    <button
                      onClick={() => onAcceptFile(transfer.id)}
                      className="btn-accept"
                      title="Accept file"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => onRejectFile(transfer.id)}
                      className="btn-reject"
                      title="Reject file"
                    >
                      ✗
                    </button>
                  </>
                )}
                {transfer.status === 'transferring' && (
                  <button
                    onClick={() => onCancelFile(transfer.id)}
                    className="btn-cancel"
                    title="Cancel transfer"
                  >
                    ⊗
                  </button>
                )}
                {transfer.status === 'completed' && transfer.direction === 'incoming' && onDownloadFile && (
                  <button
                    onClick={() => onDownloadFile(transfer.id)}
                    className="btn-download"
                    title="Download file"
                  >
                    ⬇
                  </button>
                )}
                {transfer.status === 'completed' && (
                  <button
                    onClick={() => onRejectFile(transfer.id)}
                    className="btn-remove"
                    title="Remove from list"
                  >
                    ✗
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
