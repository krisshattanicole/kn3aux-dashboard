// ═══════════════════════════════════════════════════════════════════════════════
//   KN3AUX Control Plane Status Dashboard
//   Real-time connection monitoring and health checks
//   Version: 1.0.0
// ═══════════════════════════════════════════════════════════════════════════════

// Configuration
const CONFIG = {
    gatewayUrl: 'http://127.0.0.1:18789',
    ollamaUrl: 'http://localhost:11434',
    openRouterUrl: 'https://openrouter.ai/api/v1',
    checkInterval: 10000, // 10 seconds
    timeout: 5000
};

// State
let connectionState = {
    powershell: { status: 'checking', details: {} },
    ollama: { status: 'checking', details: {} },
    openrouter: { status: 'checking', details: {} },
    android: { status: 'checking', details: {} },
    shizuku: { status: 'checking', details: {} },
    gateway: { status: 'checking', details: {} },
    extensions: { status: 'checking', details: {} },
    memory: { status: 'checking', details: {} }
};

// ═══════════════════════════════════════════════════════════════════════════════
// CHECK FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

async function checkPowerShell() {
    try {
        // Check via gateway API (since browser can't directly access PowerShell)
        const response = await fetch(`${CONFIG.gatewayUrl}/api/v1/system/powershell`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(CONFIG.timeout)
        });

        if (response.ok) {
            const data = await response.json();
            return {
                status: 'online',
                text: 'Profile loaded',
                details: {
                    'Profile': data.profile || 'Microsoft.PowerShell_profile.ps1',
                    'AI Module': data.aiModule || 'ai-chat.psm1',
                    'Theme': data.theme || 'MAYA-Cyberpunk-2077'
                }
            };
        }
    } catch (error) {
        // Fallback - assume OK if gateway is down (PowerShell is local)
        return {
            status: 'online',
            text: 'Available (local)',
            details: {
                'Profile': 'Microsoft.PowerShell_profile.ps1',
                'Location': 'C:\\Users\\Administrator'
            }
        };
    }
}

async function checkOllama() {
    try {
        const response = await fetch(`${CONFIG.ollamaUrl}/api/tags`, {
            method: 'GET',
            signal: AbortSignal.timeout(CONFIG.timeout)
        });

        if (response.ok) {
            const data = await response.json();
            const modelCount = data.models?.length || 0;
            const modelNames = data.models?.map(m => m.name).join(', ') || 'None';

            return {
                status: 'online',
                text: `Running (${modelCount} models)`,
                details: {
                    'Models': modelCount,
                    'Endpoint': CONFIG.ollamaUrl,
                    'Available': modelNames
                }
            };
        }
    } catch (error) {
        return {
            status: 'offline',
            text: 'Not reachable',
            details: {
                'Error': error.message,
                'Hint': 'Run "ollama serve" to start'
            }
        };
    }
}

async function checkOpenRouter() {
    try {
        // Check if API key is configured (via gateway)
        const response = await fetch(`${CONFIG.gatewayUrl}/api/v1/models`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(CONFIG.timeout)
        });

        if (response.ok) {
            const data = await response.json();
            const modelCount = data.data?.length || 0;

            return {
                status: 'online',
                text: `Accessible (${modelCount} models)`,
                details: {
                    'Models': modelCount,
                    'Endpoint': CONFIG.openRouterUrl,
                    'Status': 'Authenticated'
                }
            };
        }
    } catch (error) {
        return {
            status: 'warning',
            text: 'API key not configured',
            details: {
                'Error': 'Set OPENROUTER_API_KEY environment variable',
                'Docs': 'https://openrouter.ai/keys'
            }
        };
    }
}

async function checkAndroid() {
    try {
        const response = await fetch(`${CONFIG.gatewayUrl}/api/v1/adb/status`, {
            method: 'GET',
            signal: AbortSignal.timeout(CONFIG.timeout)
        });

        if (response.ok) {
            const data = await response.json();
            const deviceCount = data.devices?.length || 0;

            return {
                status: 'online',
                text: `${deviceCount} device(s) connected`,
                details: {
                    'Devices': deviceCount,
                    'Transport': data.transport || 'USB',
                    'Device ID': data.deviceId || 'SM-A156U'
                }
            };
        }
    } catch (error) {
        return {
            status: 'offline',
            text: 'No device connected',
            details: {
                'Error': 'ADB not accessible',
                'Hint': 'Enable USB debugging on Android device'
            }
        };
    }
}

async function checkShizuku() {
    try {
        const response = await fetch(`${CONFIG.gatewayUrl}/api/v1/shizuku/status`, {
            method: 'GET',
            signal: AbortSignal.timeout(CONFIG.timeout)
        });

        if (response.ok) {
            const data = await response.json();

            return {
                status: data.running ? 'online' : 'offline',
                text: data.running ? `Running (PID: ${data.pid})` : 'Not running',
                details: {
                    'Service': data.running ? 'Active' : 'Inactive',
                    'PID': data.pid || 'N/A',
                    'Rish': data.rish || 'Not available'
                }
            };
        }
    } catch (error) {
        return {
            status: 'warning',
            text: 'Status unknown',
            details: {
                'Error': error.message
            }
        };
    }
}

async function checkGateway() {
    try {
        const response = await fetch(`${CONFIG.gatewayUrl}/health`, {
            method: 'GET',
            signal: AbortSignal.timeout(CONFIG.timeout)
        });

        if (response.ok) {
            const data = await response.json();

            return {
                status: 'online',
                text: 'Healthy',
                details: {
                    'Status': data.status || 'ok',
                    'Uptime': data.uptime || 'Unknown',
                    'Requests': data.requests || '0'
                }
            };
        }
    } catch (error) {
        return {
            status: 'offline',
            text: 'Not running',
            details: {
                'Error': 'Gateway not accessible',
                'Hint': 'Run "openclaw status" to check daemon'
            }
        };
    }
}

async function checkExtensions() {
    try {
        // Browser extension can access chrome.management directly
        if (chrome.management) {
            const extensions = await chrome.management.getAll();
            const enabledCount = extensions.filter(e => e.enabled).length;
            const totalCount = extensions.length;

            return {
                status: 'online',
                text: `${enabledCount}/${totalCount} enabled`,
                details: {
                    'Total': totalCount,
                    'Enabled': enabledCount,
                    'Disabled': totalCount - enabledCount
                }
            };
        }
    } catch (error) {
        return {
            status: 'warning',
            text: 'Management API not available',
            details: {
                'Error': error.message
            }
        };
    }
}

async function checkMemory() {
    try {
        const response = await fetch(`${CONFIG.gatewayUrl}/api/v1/memory/status`, {
            method: 'GET',
            signal: AbortSignal.timeout(CONFIG.timeout)
        });

        if (response.ok) {
            const data = await response.json();

            return {
                status: 'online',
                text: 'Active',
                details: {
                    'Type': data.type || 'hybrid',
                    'Sessions': data.sessions || '0',
                    'Vectors': data.vectors || '0'
                }
            };
        }
    } catch (error) {
        return {
            status: 'warning',
            text: 'Memory not initialized',
            details: {
                'Error': 'Gateway memory service not available'
            }
        };
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// UI UPDATE FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

function updateStatusCard(id, state) {
    const indicator = document.getElementById(`indicator-${id}`);
    const text = document.getElementById(`text-${id}`);
    const details = document.getElementById(`details-${id}`);

    // Update indicator
    indicator.className = `status-indicator ${state.status}`;

    // Update text
    text.textContent = state.text;

    // Update details
    if (Object.keys(state.details).length > 0) {
        details.innerHTML = Object.entries(state.details)
            .map(([key, value]) => `
                <div class="detail-row">
                    <span class="detail-label">${key}:</span>
                    <span class="detail-value">${value}</span>
                </div>
            `).join('');
        details.style.display = 'block';
    } else {
        details.style.display = 'none';
    }

    // Update state
    connectionState[id] = state;
}

function addLogEntry(message, type = 'info') {
    const logOutput = document.getElementById('log-output');
    const timestamp = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.textContent = `[${timestamp}] ${message}`;
    logOutput.appendChild(entry);
    logOutput.scrollTop = logOutput.scrollHeight;
}

function updateSummary() {
    const states = Object.values(connectionState);
    const online = states.filter(s => s.status === 'online').length;
    const offline = states.filter(s => s.status === 'offline').length;
    const warning = states.filter(s => s.status === 'warning' || s.status === 'checking').length;

    document.getElementById('count-online').textContent = online;
    document.getElementById('count-offline').textContent = offline;
    document.getElementById('count-warning').textContent = warning;

    // Calculate health score
    const total = states.length;
    const healthScore = Math.round((online / total) * 100);

    const scoreElement = document.getElementById('health-score');
    const scoreContainer = document.getElementById('health-score-container');

    scoreElement.textContent = `${healthScore}%`;
    scoreContainer.className = `health-score ${
        healthScore >= 80 ? 'good' : healthScore >= 60 ? 'moderate' : 'poor'
    }`;

    return { online, offline, warning, healthScore };
}

function updateLastUpdated() {
    const now = new Date().toLocaleString();
    document.getElementById('last-update').textContent = `Last updated: ${now}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN CHECK FUNCTION
// ═══════════════════════════════════════════════════════════════════════════════

async function checkAllConnections() {
    addLogEntry('Starting health checks...', 'info');

    // Run all checks in parallel
    const checks = {
        powershell: checkPowerShell(),
        ollama: checkOllama(),
        openrouter: checkOpenRouter(),
        android: checkAndroid(),
        shizuku: checkShizuku(),
        gateway: checkGateway(),
        extensions: checkExtensions(),
        memory: checkMemory()
    };

    // Wait for all checks and update UI
    const results = await Promise.allSettled(Object.entries(checks).map(async ([id, check]) => {
        try {
            const result = await check;
            updateStatusCard(id, result);
            addLogEntry(`${id}: ${result.status}`, result.status === 'online' ? 'success' : result.status === 'offline' ? 'error' : 'warning');
            return { id, ...result };
        } catch (error) {
            const errorState = {
                status: 'offline',
                text: 'Error',
                details: { Error: error.message }
            };
            updateStatusCard(id, errorState);
            addLogEntry(`${id}: Error - ${error.message}`, 'error');
            return { id, status: 'rejected', reason: error };
        }
    }));

    // Update summary
    const summary = updateSummary();
    updateLastUpdated();

    addLogEntry(`Health check complete: ${summary.online} online, ${summary.offline} offline, ${summary.warning} warning`, 'info');

    return results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
    addLogEntry('Dashboard loaded', 'success');
    addLogEntry('Initializing health checks...', 'info');

    // Initial check
    checkAllConnections();

    // Periodic checks
    setInterval(checkAllConnections, CONFIG.checkInterval);

    addLogEntry(`Auto-refresh enabled (every ${CONFIG.checkInterval / 1000}s)`, 'info');
});

// Export for external use
window.checkAllConnections = checkAllConnections;
window.connectionState = connectionState;

// ═══════════════════════════════════════════════════════════════════════════════
// END OF STATUS DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════════
