import React, { useState, useEffect } from 'react';
import { getAdminMessages, updateMessageStatus, deleteMessage } from '../services/api';

function MessagesPage({ siteId }) { // Assuming siteId is passed as a prop for now
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (siteId) {
      fetchMessages();
    }
  }, [siteId]);

  const fetchMessages = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getAdminMessages(siteId);
      setMessages(response.data);
    } catch (err) {
      setError('Failed to fetch messages.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (messageId, newStatus) => {
    try {
      await updateMessageStatus(messageId, newStatus);
      fetchMessages(); // Refresh messages
    } catch (err) {
      setError('Failed to update message status.');
      console.error(err);
    }
  };

  const handleDelete = async (messageId) => {
    if (window.confirm('Are you sure you want to delete this message?')) {
      try {
        await deleteMessage(messageId);
        fetchMessages(); // Refresh messages
      } catch (err) {
        setError('Failed to delete message.');
        console.error(err);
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
            <li key={message.id} style={{ border: '1px solid #eee', padding: '10px', marginBottom: '10px' }}>
              <p><strong>ID:</strong> {message.id}</p>
              <p><strong>Text:</strong> {message.text}</p>
              <p><strong>Status:</strong> {message.status}</p>
              <p><strong>Created At:</strong> {new Date(message.createdAt).toLocaleString()}</p>
              <div>
                {message.status !== 'approved' && (
                  <button onClick={() => handleStatusChange(message.id, 'approved')}>Approve</button>
                )}
                {message.status !== 'rejected' && (
                  <button onClick={() => handleStatusChange(message.id, 'rejected')} style={{ marginLeft: '5px' }}>Reject</button>
                )}
                <button onClick={() => handleDelete(message.id)} style={{ marginLeft: '5px', background: 'red', color: 'white' }}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default MessagesPage;
