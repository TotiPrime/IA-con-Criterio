export class ApiClient {
  constructor(baseUrl = 'http://127.0.0.1:3001', fetchImpl = globalThis.fetch) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.fetch = fetchImpl;
  }

  async request(path, options = {}) {
    const response = await this.fetch(`${this.baseUrl}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Error HTTP ${response.status}`);
    }
    return data;
  }

  health() {
    return this.request('/api/health', { method: 'GET' });
  }

  askAssistant(question, lastTopic) {
    return this.request('/api/knowledge/reply', {
      method: 'POST',
      body: JSON.stringify({ question, lastTopic }),
    });
  }

  compareAssessments(initial, final) {
    return this.request('/api/registros/compare', {
      method: 'POST',
      body: JSON.stringify({ initial, final }),
    });
  }

  validateBackup(backup) {
    return this.request('/api/registros/validate-backup', {
      method: 'POST',
      body: JSON.stringify(backup),
    });
  }
}
