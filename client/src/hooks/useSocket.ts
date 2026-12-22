import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  RoomPublicState,
  ServerToClientEvents,
  SessionCredentials,
} from '@boardgame/shared';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function resolveSocketUrl(): string {
  // In Vite dev (port 5173), point to backend port 3000 on the same LAN host
  if (window.location.port === '5173') {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }
  return window.location.origin;
}

interface UseSocketOptions {
  session: SessionCredentials | null;
  onRoomState: (room: RoomPublicState) => void;
  onGameView: (view: unknown) => void;
  onReconnectSuccess: (data: {
    session: SessionCredentials;
    room: RoomPublicState;
    gameView: unknown;
  }) => void;
  onReconnectFailed: () => void;
}

export function useSocket({
  session,
  onRoomState,
  onGameView,
  onReconnectSuccess,
  onReconnectFailed,
}: UseSocketOptions) {
  const socketRef = useRef<GameSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const sessionRef = useRef(session);
  const callbacksRef = useRef({
    onRoomState,
    onGameView,
    onReconnectSuccess,
    onReconnectFailed,
  });

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    callbacksRef.current = {
      onRoomState,
      onGameView,
      onReconnectSuccess,
      onReconnectFailed,
    };
  }, [onRoomState, onGameView, onReconnectSuccess, onReconnectFailed]);

  useEffect(() => {
    const socket: GameSocket = io(resolveSocketUrl(), {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
    });
    socketRef.current = socket;

    const handleConnect = () => {
      setConnected(true);
      const saved = sessionRef.current;
      if (!saved) {
        setReconnecting(false);
        return;
      }
      setReconnecting(true);
      socket.emit(
        'room:reconnect',
        {
          roomCode: saved.roomCode,
          playerId: saved.playerId,
          reconnectToken: saved.reconnectToken,
        },
        (res) => {
          setReconnecting(false);
          if (res.ok) {
            callbacksRef.current.onReconnectSuccess(res.data);
          } else {
            callbacksRef.current.onReconnectFailed();
          }
        },
      );
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', () => {
      setConnected(false);
      if (sessionRef.current) {
        setReconnecting(true);
      }
    });
    socket.on('room:state', (room) => callbacksRef.current.onRoomState(room));
    socket.on('game:view', (view) => callbacksRef.current.onGameView(view));

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  return { socketRef, connected, reconnecting };
}
