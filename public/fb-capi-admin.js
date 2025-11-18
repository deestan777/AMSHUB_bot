const API_BASE_URL = 'https://ams.prbe.online/api/fb';

// Navigation
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        
        btn.classList.add('active');
        const section = btn.getAttribute('data-section');
        document.getElementById(`${section}-section`).classList.add('active');
        
        if (section === 'pixels') loadPixels();
        if (section === 'logs') loadLogs();
    });
});

// Pixels Management
async function loadPixels() {
    const tbody = document.getElementById('pixels-tbody');
    tbody.innerHTML = '<tr><td colspan="5" class="loading">Loading pixels...</td></tr>';
    
    try {
        const response = await fetch(`${API_BASE_URL}/pixels`);
        const pixels = await response.json();
        
        if (pixels.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="loading">No pixels found. Add your first pixel!</td></tr>';
            return;
        }
        
        tbody.innerHTML = pixels.map(pixel => `
            <tr>
                <td>${pixel.id}</td>
                <td><strong>${pixel.pixel_id}</strong></td>
                <td><span class="token-masked">${maskToken(pixel.access_token)}</span></td>
                <td>${formatDate(pixel.created_at)}</td>
                <td class="actions">
                    <button class="btn btn-secondary btn-small" onclick="editPixel(${pixel.id})">Edit</button>
                    <button class="btn btn-danger btn-small" onclick="deletePixel(${pixel.id})">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="5" class="loading" style="color: var(--danger)">Error loading pixels: ${error.message}</td></tr>`;
    }
}

function maskToken(token) {
    if (!token) return '';
    if (token.length <= 20) return token.substring(0, 4) + '***';
    return token.substring(0, 10) + '...' + token.substring(token.length - 10);
}

function showAddPixelModal() {
    document.getElementById('modal-title').textContent = 'Add New Pixel';
    document.getElementById('pixel-form').reset();
    document.getElementById('pixel-id').value = '';
    document.getElementById('pixel-modal').classList.add('show');
}

async function editPixel(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/pixels/${id}`);
        const pixel = await response.json();
        
        document.getElementById('modal-title').textContent = 'Edit Pixel';
        document.getElementById('pixel-id').value = pixel.id;
        document.getElementById('pixel-pixel-id').value = pixel.pixel_id;
        document.getElementById('pixel-access-token').value = pixel.access_token;
        document.getElementById('pixel-modal').classList.add('show');
    } catch (error) {
        alert('Error loading pixel: ' + error.message);
    }
}

function closePixelModal() {
    document.getElementById('pixel-modal').classList.remove('show');
}

document.getElementById('pixel-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('pixel-id').value;
    const data = {
        pixel_id: document.getElementById('pixel-pixel-id').value,
        access_token: document.getElementById('pixel-access-token').value,
    };
    
    try {
        const url = id ? `${API_BASE_URL}/pixels/${id}` : `${API_BASE_URL}/pixels`;
        const method = id ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        
        if (response.ok) {
            closePixelModal();
            loadPixels();
            alert('Pixel saved successfully!');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.message || 'Failed to save pixel'));
        }
    } catch (error) {
        alert('Error saving pixel: ' + error.message);
    }
});

async function deletePixel(id) {
    if (!confirm('Are you sure you want to delete this pixel?')) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/pixels/${id}`, {
            method: 'DELETE',
        });
        
        if (response.ok) {
            loadPixels();
            alert('Pixel deleted successfully!');
        } else {
            alert('Error deleting pixel');
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Logs Management
async function loadLogs() {
    const tbody = document.getElementById('logs-tbody');
    tbody.innerHTML = '<tr><td colspan="7" class="loading">Loading logs...</td></tr>';
    
    const params = new URLSearchParams();
    const pixelId = document.getElementById('filter-pixel-id').value;
    const eventName = document.getElementById('filter-event-name').value;
    const clickId = document.getElementById('filter-click-id').value;
    const limit = document.getElementById('filter-limit').value;
    
    if (pixelId) params.append('pixel_id', pixelId);
    if (eventName) params.append('event_name', eventName);
    if (clickId) params.append('click_id', clickId);
    if (limit) params.append('limit', limit);
    
    try {
        const response = await fetch(`${API_BASE_URL}/logs?${params}`);
        const logs = await response.json();
        
        if (logs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="loading">No logs found</td></tr>';
            return;
        }
        
        tbody.innerHTML = logs.map(log => `
            <tr>
                <td>${log.id}</td>
                <td><code>${log.click_id || '-'}</code></td>
                <td>${log.pixel_id}</td>
                <td><strong>${log.event_name}</strong></td>
                <td>${log.source_url ? `<a href="${log.source_url}" target="_blank">${truncate(log.source_url, 40)}</a>` : '-'}</td>
                <td>${formatDate(log.created_at)}</td>
                <td class="actions">
                    <button class="btn btn-secondary btn-small" onclick="viewLogDetails(${log.id})">View</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="7" class="loading" style="color: var(--danger)">Error loading logs: ${error.message}</td></tr>`;
    }
}

async function viewLogDetails(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/logs`);
        const logs = await response.json();
        const log = logs.find(l => l.id === id);
        
        if (!log) {
            alert('Log not found');
            return;
        }
        
        const detailsDiv = document.getElementById('log-details');
        detailsDiv.innerHTML = `
            <div class="log-section">
                <h3>Basic Info</h3>
                <p><strong>ID:</strong> ${log.id}</p>
                <p><strong>Click ID:</strong> ${log.click_id || '-'}</p>
                <p><strong>Pixel ID:</strong> ${log.pixel_id}</p>
                <p><strong>Event Name:</strong> ${log.event_name}</p>
                <p><strong>Source URL:</strong> ${log.source_url || '-'}</p>
                <p><strong>Created:</strong> ${formatDate(log.created_at)}</p>
            </div>
            
            <div class="log-section">
                <h3>Request Body</h3>
                <div class="log-json">${JSON.stringify(log.request_body, null, 2)}</div>
            </div>
            
            <div class="log-section">
                <h3>Facebook Request</h3>
                <div class="log-json">${JSON.stringify(log.fb_request_body, null, 2)}</div>
            </div>
            
            <div class="log-section">
                <h3>Facebook Response</h3>
                <div class="log-json">${JSON.stringify(log.fb_response_body, null, 2)}</div>
            </div>
        `;
        
        document.getElementById('log-modal').classList.add('show');
    } catch (error) {
        alert('Error loading log details: ' + error.message);
    }
}

function closeLogModal() {
    document.getElementById('log-modal').classList.remove('show');
}

async function archiveLogs() {
    const days = prompt('Archive logs older than how many days?', '30');
    if (!days) return;
    
    const force = confirm('Do you want to force archiving?');
    
    try {
        const response = await fetch(`${API_BASE_URL}/logs/archive`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ days: parseInt(days), force }),
        });
        
        const result = await response.json();
        alert(result.message);
        loadLogs();
    } catch (error) {
        alert('Error archiving logs: ' + error.message);
    }
}

// Test Events
document.getElementById('capi-test-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const data = {
        pixel_id: formData.get('pixel_id'),
        event_name: formData.get('event_name'),
        click_id: formData.get('click_id') || undefined,
        source_url: formData.get('source_url') || undefined,
        user_data: {},
    };
    
    if (formData.get('email')) {
        data.user_data.em = formData.get('email');
    }
    if (formData.get('phone')) {
        data.user_data.ph = formData.get('phone');
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/capi`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        
        const result = await response.json();
        showTestResult(result);
    } catch (error) {
        showTestResult({ error: error.message });
    }
});

document.getElementById('recapi-test-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const data = {
        clid: formData.get('clid'),
        ev: formData.get('ev'),
    };
    
    if (formData.get('val')) data.val = parseFloat(formData.get('val'));
    if (formData.get('cur')) data.cur = formData.get('cur');
    
    try {
        const response = await fetch(`${API_BASE_URL}/recapi`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        
        const result = await response.json();
        showTestResult(result);
    } catch (error) {
        showTestResult({ error: error.message });
    }
});

function showTestResult(result) {
    const resultDiv = document.getElementById('test-result');
    const resultContent = document.getElementById('test-result-content');
    
    resultContent.textContent = JSON.stringify(result, null, 2);
    resultDiv.style.display = 'block';
    
    setTimeout(() => {
        resultDiv.scrollIntoView({ behavior: 'smooth' });
    }, 100);
}

// Utility Functions
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString();
}

function truncate(str, length) {
    if (!str) return '';
    return str.length > length ? str.substring(0, length) + '...' : str;
}

// Initialize
loadPixels();
