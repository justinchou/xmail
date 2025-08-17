import React, { useState, useEffect, useCallback } from "react";
import {
  getAdminMessages,
  updateMessageStatus,
  deleteMessage,
} from "../services/api";

function MessagesPage({ siteId, refreshTrigger }) {
  // Accept refreshTrigger prop
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // DEBUG LOG: Log siteId prop when component renders
  console.log(
    "MessagesPage: Rendered with siteId:",
    siteId,
    "refreshTrigger:",
    refreshTrigger
  ); // Updated log

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    setError("");
    console.log(
      "MessagesPage: fetchMessages called for siteId:",
      siteId,
      "refreshTrigger:",
      refreshTrigger
    ); // Updated log
    try {
      const response = await getAdminMessages(siteId);
      console.log("MessagesPage: API response data:", response.data); // DEBUG LOG
      setMessages(response.data);
    } catch (err) {
      setError("Failed to fetch messages.");
      console.error("MessagesPage: Error fetching messages:", err); // DEBUG LOG
    } finally {
      setLoading(false);
    }
  }, [siteId, refreshTrigger]); // Added refreshTrigger as dependency for useCallback

  useEffect(() => {
    console.log(
      "MessagesPage: useEffect triggered. siteId:",
      siteId,
      "refreshTrigger:",
      refreshTrigger
    ); // Updated log
    if (siteId) {
      fetchMessages();
    }
  }, [siteId, fetchMessages, refreshTrigger]); // Added refreshTrigger to useEffect dependencies

  const handleStatusChange = async (messageId, newStatus) => {
    try {
      await updateMessageStatus(messageId, newStatus);
      fetchMessages(); // Refresh messages
    } catch (err) {
      setError("Failed to update message status.");
      console.error("MessagesPage: Error updating status:", err); // DEBUG LOG
    }
  };

  const handleDelete = async (messageId) => {
    if (window.confirm("Are you sure you want to delete this message?")) {
      try {
        await deleteMessage(messageId);
        fetchMessages(); // Refresh messages
      } catch (err) {
        setError("Failed to delete message.");
        console.error("MessagesPage: Error deleting message:", err); // DEBUG LOG
      }
    }
  };

  if (loading) return <div>Loading messages...</div>;
  if (error) return <div>Error: {error}</div>;
  if (!siteId) return <div>Please select a site to view messages.</div>;

  return (
    <div>
      <h3>Messages for Site: {siteId}</h3>
      {messages.length === 0 ? (
        <p>No messages found for this site.</p>
      ) : (
        <ul>
          {messages.map((message) => (
            <li
              key={message.id}
              style={{
                border: "1px solid #eee",
                padding: "10px",
                marginBottom: "10px",
              }}
            >
              <p>
                <strong>ID:</strong> {message.id}
              </p>
              <p>
                <strong>Text:</strong> {message.text}
              </p>
              <p>
                <strong>Status:</strong> {message.status}
              </p>
              <p>
                <strong>Created At:</strong>{" "}
                {new Date(message.createdAt).toLocaleString()}
              </p>
              {message.metadata && (
                <p>
                  <strong>Metadata:</strong>{" "}
                  <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                    {JSON.stringify(message.metadata, null, 2)}
                  </pre>
                </p>
              )}
              <div>
                {message.status !== "approved" && (
                  <button
                    onClick={() => handleStatusChange(message.id, "approved")}
                  >
                    Approve
                  </button>
                )}
                {message.status !== "rejected" && (
                  <button
                    onClick={() => handleStatusChange(message.id, "rejected")}
                    style={{ marginLeft: "5px" }}
                  >
                    Reject
                  </button>
                )}
                <button
                  onClick={() => handleDelete(message.id)}
                  style={{
                    marginLeft: "5px",
                    background: "red",
                    color: "white",
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default MessagesPage;
