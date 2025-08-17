import React, { useState, useEffect } from 'react';
import { updateSite } from '../services/api';

function SiteSettingsForm({ site, onSettingsUpdated, onCancel }) {
    const [enableEmailNotifications, setEnableEmailNotifications] = useState(site.enableEmailNotifications);
    const [slackWebhookKey, setSlackWebhookKey] = useState(site.slackWebhookKey || '');
    const [telegramWebhookKey, setTelegramWebhookKey] = useState(site.telegramWebhookKey || '');
    const [telegramChatId, setTelegramChatId] = useState(site.telegramChatId || ''); // New state for telegramChatId
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        setEnableEmailNotifications(site.enableEmailNotifications);
        setSlackWebhookKey(site.slackWebhookKey || '');
        setTelegramWebhookKey(site.telegramWebhookKey || '');
        setTelegramChatId(site.telegramChatId || ''); // Update telegramChatId in useEffect
    }, [site]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');
        try {
            const dataToUpdate = {
                enableEmailNotifications,
                slackWebhookKey: slackWebhookKey === '' ? null : slackWebhookKey,
                telegramWebhookKey: telegramWebhookKey === '' ? null : telegramWebhookKey,
                telegramChatId: telegramChatId === '' ? null : telegramChatId, // Send null if empty string
            };
            await updateSite(site.id, dataToUpdate);
            setSuccess('Settings updated successfully!');
            onSettingsUpdated(); // Notify parent component
        } catch (err) {
            setError('Failed to update settings.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ border: '1px solid #ccc', padding: '20px', marginTop: '20px' }}>
            <h3>Settings for {site.name}</h3>
            <form onSubmit={handleSubmit}>
                <div>
                    <label>
                        <input
                            type="checkbox"
                            checked={enableEmailNotifications}
                            onChange={(e) => setEnableEmailNotifications(e.target.checked)}
                        />
                        Enable Email Notifications
                    </label>
                </div>
                <div style={{ marginTop: '10px' }}>
                    <label>
                        Slack Webhook Key:
                        <input
                            type="text"
                            value={slackWebhookKey}
                            onChange={(e) => setSlackWebhookKey(e.target.value)}
                            placeholder="e.g., default"
                            style={{ marginLeft: '10px', width: '300px' }}
                        />
                    </label>
                </div>
                <div style={{ marginTop: '10px' }}>
                    <label>
                        Telegram Webhook Key:
                        <input
                            type="text"
                            value={telegramWebhookKey}
                            onChange={(e) => setTelegramWebhookKey(e.target.value)}
                            placeholder="e.g., default"
                            style={{ marginLeft: '10px', width: '300px' }}
                        />
                    </label>
                </div>
                <div style={{ marginTop: '10px' }}>
                    <label>
                        Telegram Chat ID:
                        <input
                            type="text"
                            value={telegramChatId}
                            onChange={(e) => setTelegramChatId(e.target.value)}
                            placeholder="e.g., -123456789"
                            style={{ marginLeft: '10px', width: '300px' }}
                        />
                    </label>
                </div>
                {error && <p style={{ color: 'red' }}>{error}</p>}
                {success && <p style={{ color: 'green' }}>{success}</p>}
                <div style={{ marginTop: '15px' }}>
                    <button type="submit" disabled={loading}>
                        {loading ? 'Saving...' : 'Save Settings'}
                    </button>
                    <button type="button" onClick={onCancel} style={{ marginLeft: '10px' }}>
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
}

export default SiteSettingsForm;