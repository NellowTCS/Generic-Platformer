// Game constants
export const FIXED_WINDOW_WIDTH = 640; // 800 * 0.8
export const FIXED_WINDOW_HEIGHT = 480; // 600 * 0.8

// Utility functions
export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}