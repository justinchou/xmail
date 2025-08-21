import React, { useState, useEffect, useCallback } from "react";
import {
  getAdminMessages,
  updateMessageStatus,
  deleteMessage,
} from "../services/api";

// A simple component to render a colored status badge
const StatusBadge = ({ status }) => {
  const style = {
    padding: '4px 8px',
    borderRadius: '12px',
    color: 'white',
    fontWeight: 'bold',
    fontSize: '12px',
    textTransform: 'uppercase',
  };

  let backgroundColor;
  switch (status) {
    case 'APPROVED':
      backgroundColor = '#28a745'; // Green
      break;
    case 'REJECTED':
      backgroundColor = '#dc3545'; // Red
      break;
    case 'PENDING':
    default:
      backgroundColor = '#ffc107'; // Yellow
      style.color = 'black';
      break;
  }

  return <span style={{ ...style, backgroundColor }}>{status}</span>;
};

function MessagesPage({ siteId, refreshTrigger }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchMessages = useCallback(async () => {
    if (!siteId) return;
    setLoading(true);
    setError("");
    try {
      const response = await getAdminMessages(siteId);
      setMessages(response.data);
    } catch (err) {
      setError("Failed to fetch messages.");
      console.error("MessagesPage: Error fetching messages:", err);
    }
    finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    fetchMessages();
  }, [siteId, fetchMessages, refreshTrigger]);

  const handleStatusChange = async (messageId, newStatus) => {
    try {
      await updateMessageStatus(messageId, newStatus);
      fetchMessages(); // Refresh messages
    } catch (err) {
      setError("Failed to update message status.");
    }
  };

  const handleDelete = async (messageId) => {
    if (window.confirm("Are you sure you want to delete this message?")) {
      try {
        await deleteMessage(messageId);
        fetchMessages(); // Refresh messages
      } catch (err) {
        setError("Failed to delete message.");
      }
    }
  };

  if (!siteId) return <div>Please select a site to view messages.</div>;
  if (loading) return <div>Loading messages...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div>
      <h3>Messages for Site: {siteId}</h3>
      {messages.length === 0 ? (
        <p>No messages found for this site.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {messages.map((message) => (
            <li
              key={message.id}
              style={{
                border: "1px solid #eee",
                padding: "15px",
                marginBottom: "10px",
                borderRadius: "5px",
              }}
            >
              <p>
                <strong>Status:</strong> <StatusBadge status={message.status} />
              </p>
              <p>
                <strong>Text:</strong> {message.text}
              </p>
              <p>
                <strong>Created At:</strong>{" "}
                {new Date(message.createdAt).toLocaleString()}
              </p>
              {message.metadata && (
                <div>
                  <strong>Metadata:</strong>{" "}
                  <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', background: '#f4f4f4', padding: '10px', borderRadius: '5px' }}>
                    {JSON.stringify(message.metadata, null, 2)}
                  </pre>
                </div>
              )}
              <div style={{ marginTop: '10px' }}>
                {message.status === "PENDING" && (
                  <>
                    <button
                      onClick={() => handleStatusChange(message.id, "APPROVED")}
                      style={{ background: '#28a745', color: 'white' }}
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleStatusChange(message.id, "REJECTED")}
                      style={{ marginLeft: "5px", background: '#ffc107', color: 'black' }}
                    >
                      Reject
                    </button>
                  </>
                )}
                <button
                  onClick={() => handleDelete(message.id)}
                  style={{
                    marginLeft: "10px",
                    background: "#dc3545",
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
