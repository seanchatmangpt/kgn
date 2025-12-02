// LLM integration for GITVAN workflows
// Zero-dependency Ollama client

const OLLAMA_BASE = process.env.OLLAMA_BASE || 'http://localhost:11434';

// Generate text completion
export async function generate({ model, prompt, options = {} }) {
  if (!model || !prompt) {
    throw new Error('Both model and prompt are required');
  }
  
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        prompt,
        options,
        stream: false
      })
    });
    
    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Ollama error: ${data.error}`);
    }
    
    return data.response || '';
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new Error('Cannot connect to Ollama. Is it running? Try: ollama serve');
    }
    
    throw error;
  }
}

// Generate embeddings
export async function embed({ model, text }) {
  if (!model || !text) {
    throw new Error('Both model and text are required');
  }
  
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        prompt: text
      })
    });
    
    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Ollama error: ${data.error}`);
    }
    
    return data.embedding || [];
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new Error('Cannot connect to Ollama. Is it running? Try: ollama serve');
    }
    
    throw error;
  }
}

// List available models
export async function listModels() {
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/tags`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    return data.models || [];
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new Error('Cannot connect to Ollama. Is it running? Try: ollama serve');
    }
    
    throw error;
  }
}

// Check if a model exists
export async function modelExists(modelName) {
  try {
    const models = await listModels();
    return models.some(model => model.name === modelName);
  } catch {
    return false;
  }
}

// Pull a model
export async function pullModel(modelName) {
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/pull`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: modelName
      })
    });
    
    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }
    
    // For streaming responses, we'd handle the stream here
    // For now, just return success
    return true;
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new Error('Cannot connect to Ollama. Is it running? Try: ollama serve');
    }
    
    throw error;
  }
}

// Check Ollama server status
export async function checkStatus() {
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/tags`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    return {
      running: response.ok,
      version: response.headers.get('X-Ollama-Version') || 'unknown',
      url: OLLAMA_BASE
    };
  } catch (error) {
    return {
      running: false,
      error: error.message,
      url: OLLAMA_BASE
    };
  }
}

// Stream text generation (for real-time applications)
export async function generateStream({ model, prompt, options = {} }) {
  if (!model || !prompt) {
    throw new Error('Both model and prompt are required');
  }
  
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        prompt,
        options,
        stream: true
      })
    });
    
    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }
    
    return response.body;
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new Error('Cannot connect to Ollama. Is it running? Try: ollama serve');
    }
    
    throw error;
  }
}

// Chat completion (for conversation-based workflows)
export async function chat({ model, messages, options = {} }) {
  if (!model || !messages || !Array.isArray(messages)) {
    throw new Error('Model and messages array are required');
  }
  
  try {
    const response = await fetch(`${OLLAMA_BASE}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages,
        options,
        stream: false
      })
    });
    
    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Ollama error: ${data.error}`);
    }
    
    return data.message?.content || '';
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new Error('Cannot connect to Ollama. Is it running? Try: ollama serve');
    }
    
    throw error;
  }
}
