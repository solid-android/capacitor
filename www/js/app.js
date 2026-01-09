/**
 * SolidOS Android - Main Application Logic
 */

(function() {
    'use strict';

    // State
    const state = {
        isLoggedIn: false,
        webId: null,
        currentUrl: null,
        podUrl: null
    };

    // DOM Elements
    const elements = {
        loadingScreen: null,
        loginBtn: null,
        menuBtn: null,
        navDrawer: null,
        navOverlay: null,
        urlInput: null,
        goBtn: null,
        databrowser: null,
        loginModal: null,
        browseModal: null,
        bottomNavItems: null
    };

    // Initialize when DOM is ready
    document.addEventListener('DOMContentLoaded', init);

    async function init() {
        console.log('[SolidOS] Initializing...');

        // Cache DOM elements
        cacheElements();

        // Setup event listeners
        setupEventListeners();

        // Wait for mashlib to load
        await waitForMashlib();

        // Initialize mashlib
        initMashlib();

        // Check for existing session
        await checkSession();

        // Hide loading screen
        hideLoading();

        console.log('[SolidOS] Ready');
    }

    function cacheElements() {
        elements.loadingScreen = document.getElementById('loading-screen');
        elements.loginBtn = document.getElementById('login-btn');
        elements.menuBtn = document.getElementById('menu-btn');
        elements.navDrawer = document.getElementById('nav-drawer');
        elements.navOverlay = document.getElementById('nav-overlay');
        elements.urlInput = document.getElementById('url-input');
        elements.goBtn = document.getElementById('go-btn');
        elements.databrowser = document.getElementById('databrowser');
        elements.loginModal = document.getElementById('login-modal');
        elements.browseModal = document.getElementById('browse-modal');
        elements.pageTitle = document.getElementById('page-title');
        elements.userName = document.getElementById('user-name');
        elements.userWebId = document.getElementById('user-webid');
        elements.userAvatar = document.getElementById('user-avatar');
        elements.bottomNavItems = document.querySelectorAll('#bottom-nav .nav-item');
    }

    function setupEventListeners() {
        // Header buttons
        elements.menuBtn.addEventListener('click', toggleDrawer);
        elements.loginBtn.addEventListener('click', showLoginModal);

        // Navigation overlay
        elements.navOverlay.addEventListener('click', closeDrawer);

        // URL bar
        elements.goBtn.addEventListener('click', navigateToUrl);
        elements.urlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') navigateToUrl();
        });

        // Navigation menu items
        document.querySelectorAll('.nav-menu a').forEach(link => {
            link.addEventListener('click', handleNavAction);
        });

        // Bottom navigation
        elements.bottomNavItems.forEach(item => {
            item.addEventListener('click', handleBottomNav);
        });

        // Login modal
        document.getElementById('cancel-login').addEventListener('click', hideLoginModal);
        document.getElementById('confirm-login').addEventListener('click', performLogin);
        document.querySelectorAll('.provider-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.getElementById('idp-input').value = btn.dataset.idp;
            });
        });

        // Browse modal
        document.getElementById('cancel-browse').addEventListener('click', hideBrowseModal);
        document.getElementById('confirm-browse').addEventListener('click', () => {
            const url = document.getElementById('browse-input').value;
            if (url) {
                browse(url);
                hideBrowseModal();
            }
        });

        // Handle back button on Android
        if (window.Capacitor) {
            window.Capacitor.Plugins.App?.addListener('backButton', handleBackButton);
        }
    }

    function waitForMashlib() {
        return new Promise((resolve) => {
            if (window.panes && window.$rdf) {
                resolve();
                return;
            }

            const check = setInterval(() => {
                if (window.panes && window.$rdf) {
                    clearInterval(check);
                    resolve();
                }
            }, 100);

            // Timeout after 30 seconds
            setTimeout(() => {
                clearInterval(check);
                console.error('[SolidOS] Timeout waiting for mashlib');
                resolve();
            }, 30000);
        });
    }

    function initMashlib() {
        if (!window.panes || !window.$rdf) {
            console.error('[SolidOS] mashlib not loaded');
            elements.databrowser.innerHTML = `
                <div style="padding: 20px; text-align: center;">
                    <h3>Error Loading Data Browser</h3>
                    <p>Could not load mashlib. Please check your internet connection.</p>
                    <button onclick="location.reload()" class="btn-primary">Retry</button>
                </div>
            `;
            return;
        }

        console.log('[SolidOS] mashlib loaded:', {
            panes: !!window.panes,
            rdf: !!window.$rdf
        });

        // Initialize the UI
        try {
            const UI = window.panes;
            const $rdf = window.$rdf;

            // Create the store
            state.store = $rdf.graph();
            state.fetcher = new $rdf.Fetcher(state.store, { timeout: 30000 });
            state.updater = new $rdf.UpdateManager(state.store);

            console.log('[SolidOS] RDF store initialized');
        } catch (err) {
            console.error('[SolidOS] Error initializing mashlib:', err);
        }
    }

    async function checkSession() {
        // Check localStorage for saved session
        const savedWebId = localStorage.getItem('solid-webid');
        if (savedWebId) {
            state.webId = savedWebId;
            state.isLoggedIn = true;
            updateUserUI();

            // Try to load the profile
            browse(savedWebId);
        } else {
            // Show welcome message
            showWelcome();
        }
    }

    function showWelcome() {
        elements.databrowser.innerHTML = `
            <div style="text-align: center; padding: 40px 20px;">
                <svg viewBox="0 0 24 24" width="80" height="80" style="color: var(--primary-color); margin-bottom: 16px;">
                    <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                </svg>
                <h2>Welcome to SolidOS</h2>
                <p style="color: var(--text-secondary); margin-bottom: 24px;">
                    Your personal data pod browser. Login to access your Solid pod,
                    or enter a URL to browse any public Solid resource.
                </p>
                <button id="welcome-login" class="btn-primary" style="margin-right: 8px;">Login</button>
                <button id="welcome-browse" class="btn-secondary">Browse URL</button>
            </div>
        `;

        document.getElementById('welcome-login')?.addEventListener('click', showLoginModal);
        document.getElementById('welcome-browse')?.addEventListener('click', showBrowseModal);
    }

    function hideLoading() {
        elements.loadingScreen.classList.add('hidden');
        setTimeout(() => {
            elements.loadingScreen.style.display = 'none';
        }, 300);
    }

    // Navigation
    function toggleDrawer() {
        elements.navDrawer.classList.toggle('open');
        elements.navOverlay.classList.toggle('open');
    }

    function closeDrawer() {
        elements.navDrawer.classList.remove('open');
        elements.navOverlay.classList.remove('open');
    }

    function handleNavAction(e) {
        e.preventDefault();
        const action = e.currentTarget.dataset.action;
        closeDrawer();

        switch (action) {
            case 'home':
                showWelcome();
                break;
            case 'profile':
                if (state.webId) browse(state.webId);
                else showLoginModal();
                break;
            case 'pod':
                if (state.podUrl) browse(state.podUrl);
                else if (state.webId) browse(state.webId.replace(/\/profile\/card#me$/, '/'));
                else showLoginModal();
                break;
            case 'browse':
                showBrowseModal();
                break;
            case 'settings':
                showSettings();
                break;
            case 'about':
                showAbout();
                break;
        }
    }

    function handleBottomNav(e) {
        const action = e.currentTarget.dataset.action;

        // Update active state
        elements.bottomNavItems.forEach(item => item.classList.remove('active'));
        e.currentTarget.classList.add('active');

        switch (action) {
            case 'home':
                showWelcome();
                break;
            case 'profile':
                if (state.webId) browse(state.webId);
                else showLoginModal();
                break;
            case 'pod':
                if (state.podUrl) {
                    browse(state.podUrl);
                } else if (state.webId) {
                    browse(state.webId.replace(/\/profile\/card#me$/, '/'));
                } else {
                    showLoginModal();
                }
                break;
            case 'settings':
                showSettings();
                break;
        }
    }

    function handleBackButton() {
        // Close modals first
        if (!elements.loginModal.classList.contains('hidden')) {
            hideLoginModal();
            return;
        }
        if (!elements.browseModal.classList.contains('hidden')) {
            hideBrowseModal();
            return;
        }
        if (elements.navDrawer.classList.contains('open')) {
            closeDrawer();
            return;
        }

        // Otherwise, let the app exit
        if (window.Capacitor?.Plugins?.App) {
            window.Capacitor.Plugins.App.exitApp();
        }
    }

    // URL Navigation
    function navigateToUrl() {
        const url = elements.urlInput.value.trim();
        if (url) {
            browse(url);
        }
    }

    async function browse(url) {
        if (!url) return;

        console.log('[SolidOS] Browsing:', url);
        state.currentUrl = url;
        elements.urlInput.value = url;

        // Update page title
        try {
            const urlObj = new URL(url);
            elements.pageTitle.textContent = urlObj.pathname === '/' ? urlObj.host : urlObj.pathname.split('/').pop() || urlObj.host;
        } catch {
            elements.pageTitle.textContent = 'SolidOS';
        }

        // Show loading state
        elements.databrowser.innerHTML = `
            <div style="text-align: center; padding: 40px;">
                <div class="spinner" style="border-color: var(--divider); border-top-color: var(--primary-color);"></div>
                <p style="margin-top: 16px; color: var(--text-secondary);">Loading...</p>
            </div>
        `;

        try {
            if (window.panes && window.panes.getOutliner) {
                // Use mashlib's outliner to render the resource
                const outliner = window.panes.getOutliner(document);
                const subject = window.$rdf.sym(url);

                // Clear and render
                elements.databrowser.innerHTML = '';
                await outliner.GotoSubject(subject, true, undefined, true, elements.databrowser);
            } else {
                // Fallback: fetch and display raw data
                const response = await fetch(url, {
                    headers: {
                        'Accept': 'text/turtle, application/ld+json, text/html'
                    },
                    credentials: 'include'
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const contentType = response.headers.get('content-type') || '';
                const text = await response.text();

                elements.databrowser.innerHTML = `
                    <div style="padding: 16px;">
                        <h3>${url}</h3>
                        <p style="color: var(--text-secondary);">Content-Type: ${contentType}</p>
                        <pre style="background: #f5f5f5; padding: 16px; border-radius: 4px; overflow-x: auto; font-size: 12px;">${escapeHtml(text)}</pre>
                    </div>
                `;
            }
        } catch (err) {
            console.error('[SolidOS] Error browsing:', err);
            elements.databrowser.innerHTML = `
                <div style="padding: 20px; text-align: center;">
                    <h3 style="color: var(--error);">Error Loading Resource</h3>
                    <p style="color: var(--text-secondary);">${escapeHtml(err.message)}</p>
                    <p style="color: var(--text-secondary); font-size: 12px;">${url}</p>
                    <button onclick="location.reload()" class="btn-secondary" style="margin-top: 16px;">Retry</button>
                </div>
            `;
        }
    }

    // Login
    function showLoginModal() {
        elements.loginModal.classList.remove('hidden');
    }

    function hideLoginModal() {
        elements.loginModal.classList.add('hidden');
    }

    async function performLogin() {
        const idp = document.getElementById('idp-input').value.trim();
        if (!idp) {
            alert('Please enter an identity provider URL');
            return;
        }

        console.log('[SolidOS] Logging in with:', idp);
        hideLoginModal();

        try {
            // For now, use a simple redirect-based login
            // In a full implementation, this would use @inrupt/solid-client-authn-browser
            // or a native auth solution

            if (window.solidClientAuthentication) {
                // If solid-client-authn-browser is available
                await window.solidClientAuthentication.login({
                    oidcIssuer: idp,
                    redirectUrl: window.location.href,
                    clientName: 'SolidOS Android'
                });
            } else {
                // Fallback: Open IDP login page
                // This is a simplified flow - real implementation needs OIDC
                const loginUrl = `${idp.replace(/\/$/, '')}/.well-known/openid-configuration`;

                // For MVP, we'll use a demo mode with a known WebID
                const demoWebId = prompt(
                    'Enter your WebID URL to continue:\n\n' +
                    '(Full OIDC login requires additional setup)\n\n' +
                    'Example: https://yourname.solidcommunity.net/profile/card#me'
                );

                if (demoWebId) {
                    state.webId = demoWebId;
                    state.isLoggedIn = true;
                    localStorage.setItem('solid-webid', demoWebId);
                    updateUserUI();
                    browse(demoWebId);
                }
            }
        } catch (err) {
            console.error('[SolidOS] Login error:', err);
            alert('Login failed: ' + err.message);
        }
    }

    function updateUserUI() {
        if (state.isLoggedIn && state.webId) {
            const name = state.webId.split('/').slice(-3)[0] || 'User';
            elements.userName.textContent = name;
            elements.userWebId.textContent = state.webId;
            elements.userAvatar.textContent = name.charAt(0).toUpperCase();
            elements.loginBtn.innerHTML = `
                <svg viewBox="0 0 24 24" width="24" height="24">
                    <path fill="currentColor" d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                </svg>
            `;

            // Extract pod URL
            state.podUrl = state.webId.replace(/\/profile\/card#me$/, '/');
        } else {
            elements.userName.textContent = 'Not logged in';
            elements.userWebId.textContent = '';
            elements.userAvatar.textContent = '?';
        }
    }

    // Browse modal
    function showBrowseModal() {
        elements.browseModal.classList.remove('hidden');
        document.getElementById('browse-input').focus();
    }

    function hideBrowseModal() {
        elements.browseModal.classList.add('hidden');
    }

    // Settings
    function showSettings() {
        elements.databrowser.innerHTML = `
            <div style="padding: 20px;">
                <h2>Settings</h2>

                <div style="margin-top: 24px;">
                    <h3>Account</h3>
                    ${state.isLoggedIn ? `
                        <p>Logged in as: <strong>${state.webId}</strong></p>
                        <button id="logout-btn" class="btn-secondary">Logout</button>
                    ` : `
                        <p>Not logged in</p>
                        <button id="settings-login" class="btn-primary">Login</button>
                    `}
                </div>

                <div style="margin-top: 24px;">
                    <h3>About This App</h3>
                    <p>SolidOS for Android</p>
                    <p style="color: var(--text-secondary);">Version 1.0.0 (MVP)</p>
                    <p style="color: var(--text-secondary); font-size: 12px;">
                        Built with Capacitor + mashlib
                    </p>
                </div>

                <div style="margin-top: 24px;">
                    <h3>Debug Info</h3>
                    <pre style="background: #f5f5f5; padding: 12px; border-radius: 4px; font-size: 11px; overflow-x: auto;">
Platform: ${window.Capacitor?.getPlatform?.() || 'web'}
mashlib: ${window.panes ? 'loaded' : 'not loaded'}
rdflib: ${window.$rdf ? 'loaded' : 'not loaded'}
WebID: ${state.webId || 'none'}
                    </pre>
                </div>
            </div>
        `;

        document.getElementById('logout-btn')?.addEventListener('click', logout);
        document.getElementById('settings-login')?.addEventListener('click', showLoginModal);
    }

    function logout() {
        state.webId = null;
        state.isLoggedIn = false;
        state.podUrl = null;
        localStorage.removeItem('solid-webid');
        updateUserUI();
        showWelcome();
    }

    // About
    function showAbout() {
        elements.databrowser.innerHTML = `
            <div style="padding: 20px; text-align: center;">
                <svg viewBox="0 0 24 24" width="80" height="80" style="color: var(--primary-color); margin-bottom: 16px;">
                    <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                </svg>
                <h2>SolidOS for Android</h2>
                <p style="color: var(--text-secondary);">Version 1.0.0</p>

                <div style="margin-top: 24px; text-align: left; max-width: 400px; margin-left: auto; margin-right: auto;">
                    <h3>What is Solid?</h3>
                    <p style="color: var(--text-secondary); line-height: 1.6;">
                        Solid is a specification that lets people store their data securely in
                        decentralized data stores called Pods. Pods are like secure personal web servers for your data.
                    </p>

                    <h3 style="margin-top: 20px;">What is SolidOS?</h3>
                    <p style="color: var(--text-secondary); line-height: 1.6;">
                        SolidOS is an operating system for Solid, providing a user-friendly way to
                        browse, manage, and interact with your Solid Pod data.
                    </p>

                    <h3 style="margin-top: 20px;">Links</h3>
                    <ul style="color: var(--text-secondary); line-height: 2;">
                        <li><a href="https://solidproject.org" target="_blank" style="color: var(--primary-color);">Solid Project</a></li>
                        <li><a href="https://github.com/SolidOS/solidos" target="_blank" style="color: var(--primary-color);">SolidOS GitHub</a></li>
                        <li><a href="https://solidcommunity.net" target="_blank" style="color: var(--primary-color);">Get a Solid Pod</a></li>
                    </ul>
                </div>
            </div>
        `;
    }

    // Utilities
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

})();
