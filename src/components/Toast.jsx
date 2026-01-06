import { useEffect, useState } from 'react';
import './Toast.css';

const Toast = ({ message, onClose, duration = 1500 }) => {
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // 在持续时间结束前200ms开始淡出动画
    const fadeOutTimer = setTimeout(() => {
      setIsExiting(true);
    }, duration - 200);

    // 在淡出动画完成后调用onClose
    const closeTimer = setTimeout(() => {
      onClose();
    }, duration);

    return () => {
      clearTimeout(fadeOutTimer);
      clearTimeout(closeTimer);
    };
  }, [duration, onClose]);

  return (
    <div className={`toast ${isExiting ? 'toast-exit' : ''}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
        <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{message}</span>
    </div>
  );
};

export default Toast;
