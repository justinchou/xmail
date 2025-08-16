import React, { useState, useEffect } from 'react';
import { createSite, getUserSites } from '../services/api';
import MessagesPage from './MessagesPage'; // Import MessagesPage

function DashboardPage() {
  const [sites, setSites] = useState([]);
  const [newSiteName, setNewSiteName] = useState('');
  const [selectedSiteId, setSelectedSiteId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSites();
  }, []);

  const fetchSites = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getUserSites();
      setSites(response.data);
    } catch (err) {
      setError('Failed to fetch sites.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSite = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createSite(newSiteName);
      setNewSiteName('');
      fetchSites(); // Refresh sites list
    } catch (err) {
      setError('Failed to create site.');
      console.error(err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    window.location.href = '/';
  };

  if (loading) return <div>Loading dashboard...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div>
      <h2>Dashboard</h2>
      <button onClick={handleLogout} style={{ float: 'right' }}>Logout</button>
      <p>Welcome to your dashboard!</p>

      <h3>Your Sites</h3>
      {sites.length === 0 ? (
        <p>You don't have any sites yet.</p>
      ) : (
        <ul>
          {sites.map((site) => (
            <li key={site.id}>
              {site.name} (ID: {site.id}) (API Key: {site.apiKey})
              <button onClick={() => setSelectedSiteId(site.id)} style={{ marginLeft: '10px' }}>View Messages</button>
            </li>
          ))}
        </ul>
      )}

      <h3>Create New Site</h3>
      <form onSubmit={handleCreateSite}>
        <input
          type="text"
          placeholder="Site Name"
          value={newSiteName}
          onChange={(e) => setNewSiteName(e.target.value)}
          required
        />
        <button type="submit">Create Site</button>
      </form>

      <hr />

      {selectedSiteId && <MessagesPage siteId={selectedSiteId} />}
    </div>
  );
}

export default DashboardPage;