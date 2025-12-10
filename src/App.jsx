import { useState } from "react";
import "./App.css";

const PROXY_URL = "http://localhost:8000/api";

function App() {
  const [results, setResults] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [requestCount, setRequestCount] = useState(100);
  const [endpoint, setEndpoint] = useState("/data");

  const sendRequests = async () => {
    setLoading(true);
    setResults([]);

    const promises = [];
    for (let i = 0; i < requestCount; i++) {
      const path = `${endpoint}?id=${i}`;

      promises.push(
        fetch(`${PROXY_URL}/request`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: path, method: "GET" }),
        }).then((res) => res.json())
      );
    }

    try {
      const responses = await Promise.all(promises);
      // normalize responses: ensure durationMs present (fallback to duration if needed)
      const normalized = responses.map((r) => ({
        ...r,
        durationMs:
          typeof r.durationMs === "number"
            ? r.durationMs
            : typeof r.duration === "number"
            ? r.duration
            : 0,
        timestamp: r.timestamp || new Date().toISOString(),
      }));
      setResults(normalized);
      fetchStats();
    } catch (error) {
      console.error("Error:", error);
      alert("Error sending requests");
    }

    setLoading(false);
  };

  const fetchStats = async () => {
    try {
      const response = await fetch(`${PROXY_URL}/stats`);
      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const clearCache = async () => {
    try {
      await fetch(`${PROXY_URL}/clear-cache`, { method: "POST" });
      alert("Cache cleared!");
      fetchStats();
    } catch (error) {
      console.error("Error clearing cache:", error);
    }
  };

  const resetStats = async () => {
    try {
      await fetch(`${PROXY_URL}/reset-stats`, { method: "POST" });
      setStats(null);
      setResults([]);
      alert("Stats reset!");
    } catch (error) {
      console.error("Error resetting stats:", error);
    }
  };

  const calculateAverages = () => {
    if (results.length === 0)
      return { avgCache: 0, avgServer: 0, cacheCount: 0, serverCount: 0 };

    const cacheResults = results.filter((r) => r.source === "CACHE");
    const serverResults = results.filter((r) => r.source !== "CACHE");

    const avgCache =
      cacheResults.length > 0
        ? cacheResults.reduce((sum, r) => sum + Number(r.durationMs || 0), 0) /
          cacheResults.length
        : 0;

    const avgServer =
      serverResults.length > 0
        ? serverResults.reduce((sum, r) => sum + Number(r.durationMs || 0), 0) /
          serverResults.length
        : 0;

    return {
      avgCache,
      avgServer,
      cacheCount: cacheResults.length,
      serverCount: serverResults.length,
    };
  };

  const serverDistribution = () => {
    const dist = {};
    results.forEach((r) => {
      if (r.source !== "CACHE") {
        dist[r.source] = (dist[r.source] || 0) + 1;
      }
    });
    return dist;
  };

  const averages = calculateAverages();
  const distribution = serverDistribution();

  // helper to render server label (replace host with Server N)
  const renderServerLabel = (source) => {
    if (source === "CACHE") return "CACHE";
    // try to pull port (http://localhost:8001 -> Server 8001)
    try {
      const url = new URL(source);
      return `Server ${url.port || url.hostname}`;
    } catch {
      // fallback: return source as-is
      return source;
    }
  };

  return (
    <div className="App">
      <header>
        <h1>🚀 Reverse Proxy Server Demo</h1>
        <p>Load Balancing with Round Robin + LRU Cache</p>
      </header>

      <div className="container">
        <div className="control-panel">
          <h2>Control Panel</h2>

          <div className="input-group">
            <label>Number of Requests:</label>
            <input
              type="number"
              value={requestCount}
              onChange={(e) => setRequestCount(parseInt(e.target.value || "0"))}
              min="1"
              max="500"
            />
          </div>

          <div className="input-group">
            <label>Endpoint:</label>
            <select
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
            >
              <option value="/data">/data</option>
              <option value="/users">/users</option>
              <option value="/products">/products</option>
            </select>
          </div>

          <button
            className="btn btn-primary"
            onClick={sendRequests}
            disabled={loading}
          >
            {loading ? "Sending..." : `Send ${requestCount} Requests`}
          </button>

          <div className="button-group">
            <button className="btn btn-secondary" onClick={fetchStats}>
              Refresh Stats
            </button>
            <button className="btn btn-warning" onClick={clearCache}>
              Clear Cache
            </button>
            <button className="btn btn-danger" onClick={resetStats}>
              Reset Stats
            </button>
          </div>
        </div>

        {stats && (
          <div className="stats-panel">
            <h2>📊 Statistics</h2>
            <div className="stats-grid">
              <div className="stat-card">
                <h3>Total Requests</h3>
                <p className="stat-value">{stats.totalRequests}</p>
              </div>
              <div className="stat-card">
                <h3>Cache Hits</h3>
                <p className="stat-value green">{stats.cacheHits}</p>
              </div>
              <div className="stat-card">
                <h3>Cache Misses</h3>
                <p className="stat-value orange">{stats.cacheMisses}</p>
              </div>
              <div className="stat-card">
                <h3>Hit Rate</h3>
                <p className="stat-value blue">{stats.cacheHitRate}</p>
              </div>
              <div className="stat-card">
                <h3>Cache Size</h3>
                <p className="stat-value">
                  {typeof stats.cacheSize !== "undefined"
                    ? stats.cacheSize
                    : ""}
                </p>
              </div>
            </div>
          </div>
        )}

        {results.length > 0 && (
          <>
            <div className="distribution-panel">
              <h2>🔄 Server Load Distribution</h2>
              <div className="distribution-grid">
                {Object.entries(distribution).map(([server, count]) => {
                  const percent = averages.serverCount
                    ? ((count / averages.serverCount) * 100).toFixed(1)
                    : "0.0";
                  return (
                    <div key={server} className="dist-card">
                      <h3>{renderServerLabel(server)}</h3>
                      <p className="dist-value">{count}</p>
                      <p className="dist-percent">{percent}%</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="results-panel">
              <h2>📝 Request Results (Last 20)</h2>
              <div className="results-table">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Source</th>
                      <th>Duration (ms)</th>
                      <th>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.slice(0, 20).map((result, index) => (
                      <tr key={index}>
                        <td>{index + 1}</td>
                        <td>
                          <span
                            className={
                              result.source === "CACHE"
                                ? "badge cache"
                                : "badge server"
                            }
                          >
                            {renderServerLabel(result.source)}
                          </span>
                        </td>
                        <td>{Number(result.durationMs).toFixed(3)}</td>
                        <td>
                          {result.timestamp
                            ? new Date(result.timestamp).toLocaleTimeString()
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
