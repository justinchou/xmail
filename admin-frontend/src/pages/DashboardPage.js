import React, { useState, useEffect } from "react";
import { createSite, getUserSites } from "../services/api";
import MessagesPage from "./MessagesPage"; // Import MessagesPage
import SiteSettingsForm from "../components/SiteSettingsForm"; // Import SiteSettingsForm

function DashboardPage() {
  const [sites, setSites] = useState([]);
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteDomain, setNewSiteDomain] = useState(""); // New state for site domain
  const [selectedSiteId, setSelectedSiteId] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0); // New state for refresh trigger
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSettingsForm, setShowSettingsForm] = useState(false); // New state for settings form visibility
  const [siteToEdit, setSiteToEdit] = useState(null); // New state to hold the site being edited

  useEffect(() => {
    fetchSites();
  }, []);

  const fetchSites = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getUserSites();
      setSites(response.data);
    } catch (err) {
      setError("Failed to fetch sites.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSite = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await createSite(newSiteName, newSiteDomain);
      setNewSiteName("");
      setNewSiteDomain(""); // Clear the domain input
      fetchSites(); // Refresh sites list
    } catch (err) {
      setError("Failed to create site.");
      console.error(err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  const handleManageSettings = (site) => {
    setSiteToEdit(site);
    setShowSettingsForm(true);
    setSelectedSiteId(null); // Hide messages when settings are shown
  };

  const handleSettingsUpdated = () => {
    setShowSettingsForm(false);
    setSiteToEdit(null);
    fetchSites(); // Refresh sites to get updated settings
  };

  const handleCancelSettings = () => {
    setShowSettingsForm(false);
    setSiteToEdit(null);
  };

  // DEBUG LOG: Log selectedSiteId whenever it changes
  useEffect(() => {
    console.log("DashboardPage: selectedSiteId changed to", selectedSiteId);
  }, [selectedSiteId]);

  if (loading) return <div>Loading dashboard...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div>
      <h2>Dashboard</h2>
      <button onClick={handleLogout} style={{ float: "right" }}>
        Logout
      </button>
      <p>Welcome to your dashboard!</p>

      <h3>Your Sites</h3>
      {sites.length === 0 ? (
        <p>You don't have any sites yet.</p>
      ) : (
        <ul>
          {sites.map((site) => (
            <li key={site.id}>
              {site.name} (ID: {site.id}) (API Key: {site.apiKey})
              <button
                onClick={() => {
                  console.log(
                    "DashboardPage: View Messages button clicked for site ID:",
                    site.id
                  ); // DEBUG LOG
                  setSelectedSiteId(site.id);
                  setRefreshTrigger((prev) => prev + 1); // Increment trigger
                  setShowSettingsForm(false); // Hide settings form if messages are viewed
                }}
                style={{ marginLeft: "10px" }}
              >
                View Messages
              </button>
              <button
                onClick={() => handleManageSettings(site)}
                style={{ marginLeft: "10px" }}
              >
                Manage Settings
              </button>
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
        <input
          type="text"
          placeholder="Site Domain (e.g., example.com)"
          value={newSiteDomain}
          onChange={(e) => setNewSiteDomain(e.target.value)}
          required
          style={{ marginLeft: "10px" }}
        />
        <button type="submit" style={{ marginLeft: "10px" }}>Create Site</button>
      </form>

      <hr />

      {showSettingsForm && siteToEdit && (
        <SiteSettingsForm
          site={siteToEdit}
          onSettingsUpdated={handleSettingsUpdated}
          onCancel={handleCancelSettings}
        />
      )}

      {selectedSiteId && !showSettingsForm && (
        <MessagesPage
          key={selectedSiteId}
          siteId={selectedSiteId}
          refreshTrigger={refreshTrigger}
        />
      )}
    </div>
  );
}

export default DashboardPage;
