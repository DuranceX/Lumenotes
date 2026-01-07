import './LoadingDialog.css';

const LoadingDialog = ({ message = '正在加载...' }) => {
  return (
    <div className="loading-dialog-overlay">
      <div className="loading-dialog">
        <div className="loading-spinner">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="80 40"
              className="spinner-circle"
            />
          </svg>
        </div>
        <div className="loading-message">{message}</div>
      </div>
    </div>
  );
};

export default LoadingDialog;
