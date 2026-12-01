import React, { useState } from 'react';
import { X, Cloud, Trash2, CheckCircle2 } from 'lucide-react';
import {
  clearFirebaseConfig,
  getSavedFirebaseConfig,
  saveFirebaseConfig
} from '../firebaseConfig';

function parseFirebaseSnippet(text) {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Support pasting raw JS object literal from Firebase Console
    const keys = [
      'apiKey',
      'authDomain',
      'databaseURL',
      'projectId',
      'storageBucket',
      'messagingSenderId',
      'appId'
    ];
    const result = {};
    for (const key of keys) {
      const match = trimmed.match(new RegExp(`${key}\\s*:\\s*["'\`]([^"'\`]+)["'\`]`));
      if (match) result[key] = match[1];
    }
    return result;
  }
}

export default function FirebaseModal({ open, onClose, onSaved }) {
  const existing = getSavedFirebaseConfig();
  const [rawInput, setRawInput] = useState(
    existing ? JSON.stringify(existing, null, 2) : ''
  );
  const [err, setErr] = useState('');

  if (!open) return null;

  const handleSave = () => {
    setErr('');
    const parsed = parseFirebaseSnippet(rawInput);
    if (!parsed.apiKey || !parsed.databaseURL) {
      setErr('apiKey aur databaseURL dono zaroori hain. Firebase Realtime Database enable karke config paste karein.');
      return;
    }
    saveFirebaseConfig(parsed);
    onSaved();
    onClose();
  };

  const handleClear = () => {
    clearFirebaseConfig();
    setRawInput('');
    onSaved();
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel stack" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div className="row-between" style={{ gap: 8 }}>
            <Cloud size={20} color="#10b981" />
            <h3 className="card-title" style={{ margin: 0 }}>Firebase Cloud Setup</h3>
          </div>
          <button className="pill-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <p className="muted">
          Internet par har phone ko connect karne ke liye apna free <b>Firebase Realtime Database</b> config paste karein:
        </p>

        <ol className="muted" style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 4 }}>
          <li><b>console.firebase.google.com</b> par free project banayein.</li>
          <li><b>Build → Realtime Database → Create Database</b> (Test mode mein start karein).</li>
          <li><b>Project Settings → Add Web App</b> se <code>firebaseConfig</code> copy karke neeche paste karein.</li>
        </ol>

        <div>
          <label className="label">firebaseConfig JSON / JS Object</label>
          <textarea
            className="textarea"
            style={{ fontSize: 12, fontFamily: 'monospace', minHeight: 140 }}
            placeholder={`{\n  "apiKey": "AIza...",\n  "databaseURL": "https://your-app-default-rtdb.firebaseio.com",\n  "projectId": "your-app"\n}`}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
          />
        </div>

        {err && <div className="error-box">{err}</div>}

        <div className="grid-2">
          <button className="btn btn-primary" onClick={handleSave}>
            <CheckCircle2 size={18} />
            Save Cloud
          </button>
          <button className="btn btn-secondary" onClick={handleClear}>
            <Trash2 size={18} />
            Clear / Local
          </button>
        </div>
      </div>
    </div>
  );
}
