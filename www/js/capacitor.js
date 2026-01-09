/**
 * Capacitor stub for web development
 * This file is replaced by Capacitor's actual bridge when running on Android
 */

window.Capacitor = window.Capacitor || {
    getPlatform: function() {
        return 'web';
    },
    isNativePlatform: function() {
        return false;
    },
    Plugins: {
        App: {
            addListener: function(event, callback) {
                // Stub for web
                console.log('[Capacitor Stub] App.addListener:', event);
                return { remove: function() {} };
            },
            exitApp: function() {
                console.log('[Capacitor Stub] App.exitApp called');
            }
        }
    }
};
