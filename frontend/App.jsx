import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";

const API = "http://127.0.0.1:5000";

export default function App() {
  const [folderPath, setFolderPath] = useState("");
  const [destinationPath, setDestinationPath] = useState("");
  const [backups, setBackups] = useState([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [msg, setMsg] = useState("");

  const loadBackups = async () => {
    try {
      const res = await axios.get(`${API}/api/backups`);
      setBackups(res.data.backups || []);
    } catch (e) {
      setMsg("Cannot connect to backend.");
    }
  };

  useEffect(() => {
    loadBackups();
  }, []);

  const runBackup = async () => {
    setMsg("Running backup...");
    try {
      const res = await axios.post(`${API}/api/backup`, {
        folderPath,
        policy: "manual",
      });
      setMsg("Backup OK: " + res.data.archive);
      loadBackups();
    } catch (e) {
      setMsg("Backup failed.");
    }
  };

  const runRestore = async () => {
    if (!selectedKey) return setMsg("Select backup first.");
    setMsg("Restoring...");
    try {
      await axios.post(`${API}/api/restore`, {
        key: selectedKey,
        destinationPath,
      });
      setMsg("Restore completed ✅");
    } catch (e) {
      setMsg("Restore failed.");
    }
  };

  return (
    <div className="wrap">
      <h1>Cloud Backup & Recovery</h1>

      <div className="card">
        <h2>Backup</h2>
        <input
          placeholder="Local folder path"
          value={folderPath}
          onChange={(e) => setFolderPath(e.target.value)}
        />
        <button onClick={runBackup}>Run Backup</button>
      </div>

      <div className="card">
        <h2>Available Backups</h2>
        <button onClick={loadBackups}>Refresh</button>
        {backups.map((b) => (
          <div key={b.key}>
            <input
              type="radio"
              name="backup"
              onChange={() => setSelectedKey(b.key)}
            />
            {b.key}
          </div>
        ))}
      </div>

      <div className="card">
        <h2>Restore</h2>
        <input
          placeholder="Destination folder path"
          value={destinationPath}
          onChange={(e) => setDestinationPath(e.target.value)}
        />
        <button onClick={runRestore}>Restore Selected</button>
      </div>

      <p>{msg}</p>
    </div>
  );
}