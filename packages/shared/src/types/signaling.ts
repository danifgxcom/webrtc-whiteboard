/**
 * WebRTC Signaling message types
 */
export enum SignalingMessageType {
  OFFER = 'offer',
  ANSWER = 'answer',
  ICE_CANDIDATE = 'ice-candidate',
  JOIN_ROOM = 'join-room',
  LEAVE_ROOM = 'leave-room',
  PEER_JOINED = 'peer-joined',
  PEER_LEFT = 'peer-left',
  ERROR = 'error',
  UPLOAD_FILE = 'upload-file',
  FILE_UPLOADED = 'file-uploaded',
  REQUEST_FILE = 'request-file',
  FILE_DATA = 'file-data',
  FILE_LIST = 'file-list',
}

export interface SignalingMessage {
  type: SignalingMessageType;
  from?: string;
  to?: string;
  payload?: unknown;
}

export interface OfferMessage extends SignalingMessage {
  type: SignalingMessageType.OFFER;
  from: string;
  to: string;
  payload: RTCSessionDescriptionInit;
}

export interface AnswerMessage extends SignalingMessage {
  type: SignalingMessageType.ANSWER;
  from: string;
  to: string;
  payload: RTCSessionDescriptionInit;
}

export interface IceCandidateMessage extends SignalingMessage {
  type: SignalingMessageType.ICE_CANDIDATE;
  from: string;
  to: string;
  payload: RTCIceCandidateInit;
}

export interface JoinRoomMessage extends SignalingMessage {
  type: SignalingMessageType.JOIN_ROOM;
  payload: {
    roomId: string;
    peerId: string;
  };
}

export interface LeaveRoomMessage extends SignalingMessage {
  type: SignalingMessageType.LEAVE_ROOM;
  payload: {
    roomId: string;
    peerId: string;
  };
}

export interface PeerJoinedMessage extends SignalingMessage {
  type: SignalingMessageType.PEER_JOINED;
  payload: {
    peerId: string;
  };
}

export interface PeerLeftMessage extends SignalingMessage {
  type: SignalingMessageType.PEER_LEFT;
  payload: {
    peerId: string;
  };
}

export interface ErrorMessage extends SignalingMessage {
  type: SignalingMessageType.ERROR;
  payload: {
    message: string;
    code?: string;
  };
}

export interface UploadFileMessage extends SignalingMessage {
  type: SignalingMessageType.UPLOAD_FILE;
  payload: {
    roomId: string;
    fileId: string;
    fileName: string;
    fileSize: number;
    fileType: string;
    fileData: string; // Base64 encoded file
    fromPeerId: string;
  };
}

export interface FileUploadedMessage extends SignalingMessage {
  type: SignalingMessageType.FILE_UPLOADED;
  payload: {
    fileId: string;
    fileName: string;
    fileSize: number;
    fileType: string;
    fromPeerId: string;
    uploadedAt: number;
  };
}

export interface RequestFileMessage extends SignalingMessage {
  type: SignalingMessageType.REQUEST_FILE;
  payload: {
    roomId: string;
    fileId: string;
  };
}

export interface FileDataMessage extends SignalingMessage {
  type: SignalingMessageType.FILE_DATA;
  payload: {
    fileId: string;
    fileName: string;
    fileSize: number;
    fileType: string;
    fileData: string; // Base64 encoded file
    fromPeerId: string;
  };
}

export interface FileListMessage extends SignalingMessage {
  type: SignalingMessageType.FILE_LIST;
  payload: {
    files: Array<{
      fileId: string;
      fileName: string;
      fileSize: number;
      fileType: string;
      fromPeerId: string;
      uploadedAt: number;
    }>;
  };
}

export type AnySignalingMessage =
  | OfferMessage
  | AnswerMessage
  | IceCandidateMessage
  | JoinRoomMessage
  | LeaveRoomMessage
  | PeerJoinedMessage
  | PeerLeftMessage
  | ErrorMessage
  | UploadFileMessage
  | FileUploadedMessage
  | RequestFileMessage
  | FileDataMessage
  | FileListMessage;
