import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { API_URL } from './api.js';

// Muat data saat dibuka, saat server memberi sinyal, dan tiap 30 detik
export default function useLive(load) {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    const run = () => latest.current();
    run();
    const socket = io(new URL(API_URL).origin, { auth: { token: localStorage.getItem('token') } });
    socket.on('refresh', run);
    socket.on('connect', run);
    const timer = setInterval(run, 30000);
    return () => {
      clearInterval(timer);
      socket.disconnect();
    };
  }, []);
}
